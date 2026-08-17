/**
 * @file growthSystem.test.ts
 *
 * Tests for the per-city food-accumulation growth model (post-refactor).
 *
 * Model:
 *   netFood       = computeCityYields(state, city).food − city.population × 2
 *   foodAccum'    = max(0, city.foodAccumulated + netFood)
 *   growthThresh  = city.population × FOOD_GROWTH_THRESHOLD_MULTIPLIER
 *   grows when    foodAccum' ≥ growthThresh  →  population++, preserving overflow
 *   Housing speed = 100% with 2+ spare, 50% with 1 spare, 25% otherwise
 *   halted when   population ≥ housing + 5
 */

import { describe, expect, it } from "vitest";
import {
  FOOD_GROWTH_THRESHOLD_MULTIPLIER,
  STARTING_CITY_HOUSING,
} from "../src/constants";
import { EMPTY_RESEARCH_PROGRESS } from "../src/systems/progression/progressionTypes";
import { runGrowthSystem } from "../src/systems/economy/growthSystem";
import type { City, GameState, Player, Tile } from "../src/types";

function makePlayer(): Player {
  return {
    player_id: "p1",
    name: "Player 1",
    color: "#000",
    isHuman: true,
    treasury: { gold: 0, faith: 0 },
    visibility: {},
    techUnlocks: {},
    diplomaticRelations: {},
    unlockedCards: [],
    activeGovernment: null,
    unlockedEurekas: [],
    scienceProgress: EMPTY_RESEARCH_PROGRESS,
    cultureProgress: EMPTY_RESEARCH_PROGRESS,
    resourceLedger: {},
  };
}

function makeTile(hexId: string, food = 5): Tile {
  const [q, r] = hexId.split(",").map(Number);
  return {
    hex_id: hexId,
    coord: { q, r },
    baseTerrain: "plains",
    feature: "none",
    yields: { food, production: 0, gold: 0, science: 0, culture: 0, faith: 0 },
    ownerId: "p1",
    improvement: null,
    unitIds: [],
    cityId: "city-1",
  };
}

function makeCity(overrides: Partial<City> = {}): City {
  return {
    city_id: "city-1",
    owner_id: "p1",
    name: "Alpha",
    position: "0,0",
    population: 2,
    housing: STARTING_CITY_HOUSING,
    production_queue: [],
    territory: ["0,0"],
    buildings: [],
    districtIds: ["city-1:CITY_CENTER:0,0"],
    ...overrides,
  };
}

function makeState(city: City, tileFood = 5): GameState {
  return {
    turn: 1,
    activePlayerIndex: 0,
    phase: "playing",
    era: "ANCIENT",
    players: [makePlayer()],
    religions: {},
    map: { "0,0": makeTile("0,0", tileFood) },
    units: [],
    cities: [city],
    districts: [],
    unitSlots: {},
    mapSize: { width: 1, height: 1 },
    actionHistory: [],
    globalModifiers: {},
    activeModifiers: [],
    log: [],
    randomSeed: 0,
  };
}

describe("runGrowthSystem", () => {
  it("grows a city and preserves Food overflow", () => {
    // pop=2 → threshold = 2 × 10 = 20
    // 9 Food - 4 citizen consumption = 5; 19 + 5 = 24, leaving 4 overflow.
    const city = makeCity({
      population: 2,
      housing: 5,
      foodAccumulated: 19,
    });
    const next = runGrowthSystem(makeState(city, 9));

    expect(next.cities[0].population).toBe(3);
    expect(next.cities[0].foodAccumulated).toBe(4);
    expect(next.log.at(-1)).toMatch(/grew to population 3/i);
  });

  it("accumulates food without growing when still below threshold", () => {
    // pop=2 → threshold = 20
    // 5 Food - 4 citizen consumption = 1 per turn.
    // starting from 0: 0 + 1 = 1 < 20 → no growth, foodAccumulated = 1
    const city = makeCity({ population: 2, housing: 5, foodAccumulated: 0 });
    const next = runGrowthSystem(makeState(city, 5));

    expect(next.cities[0].population).toBe(2);
    expect(next.cities[0].foodAccumulated).toBe(1);
  });

  it.each([
    { housing: 4, expected: 2, label: "100% with at least two spare Housing" },
    { housing: 3, expected: 1, label: "50% with one spare Housing" },
    { housing: 2, expected: 0.5, label: "25% at the Housing limit" },
    { housing: 1, expected: 0.5, label: "25% above the Housing limit" },
  ])("applies $label", ({ housing, expected }) => {
    // pop=2, 6 Food - 4 consumption = 2 surplus before Housing scaling.
    const city = makeCity({ population: 2, housing, foodAccumulated: 0 });
    const next = runGrowthSystem(makeState(city, 6));

    expect(next.cities[0].population).toBe(2);
    expect(next.cities[0].foodAccumulated).toBe(expected);
  });

  it("stalls growth at Housing plus five regardless of Food", () => {
    const city = makeCity({
      population: 10,
      housing: 5,
      foodAccumulated: 999,
    });
    const next = runGrowthSystem(makeState(city, 10));

    expect(next.cities[0].population).toBe(10);
    expect(next.log.at(-1)).toMatch(/stopped growing at its Housing limit/i);
  });

  it("clamps foodAccumulated to 0 when food deficit (does not go negative)", () => {
    // pop=3, tile Food=1 → netFood = 1 - 6 = -5; clamp at zero.
    const city = makeCity({ population: 3, housing: 5, foodAccumulated: 0 });
    const next = runGrowthSystem(makeState(city, 1));

    expect(next.cities[0].population).toBe(3);
    expect(next.cities[0].foodAccumulated).toBe(0);
  });

  it("does not progress a city owned by an inactive player", () => {
    const city = makeCity({
      owner_id: "p2",
      population: 1,
      housing: 5,
      foodAccumulated: 9,
    });

    const next = runGrowthSystem(makeState(city, 12));

    expect(next.cities[0]).toBe(city);
    expect(next.cities[0].population).toBe(1);
    expect(next.cities[0].foodAccumulated).toBe(9);
  });

  it("multiple cities grow independently — city A's food does not affect city B", () => {
    // cityA: 12 Food - 2 consumption = 10, threshold 10 → grows.
    // cityB: 5 Food - 4 consumption = 1, threshold 20 → does not grow.
    const cityA: City = {
      city_id: "city-a",
      owner_id: "p1",
      name: "Alpha",
      position: "0,0",
      population: 1,
      housing: 5,
      production_queue: [],
      territory: ["0,0"],
      buildings: [],
      districtIds: [],
      foodAccumulated: 0,
    };
    const cityB: City = {
      city_id: "city-b",
      owner_id: "p1",
      name: "Beta",
      position: "1,0",
      population: 2,
      housing: 5,
      production_queue: [],
      territory: ["1,0"],
      buildings: [],
      districtIds: [],
      foodAccumulated: 0,
    };
    const state: GameState = {
      turn: 1,
      activePlayerIndex: 0,
      phase: "playing",
      era: "ANCIENT",
      players: [makePlayer()],
      religions: {},
      map: {
        "0,0": makeTile("0,0", 12), // cityA: rich food
        "1,0": makeTile("1,0", 5),  // cityB: modest food
      },
      units: [],
      cities: [cityA, cityB],
      districts: [],
      unitSlots: {},
      mapSize: { width: 3, height: 3 },
      actionHistory: [],
      globalModifiers: {},
      activeModifiers: [],
      log: [],
      randomSeed: 0,
    };

    const next = runGrowthSystem(state);

    expect(next.cities[0].population).toBe(2); // cityA grew
    expect(next.cities[1].population).toBe(2); // cityB did NOT grow
    expect(next.cities[1].foodAccumulated).toBe(1); // cityB banked 1 food
  });
});
