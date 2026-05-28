/**
 * @file growthSystem.test.ts
 *
 * Tests for the per-city food-accumulation growth model (post-refactor).
 *
 * Model:
 *   netFood       = computeCityYields(state, city).food − city.population
 *   foodAccum'    = max(0, city.foodAccumulated + netFood)
 *   growthThresh  = city.population × FOOD_GROWTH_THRESHOLD_MULTIPLIER
 *   grows when    foodAccum' ≥ growthThresh  →  population++, foodAccumulated reset to 0
 *   halted when   population ≥ housing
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
  };
}

function makeTile(hexId: string, matter = 3): Tile {
  const [q, r] = hexId.split(",").map(Number);
  return {
    hex_id: hexId,
    coord: { q, r },
    baseTerrain: "plains",
    feature: "none",
    yields: { matter, energy: 0, data: 0, credits: 0 },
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

function makeState(city: City, tileMatter = 3): GameState {
  return {
    turn: 1,
    activePlayerIndex: 0,
    phase: "playing",
    era: "ANCIENT",
    players: [makePlayer()],
    religions: {},
    map: { "0,0": makeTile("0,0", tileMatter) },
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
  it("grows a city when foodAccumulated crosses the threshold this turn", () => {
    // pop=2 → threshold = 2 × 10 = 20
    // tile matter=3 → netFood = 3 - 2 = 1 per turn
    // pre-bank 19 food so that this turn tips it over: 19 + 1 = 20 ≥ 20 → grow
    const city = makeCity({
      population: 2,
      housing: 5,
      foodAccumulated: 19,
    });
    const next = runGrowthSystem(makeState(city, 3));

    expect(next.cities[0].population).toBe(3);
    expect(next.cities[0].foodAccumulated).toBe(0);
    expect(next.log.at(-1)).toMatch(/grew to population 3/i);
  });

  it("accumulates food without growing when still below threshold", () => {
    // pop=2 → threshold = 20
    // tile matter=3 → netFood = 1 per turn
    // starting from 0: 0 + 1 = 1 < 20 → no growth, foodAccumulated = 1
    const city = makeCity({ population: 2, housing: 5, foodAccumulated: 0 });
    const next = runGrowthSystem(makeState(city, 3));

    expect(next.cities[0].population).toBe(2);
    expect(next.cities[0].foodAccumulated).toBe(1);
  });

  it("stalls growth at the housing cap regardless of food", () => {
    // population === housing → no growth even if food is banked above threshold
    const city = makeCity({
      population: 5,
      housing: 5,
      foodAccumulated: 999,
    });
    const next = runGrowthSystem(makeState(city, 10));

    expect(next.cities[0].population).toBe(5);
    expect(next.log.at(-1)).toMatch(/stopped growing due to lack of Housing/i);
  });

  it("clamps foodAccumulated to 0 when food deficit (does not go negative)", () => {
    // pop=3, tile matter=1 → netFood = 1 - 3 = -2
    // Math.max(0, 0 + (-2)) = 0 → stays at 0, no growth
    const city = makeCity({ population: 3, housing: 5, foodAccumulated: 0 });
    const next = runGrowthSystem(makeState(city, 1));

    expect(next.cities[0].population).toBe(3);
    expect(next.cities[0].foodAccumulated).toBe(0);
  });

  it("multiple cities grow independently — city A's food does not affect city B", () => {
    // cityA: tile matter=12, pop=1 → netFood=11, threshold=10 → grows this turn
    // cityB: tile matter=3, pop=2 → netFood=1, threshold=20 → does NOT grow (1 < 20)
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
        "1,0": makeTile("1,0", 3),  // cityB: modest food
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
