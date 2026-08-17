import { describe, expect, it } from "vitest";
import type { City, GameState, Player, Tile, YieldModifier } from "../src/types";
import { SetWorkedTilesAction } from "../src/actions/handlers/setWorkedTiles";
import { computeCityYields } from "../src/utils/cityYields";
import { runGrowthSystem } from "../src/systems/economy/growthSystem";
import { runProductionSystem } from "../src/systems/economy/productionSystem";
import { EMPTY_RESEARCH_PROGRESS } from "../src/systems/progression/progressionTypes";

const yields = (
  food = 0,
  production = 0,
  gold = 0,
  science = 0,
  culture = 0,
  faith = 0,
): YieldModifier => ({ food, production, gold, science, culture, faith });

function player(id: string): Player {
  return {
    player_id: id,
    name: id,
    color: "#fff",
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
  };
}

function tile(
  hexId: string,
  tileYields: YieldModifier = yields(),
  overrides: Partial<Tile> = {},
): Tile {
  const [q, r] = hexId.split(",").map(Number);
  return {
    hex_id: hexId,
    coord: { q, r },
    baseTerrain: "plains",
    feature: "none",
    yields: tileYields,
    ownerId: "p1",
    improvement: null,
    unitIds: [],
    cityId: null,
    ...overrides,
  };
}

function city(overrides: Partial<City> = {}): City {
  return {
    city_id: "city-1",
    owner_id: "p1",
    name: "Alpha",
    position: "0,0",
    population: 2,
    housing: 5,
    production_queue: [],
    territory: ["0,0", "1,0", "0,1", "3,0"],
    workedTileIds: [],
    buildings: [],
    districtIds: ["city-1:CITY_CENTER:0,0"],
    ...overrides,
  };
}

function state(overrides: Partial<GameState> = {}): GameState {
  return {
    turn: 1,
    activePlayerIndex: 0,
    phase: "playing",
    era: "ANCIENT",
    players: [player("p1"), player("p2")],
    religions: {},
    map: {
      "0,0": tile("0,0"),
      "1,0": tile("1,0"),
      "0,1": tile("0,1"),
      "3,0": tile("3,0"),
      "4,0": tile("4,0"),
    },
    units: [],
    cities: [city()],
    districts: [],
    unitSlots: {},
    mapSize: { width: 10, height: 10 },
    actionHistory: [],
    globalModifiers: {},
    activeModifiers: [],
    log: [],
    randomSeed: 1,
    nextCityId: 1,
    ...overrides,
  };
}

describe("SET_WORKED_TILES", () => {
  it("atomically stores unique, owned, workable non-center assignments", () => {
    const source = state();
    const command = {
      type: "SET_WORKED_TILES" as const,
      cityId: "city-1",
      workedTileIds: ["1,0", "0,1"],
    };

    expect(SetWorkedTilesAction.validate(source, command)).toEqual({ valid: true });
    const next = SetWorkedTilesAction.perform(source, command);
    expect(next.cities[0].workedTileIds).toEqual(["1,0", "0,1"]);
    expect(source.cities[0].workedTileIds).toEqual([]);
    expect(next.cities[0]).not.toBe(source.cities[0]);
  });

  it.each([
    ["city center", ["0,0"], /automatically/i],
    ["duplicate", ["1,0", "1,0"], /unique/i],
    ["missing", ["9,9"], /not found/i],
    ["outside radius", ["4,0"], /radius/i],
  ])("rejects %s without changing the source", (_label, workedTileIds, reason) => {
    const source = state({ cities: [city({ population: 5, territory: ["0,0", "1,0", "4,0"] })] });
    const snapshot = structuredClone(source);
    const result = SetWorkedTilesAction.validate(source, {
      type: "SET_WORKED_TILES",
      cityId: "city-1",
      workedTileIds,
    });
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.reason).toMatch(reason);
    expect(source).toEqual(snapshot);
  });

  it("rejects over-population, foreign, mountain, ocean, and cross-city assignments", () => {
    const cases: readonly [GameState, readonly string[], RegExp][] = [
      [state({ cities: [city({ population: 1 })] }), ["1,0", "0,1"], /population/i],
      [state({ map: { "0,0": tile("0,0"), "1,0": tile("1,0", yields(), { ownerId: "p2" }) } }), ["1,0"], /owned/i],
      [state({ map: { "0,0": tile("0,0"), "1,0": tile("1,0", yields(), { relief: "mountains" }) } }), ["1,0"], /workable/i],
      [state({ map: { "0,0": tile("0,0"), "1,0": tile("1,0", yields(), { baseTerrain: "ocean" }) } }), ["1,0"], /workable/i],
      [state({ cities: [city(), city({ city_id: "city-2", position: "2,0", workedTileIds: ["1,0"] })] }), ["1,0"], /another city/i],
    ];

    for (const [source, workedTileIds, reason] of cases) {
      const result = SetWorkedTilesAction.validate(source, {
        type: "SET_WORKED_TILES",
        cityId: "city-1",
        workedTileIds,
      });
      expect(result.valid).toBe(false);
      if (!result.valid) expect(result.reason).toMatch(reason);
    }
  });
});

describe("worked city economy", () => {
  it("works the city center for free at the minimum 2 Food and 1 Production", () => {
    const alpha = city({ population: 1, workedTileIds: [] });
    const source = state({
      cities: [alpha],
      map: { "0,0": tile("0,0", yields()) },
    });

    expect(computeCityYields(source, alpha)).toEqual(yields(2, 1));
  });

  it("keeps all six yields independent and ignores unworked territory", () => {
    const alpha = city({
      population: 1,
      workedTileIds: ["1,0"],
      buildings: ["BUILDING_GRANARY"],
    });
    const source = state({
      cities: [alpha],
      map: {
        "0,0": tile("0,0", yields(2, 3, 5, 7, 11, 13)),
        "1,0": tile("1,0", yields(17, 19, 23, 29, 31, 37), { improvement: "farm" }),
        "0,1": tile("0,1", yields(100, 100, 100, 100, 100, 100)),
      },
      runtimeContent: {
        canonicalYields: {} as NonNullable<GameState["runtimeContent"]>["canonicalYields"],
        improvements: {
          farm: { definitionId: "IMPROVEMENT_FARM", yieldChanges: yields(1) },
        },
        buildings: {
          BUILDING_GRANARY: {
            definitionId: "BUILDING_GRANARY",
            cost: 65,
            housing: 2,
            yieldChanges: yields(1),
          },
        },
      },
    });

    expect(computeCityYields(source, alpha)).toEqual(
      yields(21, 22, 28, 36, 42, 50),
    );
  });

  it("uses two Food per citizen, Housing multipliers, overflow, and active-player scope", () => {
    const alpha = city({ population: 2, housing: 4, foodAccumulated: 15 });
    const beta = city({ city_id: "city-2", owner_id: "p2", population: 1, foodAccumulated: 9 });
    const source = state({
      cities: [alpha, beta],
      map: { "0,0": tile("0,0", yields(10)) },
    });

    const next = runGrowthSystem(source);
    expect(next.cities[0].population).toBe(3);
    expect(next.cities[0].foodAccumulated).toBe(1);
    expect(next.cities[1]).toBe(beta);
  });

  it.each([
    [3, 2],
    [2, 1],
  ])("applies reduced growth with housing=%i", (housing, expectedFood) => {
    const source = state({
      cities: [city({ population: 2, housing, foodAccumulated: 0 })],
      map: { "0,0": tile("0,0", yields(8)) },
    });
    expect(runGrowthSystem(source).cities[0].foodAccumulated).toBe(expectedFood);
  });

  it("stops growth at Housing plus five", () => {
    const source = state({
      cities: [city({ population: 8, housing: 3, foodAccumulated: 100 })],
      map: { "0,0": tile("0,0", yields(100)) },
    });
    expect(runGrowthSystem(source).cities[0].population).toBe(8);
  });

  it("advances queues with Production only and stockpiles only Gold and Faith", () => {
    const source = state({
      cities: [city({
        population: 1,
        production_queue: [{ type_id: "BUILDING_GRANARY", kind: "building", progress_points: 0, cost: 10 }],
      })],
      map: { "0,0": tile("0,0", yields(100, 4, 3, 7, 11, 5)) },
    });

    const next = runProductionSystem(source);
    expect(next.cities[0].production_queue[0].progress_points).toBe(4);
    expect(next.cities[0].cultureAccumulated).toBe(11);
    expect(next.players[0].treasury).toEqual({ gold: 3, faith: 5 });
  });

  it("applies pack-backed building Housing and retains Production overflow", () => {
    const source = state({
      cities: [city({
        population: 1,
        housing: 5,
        production_queue: [{ type_id: "BUILDING_GRANARY", kind: "building", progress_points: 8, cost: 10 }],
      })],
      map: { "0,0": tile("0,0", yields(0, 5)) },
      runtimeContent: {
        canonicalYields: {} as NonNullable<GameState["runtimeContent"]>["canonicalYields"],
        improvements: {},
        buildings: {
          BUILDING_GRANARY: {
            definitionId: "BUILDING_GRANARY",
            cost: 10,
            housing: 2,
            yieldChanges: yields(1),
          },
        },
      },
    });

    const next = runProductionSystem(source);
    expect(next.cities[0].buildings).toContain("BUILDING_GRANARY");
    expect(next.cities[0].housing).toBe(7);
    expect(next.cities[0].productionOverflow).toBe(3);
  });
});
