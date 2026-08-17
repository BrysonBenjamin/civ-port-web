import { describe, expect, it } from "vitest";
import { HarvestFeatureAction } from "../src/actions/handlers/harvestFeature";
import { HarvestResourceAction } from "../src/actions/handlers/harvestResource";
import { produceNextState } from "../src/state/store";
import type { City, GameState, Player, Tile, Unit, UnitSlots } from "../src/types";
import { EMPTY_RESEARCH_PROGRESS } from "../src/systems/progression/progressionTypes";

function makePlayer(extras: Partial<Player> = {}): Player {
  return {
    player_id: "p1",
    name: "Player 1",
    color: "#000",
    isHuman: true,
    treasury: { gold: 50, faith: 10 },
    visibility: {},
    techUnlocks: {},
    diplomaticRelations: {},
    unlockedCards: [],
    activeGovernment: null,
    unlockedEurekas: [],
    scienceProgress: EMPTY_RESEARCH_PROGRESS,
    cultureProgress: EMPTY_RESEARCH_PROGRESS,
    resourceLedger: {},
    ...extras,
  };
}

function makeTile(hexId: string, extras: Partial<Tile> = {}): Tile {
  return {
    hex_id: hexId,
    coord: { q: 1, r: 1 },
    baseTerrain: "plains",
    feature: "none",
    resource: null,
    yields: { food: 2, production: 0, gold: 0, science: 0, culture: 0, faith: 0 },
    ownerId: "p1",
    improvement: null,
    unitIds: [],
    cityId: null,
    ...extras,
  };
}

function makeBuilder(extras: Partial<Unit> = {}): Unit {
  return {
    unit_id: "builder-1",
    owner_id: "p1",
    type_id: "BUILDER",
    unit_layer: "CIVILIAN",
    position: "1,1",
    movement_remaining: 2,
    max_movement: 2,
    facing_direction: 0,
    current_health: 50,
    max_health: 50,
    base_strength: 0,
    experience_points: 0,
    tags: [],
    charges: 3,
    ...extras,
  };
}

function makeCity(hexId = "1,1"): City {
  return {
    city_id: "city-1",
    owner_id: "p1",
    name: "Harveston",
    position: hexId,
    population: 1,
    production_queue: [],
    territory: [hexId],
    buildings: [],
    districtIds: [],
  };
}

function makeState(
  playerExtras: Partial<Player> = {},
  tileExtras: Partial<Tile> = {},
  builderExtras: Partial<Unit> = {},
): GameState {
  const builder = makeBuilder(builderExtras);
  const slots: Record<string, UnitSlots> = { "1,1": { civilian: builder.unit_id } };

  return {
    turn: 1,
    activePlayerIndex: 0,
    phase: "playing",
    players: [makePlayer(playerExtras)],
    map: {
      "1,1": makeTile("1,1", { ownerId: "p1", cityId: "city-1", unitIds: [builder.unit_id], ...tileExtras }),
    },
    units: [builder],
    cities: [makeCity()],
    districts: [],
    unitSlots: slots,
    mapSize: { width: 3, height: 3 },
    actionHistory: [],
    globalModifiers: {},
    activeModifiers: [],
    log: [],
    randomSeed: 0,
  };
}

describe("HARVEST_FEATURE", () => {
  it("rejects rainforest harvest without BRONZE_WORKING", () => {
    const state = makeState({}, {
      feature: "rainforest",
      yields: { food: 3, production: 0, gold: 0, science: 1, culture: 0, faith: 0 },
    });

    const result = HarvestFeatureAction.validate(state, {
      type: "HARVEST_FEATURE",
      unit_id: "builder-1",
      hex_id: "1,1",
    });

    expect(result.valid).toBe(false);
    expect((result as { valid: false; reason: string }).reason).toMatch(/BRONZE_WORKING/);
  });

  it("removes the feature, subtracts its tile bonus, and records non-stockpiled burst yields", () => {
    const state = makeState(
      { techUnlocks: { BRONZE_WORKING: true } },
      {
        feature: "rainforest",
        yields: { food: 3, production: 0, gold: 0, science: 1, culture: 0, faith: 0 },
      },
    );

    const next = HarvestFeatureAction.perform(state, {
      type: "HARVEST_FEATURE",
      unit_id: "builder-1",
      hex_id: "1,1",
    });

    expect(next.map["1,1"].feature).toBe("none");
    expect(next.map["1,1"].yields).toEqual({
      food: 2,
      production: 0,
      gold: 0,
      science: 0,
      culture: 0,
      faith: 0,
    });
    expect(next.players[0].treasury).toEqual({ gold: 50, faith: 10 });
    expect(next.log.at(-1)).toContain("+8 science");
    expect(next.log.at(-1)).toContain("recorded only");
  });

  it("expends the builder on the last harvest charge", () => {
    const state = makeState(
      { techUnlocks: { MINING: true } },
      {
        feature: "woods",
        yields: { food: 3, production: 0, gold: 0, science: 0, culture: 0, faith: 0 },
      },
      { charges: 1 },
    );

    const next = HarvestFeatureAction.perform(state, {
      type: "HARVEST_FEATURE",
      unit_id: "builder-1",
      hex_id: "1,1",
    });

    expect(next.units.find((unit) => unit.unit_id === "builder-1")).toBeUndefined();
    expect(next.map["1,1"].unitIds).not.toContain("builder-1");
  });
});

describe("HARVEST_RESOURCE", () => {
  it("rejects strategic resources for direct harvest", () => {
    const state = makeState({}, { resource: "iron" });

    const result = HarvestResourceAction.validate(state, {
      type: "HARVEST_RESOURCE",
      unit_id: "builder-1",
      hex_id: "1,1",
    });

    expect(result.valid).toBe(false);
    expect((result as { valid: false; reason: string }).reason).toMatch(/Strategic resources/i);
  });

  it("rejects stone harvest without MINING", () => {
    const state = makeState({}, { resource: "stone" });

    const result = HarvestResourceAction.validate(state, {
      type: "HARVEST_RESOURCE",
      unit_id: "builder-1",
      hex_id: "1,1",
    });

    expect(result.valid).toBe(false);
    expect((result as { valid: false; reason: string }).reason).toMatch(/MINING/);
  });

  it("removes the resource and credits only its treasury-backed yields", () => {
    const state = makeState(
      { techUnlocks: { MINING: true } },
      { resource: "copper" },
    );

    const next = HarvestResourceAction.perform(state, {
      type: "HARVEST_RESOURCE",
      unit_id: "builder-1",
      hex_id: "1,1",
    });

    expect(next.map["1,1"].resource).toBeNull();
    expect(next.players[0].treasury).toEqual({ gold: 64, faith: 10 });
    expect(next.log.at(-1)).toContain("+8 food");
    expect(next.log.at(-1)).toContain("+14 gold");
  });

  it("routes through produceNextState without mutating the original tile when invalid", () => {
    const state = makeState({}, { resource: "stone" });

    const next = produceNextState(state, {
      type: "HARVEST_RESOURCE",
      unit_id: "builder-1",
      hex_id: "1,1",
    });

    expect(next.map["1,1"].resource).toBe("stone");
    expect(next.log.some((line) => line.includes("HARVEST_RESOURCE failed"))).toBe(true);
  });
});
