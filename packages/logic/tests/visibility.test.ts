import { describe, expect, it } from "vitest";
import { createInitialState } from "../src/state/initial";
import { runVisibilitySystem } from "../src/systems/visibilitySystem";
import type { GameState, Player, Tile, Unit } from "../src/types";

function makePlayer(id: string, visibility: Player["visibility"] = {}): Player {
  return {
    player_id: id,
    name: id,
    color: "#000",
    isHuman: true,
    treasury: { matter: 0, energy: 0, data: 0, credits: 0 },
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
    yields: { matter: 0, energy: 0, data: 0, credits: 0 },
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
});

describe("createInitialState", () => {
  it("seeds initial visibility from starting unit positions", () => {
    const state = createInitialState();
    const p1 = state.players.find((player) => player.player_id === "p1")!;
    const p2 = state.players.find((player) => player.player_id === "p2")!;

    expect(p1.visibility["3,3"]).toBe("visible");
    expect(p1.visibility["4,3"]).toBe("visible");
    expect(p2.visibility["7,7"]).toBe("visible");
    expect(p2.visibility["3,3"]).not.toBe("visible");
  });
});
