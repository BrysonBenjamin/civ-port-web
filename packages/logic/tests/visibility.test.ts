import { describe, expect, it } from "vitest";
import { isWaterTerrain } from "@civ/types";
import { createInitialState } from "../src/state/bootstrap";
import { runVisibilitySystem } from "../src/systems/visibilitySystem";
import { hexDistance, parseHexKey } from "../src/utils/hexMath";
import type { GameState, Player, Tile, Unit } from "../src/types";

function makePlayer(id: string, visibility: Player["visibility"] = {}): Player {
  return {
    player_id: id,
    name: id,
    color: "#000",
    isHuman: true,
    treasury: { gold: 0, faith: 0 },
    visibility,
    techUnlocks: {},
    diplomaticRelations: {},
    unlockedCards: [],
    activeGovernment: null,
    unlockedEurekas: [],
  };
}

function makeTile(hexId: string): Tile {
  const [q, r] = hexId.split(",").map(Number);

  return {
    hex_id: hexId,
    coord: { q, r },
    baseTerrain: "plains",
    feature: "none",
    yields: { food: 0, production: 0, gold: 0, science: 0, culture: 0, faith: 0 },
    ownerId: null,
    improvement: null,
    unitIds: [],
    cityId: null,
  };
}

function makeUnit(unitId: string, ownerId: string, position: string): Unit {
  return {
    unit_id: unitId,
    owner_id: ownerId,
    type_id: "WARRIOR",
    unit_layer: "MILITARY",
    position,
    movement_remaining: 2,
    max_movement: 2,
    facing_direction: 0,
    current_health: 100,
    max_health: 100,
    base_strength: 20,
    experience_points: 0,
    tags: [],
  };
}

function makeState(overrides: Partial<GameState> = {}): GameState {
  return {
    turn: 1,
    activePlayerIndex: 0,
    phase: "playing",
    era: "ANCIENT",
    players: [makePlayer("p1"), makePlayer("p2")],
    religions: {},
    map: {
      "-1,0": makeTile("-1,0"),
      "0,-1": makeTile("0,-1"),
      "0,0": makeTile("0,0"),
      "0,1": makeTile("0,1"),
      "1,-1": makeTile("1,-1"),
      "1,0": makeTile("1,0"),
      "2,0": makeTile("2,0"),
    },
    units: [makeUnit("u1", "p1", "0,0"), makeUnit("u2", "p2", "2,0")],
    cities: [],
    districts: [],
    unitSlots: {},
    mapSize: { width: 3, height: 3 },
    actionHistory: [],
    globalModifiers: {},
    activeModifiers: [],
    log: [],
    randomSeed: 1,
    ...overrides,
  };
}

describe("runVisibilitySystem", () => {
  it("reveals a unit's tile and adjacent hexes as visible", () => {
    const state = makeState();

    const next = runVisibilitySystem(state);
    const p1 = next.players.find((player) => player.player_id === "p1")!;

    expect(p1.visibility["0,0"]).toBe("visible");
    expect(p1.visibility["1,0"]).toBe("visible");
    expect(p1.visibility["0,1"]).toBe("visible");
    expect(p1.visibility["2,0"]).toBe("unexplored");
  });

  it("downgrades previously seen tiles to fog_of_war when no longer in sight", () => {
    const state = makeState({
      players: [
        makePlayer("p1", {
          "-1,0": "visible",
          "0,-1": "visible",
          "0,0": "visible",
          "0,1": "visible",
          "1,-1": "visible",
          "1,0": "visible",
          "2,0": "visible",
        }),
        makePlayer("p2"),
      ],
      units: [makeUnit("u1", "p1", "2,0")],
    });

    const next = runVisibilitySystem(state);
    const p1 = next.players.find((player) => player.player_id === "p1")!;

    expect(p1.visibility["2,0"]).toBe("visible");
    expect(p1.visibility["0,0"]).toBe("fog_of_war");
    expect(p1.visibility["-1,0"]).toBe("fog_of_war");
  });

  it("tracks each player's visibility independently", () => {
    const state = makeState();

    const next = runVisibilitySystem(state);
    const p1 = next.players.find((player) => player.player_id === "p1")!;
    const p2 = next.players.find((player) => player.player_id === "p2")!;

    expect(p1.visibility["0,0"]).toBe("visible");
    expect(p1.visibility["2,0"]).toBe("unexplored");
    expect(p2.visibility["2,0"]).toBe("visible");
    expect(p2.visibility["0,0"]).toBe("unexplored");
  });

  it("reveals wrapped seam neighbours when east-west wrapping is enabled", () => {
    const state = makeState({
      worldgen: {
        mapType: "pangaea",
        seed: 42,
        isWrapped: true,
      },
    });

    const next = runVisibilitySystem(state);
    const p1 = next.players.find((player) => player.player_id === "p1")!;

    expect(p1.visibility["2,0"]).toBe("visible");
  });
});

describe("createInitialState", () => {
  it("seeds initial visibility from starting unit positions", () => {
    const state = createInitialState();
    const p1 = state.players.find((player) => player.player_id === "p1")!;
    const p2 = state.players.find((player) => player.player_id === "p2")!;
    const p1UnitPositions = state.units
      .filter((unit) => unit.owner_id === "p1")
      .map((unit) => unit.position);
    const p2SettlerPosition = state.units.find(
      (unit) => unit.owner_id === "p2" && unit.type_id === "SETTLER",
    )!.position;

    expect(p1UnitPositions.every((position) => p1.visibility[position] === "visible")).toBe(true);
    expect(p2.visibility[p2SettlerPosition]).toBe("visible");
    expect(p1.visibility[p2SettlerPosition]).not.toBe("visible");
  });

  it("keeps generated starter unit positions on passable land across map types", () => {
    const settings = [
      { mapType: "pangaea" as const, seed: 42 },
      { mapType: "continents" as const, seed: 7 },
      { mapType: "continents" as const, seed: 99 },
    ];

    for (const worldgen of settings) {
      const state = createInitialState(worldgen);
      const settlerPositions = state.units
        .filter((unit) => unit.type_id === "SETTLER")
        .map((unit) => parseHexKey(unit.position));

      for (const unit of state.units) {
        const tile = state.map[unit.position]!;
        expect(isWaterTerrain(tile.baseTerrain)).toBe(false);
        expect(tile.feature).not.toBe("mountains");
        expect(tile.feature).not.toBe("volcano");
      }

      expect(hexDistance(settlerPositions[0]!, settlerPositions[1]!)).toBeGreaterThanOrEqual(3);
    }
  });

  it("accepts explicit worldgen settings and preserves deterministic seeds", () => {
    const first = createInitialState({ mapType: "continents", seed: 7 });
    const second = createInitialState({ mapType: "continents", seed: 7 });
    const third = createInitialState({ mapType: "pangaea", seed: 7 });

    expect(first.randomSeed).toBe(7);
    expect(second.randomSeed).toBe(7);
    expect(Object.keys(first.map)).toEqual(Object.keys(second.map));
    expect(JSON.stringify(first.map)).toBe(JSON.stringify(second.map));
    expect(JSON.stringify(first.map)).not.toBe(JSON.stringify(third.map));
  });

  it("preserves wrapped world settings on generated initial state", () => {
    const state = createInitialState({ mapType: "continents", seed: 17, isWrapped: true });

    expect(state.worldgen?.isWrapped).toBe(true);
    expect(state.worldgen?.seed).toBe(17);
  });
});
