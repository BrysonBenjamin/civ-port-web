import { describe, expect, it } from "vitest";
import { CULTURE_BORDER_THRESHOLD_BASE, STARTING_CITY_HOUSING } from "../src/constants";
import { EMPTY_RESEARCH_PROGRESS } from "../src/systems/progression/progressionTypes";
import { runBorderExpansionSystem } from "../src/systems/economy/borderExpansionSystem";
import { runProductionSystem } from "../src/systems/economy/productionSystem";
import type { City, GameState, Player, Tile } from "../src/types";
import type { HexId } from "../src/types";

// ─── Minimal fixture helpers ─────────────────────────────────────────────────

function makePlayer(overrides: Partial<Player> = {}): Player {
  return {
    player_id: "p1",
    name: "Player 1",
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
    resourceLedger: {},
    ...overrides,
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

const ZERO_YIELDS: Tile["yields"] = {
  food: 0,
  production: 0,
  gold: 0,
  science: 0,
  culture: 0,
  faith: 0,
};

function makeYields(overrides: Partial<Tile["yields"]>): Tile["yields"] {
  return { ...ZERO_YIELDS, ...overrides };
}

function makeTile(hexId: HexId, yields: Tile["yields"] = ZERO_YIELDS): Tile {
  const [q, r] = hexId.split(",").map(Number);
  return {
    hex_id: hexId,
    coord: { q, r },
    baseTerrain: "plains",
    feature: "none",
    yields,
    ownerId: null,
    improvement: null,
    unitIds: [],
    cityId: null,
  };
}

function makeState(
  city: City,
  map: Record<HexId, Tile>,
  extraCities: City[] = [],
): GameState {
  return {
    turn: 1,
    activePlayerIndex: 0,
    phase: "playing",
    era: "ANCIENT",
    players: [makePlayer()],
    religions: {},
    map,
    units: [],
    cities: [city, ...extraCities],
    districts: [],
    unitSlots: {},
    mapSize: { width: 10, height: 10 },
    actionHistory: [],
    globalModifiers: {},
    activeModifiers: [],
    log: [],
    randomSeed: 0,
  };
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe("runBorderExpansionSystem", () => {
  it("does not expand when cultureAccumulated is below threshold", () => {
    const city = makeCity({ territory: ["0,0"], cultureAccumulated: 0 });
    // Threshold for 1-tile territory = BASE * (1 + 1) = 40
    const map: Record<HexId, Tile> = {
      "0,0": makeTile("0,0"),
      "1,0": makeTile("1,0"),
    };
    const next = runBorderExpansionSystem(makeState(city, map));
    expect(next.cities[0].territory).toEqual(["0,0"]);
    expect(next.cities[0].cultureAccumulated).toBe(0);
  });

  it("expands border when cultureAccumulated meets threshold", () => {
    const threshold = CULTURE_BORDER_THRESHOLD_BASE * 2; // territory.length=1 → BASE*2
    const city = makeCity({ territory: ["0,0"], cultureAccumulated: threshold });
    const map: Record<HexId, Tile> = {
      "0,0": makeTile("0,0"),
      "1,0": makeTile("1,0", makeYields({ food: 2 })),
    };
    const next = runBorderExpansionSystem(makeState(city, map));
    expect(next.cities[0].territory).toContain("1,0");
    expect(next.cities[0].cultureAccumulated).toBe(0);
  });

  it("resets cultureAccumulated to 0 after expansion", () => {
    const threshold = CULTURE_BORDER_THRESHOLD_BASE * 2;
    const city = makeCity({ territory: ["0,0"], cultureAccumulated: threshold + 10 });
    const map: Record<HexId, Tile> = {
      "0,0": makeTile("0,0"),
      "1,0": makeTile("1,0", makeYields({ food: 1 })),
    };
    const next = runBorderExpansionSystem(makeState(city, map));
    expect(next.cities[0].cultureAccumulated).toBe(0);
  });

  it("claims the highest-yield adjacent tile", () => {
    const threshold = CULTURE_BORDER_THRESHOLD_BASE * 2;
    const city = makeCity({ territory: ["0,0"], cultureAccumulated: threshold });
    // "1,0" adjacent with low yield; "0,1" with higher yield
    const map: Record<HexId, Tile> = {
      "0,0": makeTile("0,0"),
      "1,0": makeTile("1,0", makeYields({ food: 1 })),
      "0,1": makeTile("0,1", makeYields({ food: 3, production: 1 })),
    };
    const next = runBorderExpansionSystem(makeState(city, map));
    expect(next.cities[0].territory).toContain("0,1");
    expect(next.cities[0].territory).not.toContain("1,0");
  });

  it("sets tile.ownerId to the city owner after expansion", () => {
    const threshold = CULTURE_BORDER_THRESHOLD_BASE * 2;
    const city = makeCity({ territory: ["0,0"], cultureAccumulated: threshold });
    const map: Record<HexId, Tile> = {
      "0,0": makeTile("0,0"),
      "1,0": makeTile("1,0", makeYields({ food: 1 })),
    };
    const next = runBorderExpansionSystem(makeState(city, map));
    expect(next.map["1,0"].ownerId).toBe("p1");
  });

  it("does not claim tiles already in another city's territory", () => {
    const threshold = CULTURE_BORDER_THRESHOLD_BASE * 2;
    const city = makeCity({ city_id: "city-1", territory: ["0,0"], cultureAccumulated: threshold });
    const otherCity = makeCity({
      city_id: "city-2",
      owner_id: "p2",
      territory: ["1,0"],
      position: "1,0",
    });
    // Only unclaimed adjacent tile that can be claimed is "-1,0"
    const map: Record<HexId, Tile> = {
      "0,0": makeTile("0,0"),
      "1,0": makeTile("1,0"),
      "-1,0": makeTile("-1,0", makeYields({ food: 2 })),
    };
    const next = runBorderExpansionSystem(makeState(city, map, [otherCity]));
    expect(next.cities[0].territory).not.toContain("1,0");
    expect(next.cities[0].territory).toContain("-1,0");
  });

  it("does nothing when no unclaimed adjacent tiles exist", () => {
    const threshold = CULTURE_BORDER_THRESHOLD_BASE * 2;
    const city = makeCity({ territory: ["0,0"], cultureAccumulated: threshold });
    // Only the city's own tile in the map; no neighbours present
    const map: Record<HexId, Tile> = {
      "0,0": makeTile("0,0"),
    };
    const next = runBorderExpansionSystem(makeState(city, map));
    expect(next.cities[0].territory).toEqual(["0,0"]);
    expect(next.cities[0].cultureAccumulated).toBe(threshold);
  });

  it("skips other players' cities unchanged", () => {
    const threshold = CULTURE_BORDER_THRESHOLD_BASE * 2;
    // city-2 belongs to p2, which is not the active player
    const p2City = makeCity({
      city_id: "city-2",
      owner_id: "p2",
      territory: ["5,5"],
      cultureAccumulated: threshold + 999,
    });
    const map: Record<HexId, Tile> = {
      "5,5": makeTile("5,5"),
      "6,5": makeTile("6,5", makeYields({ food: 3 })),
    };
    const state = makeState(makeCity(), map, [p2City]);
    const next = runBorderExpansionSystem(state);
    const p2CityAfter = next.cities.find((c) => c.city_id === "city-2")!;
    expect(p2CityAfter.territory).toEqual(["5,5"]);
  });

  it("threshold scales with territory size (larger territory = higher threshold)", () => {
    // territory.length = 7 → threshold = BASE * 8
    const territory: HexId[] = ["0,0", "1,0", "0,1", "-1,1", "-1,0", "0,-1", "1,-1"];
    const belowThreshold = CULTURE_BORDER_THRESHOLD_BASE * (territory.length + 1) - 1;
    const city = makeCity({ territory, cultureAccumulated: belowThreshold });
    const map: Record<HexId, Tile> = Object.fromEntries(
      [...territory, "2,0"].map((id) => [id, makeTile(id, makeYields({ food: 1 }))])
    );
    const next = runBorderExpansionSystem(makeState(city, map));
    expect(next.cities[0].territory.length).toBe(territory.length); // no expansion yet
  });
});

describe("productionSystem culture accumulation", () => {
  it("adds center and assigned worked-tile Culture each turn", () => {
    const city = makeCity({
      territory: ["0,0", "1,0"],
      workedTileIds: ["1,0"],
      cultureAccumulated: 5,
    });
    const map: Record<HexId, Tile> = {
      "0,0": makeTile("0,0", makeYields({ culture: 2 })),
      "1,0": makeTile("1,0", makeYields({ culture: 3 })),
    };
    const next = runProductionSystem(makeState(city, map));
    // 5 existing + 2 center + 3 assigned tile Culture = 10.
    expect(next.cities[0].cultureAccumulated).toBe(10);
  });

  it("does not add Culture from owned but unworked territory", () => {
    const city = makeCity({ territory: ["0,0", "1,0"], cultureAccumulated: 5 });
    const map: Record<HexId, Tile> = {
      "0,0": makeTile("0,0", makeYields({ culture: 2 })),
      "1,0": makeTile("1,0", makeYields({ culture: 30 })),
    };

    const next = runProductionSystem(makeState(city, map));

    expect(next.cities[0].cultureAccumulated).toBe(7);
  });

  it("starts from 0 when cultureAccumulated is absent", () => {
    const city = makeCity({ territory: ["0,0"] });
    const map: Record<HexId, Tile> = {
      "0,0": makeTile("0,0", makeYields({ culture: 4 })),
    };
    const next = runProductionSystem(makeState(city, map));
    expect(next.cities[0].cultureAccumulated).toBe(4);
  });
});
