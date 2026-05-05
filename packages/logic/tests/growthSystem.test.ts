import { describe, expect, it } from "vitest";
import { GROWTH_MATTER_THRESHOLD_MULTIPLIER, STARTING_CITY_HOUSING } from "../src/constants";
import { EMPTY_RESEARCH_PROGRESS } from "../src/systems/progression/progressionTypes";
import { runGrowthSystem } from "../src/systems/economy/growthSystem";
import type { City, GameState, Player } from "../src/types";

function makePlayer(matter: number): Player {
  return {
    player_id: "p1",
    name: "Player 1",
    color: "#000",
    isHuman: true,
    treasury: { matter, energy: 0, data: 0, credits: 0 },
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

function makeCity(overrides: Partial<City> = {}): City {
  return {
    city_id: "city-1",
    owner_id: "p1",
    name: "Alpha",
    position: "0,0",
    population: 1,
    housing: STARTING_CITY_HOUSING,
    production_queue: [],
    territory: ["0,0"],
    buildings: [],
    districtIds: ["city-1:CITY_CENTER:0,0"],
    ...overrides,
  };
}

function makeState(city: City, matter: number): GameState {
  return {
    turn: 1,
    activePlayerIndex: 0,
    phase: "playing",
    era: "ANCIENT",
    players: [makePlayer(matter)],
    religions: {},
    map: {},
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
  it("grows a city when matter is available and housing has headroom", () => {
    const city = makeCity({ population: 2, housing: 5 });
    const matter = city.population * GROWTH_MATTER_THRESHOLD_MULTIPLIER;
    const next = runGrowthSystem(makeState(city, matter));

    expect(next.cities[0].population).toBe(3);
    expect(next.log.at(-1)).toMatch(/grew to population 3/i);
  });

  it("stalls growth at the housing cap and leaves treasury untouched", () => {
    const city = makeCity({ population: 5, housing: 5 });
    const matter = city.population * GROWTH_MATTER_THRESHOLD_MULTIPLIER;
    const next = runGrowthSystem(makeState(city, matter));

    expect(next.cities[0].population).toBe(5);
    expect(next.players[0].treasury.matter).toBe(matter);
    expect(next.log.at(-1)).toMatch(/stopped growing due to lack of Housing/i);
  });
});
