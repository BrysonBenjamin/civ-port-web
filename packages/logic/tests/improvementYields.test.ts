import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { reset } from "../src/events/bus";
import { setupEventBus } from "../src/events/setup";
import { produceNextState } from "../src/state/store";
import { computeCityYields } from "../src/utils/cityYields";
import { getImprovementBaseYield } from "../src/utils/improvementYields";
import { sumYields } from "../src/utils/economyMath";
import type { City, GameState, ImprovementType, Player, Tile, Unit } from "../src/types";
import { EMPTY_RESEARCH_PROGRESS } from "../src/systems/progression/progressionTypes";

beforeEach(() => setupEventBus());
afterEach(() => reset());

const BASE_TILE_YIELD = { matter: 2, energy: 0, data: 0, credits: 0 };

function makePlayer(extras: Partial<Player> = {}): Player {
  return {
    player_id: "p1",
    name: "Player 1",
    color: "#000",
    isHuman: true,
    treasury: { matter: 0, energy: 0, data: 0, credits: 0 },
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
  const [q, r] = hexId.split(",").map(Number);

  return {
    hex_id: hexId,
    coord: { q, r },
    baseTerrain: "plains",
    feature: "none",
    resource: null,
    yields: BASE_TILE_YIELD,
    ownerId: "p1",
    improvement: null,
    unitIds: [],
    cityId: null,
    ...extras,
  };
}

function makeImprovedTile(
  hexId: string,
  improvementType: ImprovementType,
  extras: Partial<Tile> = {},
): Tile {
  const improvementYields = getImprovementBaseYield(improvementType);

  return makeTile(hexId, {
    yields: sumYields(BASE_TILE_YIELD, improvementYields),
    improvement: {
      type: improvementType,
      health: 100,
      maxHealth: 100,
      yields: improvementYields,
    },
    ...extras,
  });
}

function makeCity(territory: string[]): City {
  return {
    city_id: "city-1",
    owner_id: "p1",
    name: "Capital",
    position: "0,0",
    population: 1,
    housing: 5,
    production_queue: [],
    territory,
    buildings: [],
    districtIds: [],
  };
}

function makeBuilder(extras: Partial<Unit> = {}): Unit {
  return {
    unit_id: "builder-1",
    owner_id: "p1",
    type_id: "BUILDER",
    unit_layer: "CIVILIAN",
    position: "1,0",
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

function makeState(overrides: Partial<GameState> = {}): GameState {
  return {
    turn: 1,
    activePlayerIndex: 0,
    phase: "playing",
    era: "ANCIENT",
    players: [makePlayer()],
    religions: {},
    map: {},
    units: [],
    cities: [],
    districts: [],
    unitSlots: {},
    mapSize: { width: 6, height: 6 },
    actionHistory: [],
    globalModifiers: {},
    activeModifiers: [],
    log: [],
    randomSeed: 0,
    nextCityId: 0,
    ...overrides,
  };
}

describe("improvement yield baselines", () => {
  it("uses the shared yield table for resource improvements built by builders", () => {
    const builder = makeBuilder();
    const state = makeState({
      players: [makePlayer({ techUnlocks: { ANIMAL_HUSBANDRY: true } })],
      map: {
        "1,0": makeTile("1,0", {
          resource: "cattle",
          unitIds: [builder.unit_id],
        }),
      },
      units: [builder],
      unitSlots: { "1,0": { civilian: builder.unit_id } },
    });

    const next = produceNextState(state, {
      type: "IMPROVE_TILE",
      unit_id: builder.unit_id,
      hex_id: "1,0",
      improvement_type: "pasture",
    });

    expect(next.map["1,0"].improvement).toMatchObject({
      type: "pasture",
      yields: getImprovementBaseYield("pasture"),
    });
    expect(next.map["1,0"].yields).toEqual({
      matter: 4,
      energy: 1,
      data: 0,
      credits: 0,
    });
  });
});

describe("farm adjacency yields", () => {
  function makeFarmClusterState(player: Player): GameState {
    return makeState({
      players: [player],
      map: {
        "0,0": makeImprovedTile("0,0", "farm", { cityId: "city-1" }),
        "1,0": makeImprovedTile("1,0", "farm", { cityId: "city-1" }),
        "0,1": makeImprovedTile("0,1", "farm", { cityId: "city-1" }),
      },
      cities: [makeCity(["0,0", "1,0", "0,1"])],
    });
  }

  it("does not apply farm cluster bonuses before the civic unlock", () => {
    const state = makeFarmClusterState(makePlayer());
    const yields = computeCityYields(state, state.cities[0]);

    expect(yields.production).toBe(12);
  });

  it("adds +1 matter to each farm touching two farms after the Feudalism unlock", () => {
    const state = makeFarmClusterState(
      makePlayer({
        cultureProgress: {
          unlockedNodes: ["CIVIC_FEUDALISM"],
          activeResearch: null,
          accumulatedProgress: {},
        },
      }),
    );
    const yields = computeCityYields(state, state.cities[0]);

    expect(yields.production).toBe(15);
  });
});
