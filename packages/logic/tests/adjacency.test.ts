/**
 * @file tests/adjacency.test.ts
 * Sprint 1.2 — The Recursive Adjacency Solver
 *
 * All tests use inline GameState fixtures — no shared mutable setup.
 * The solver is a pure function; no state is mutated across tests.
 */

import { describe, it, expect } from "vitest";
import { resolveDistrictYield, mergeYieldMaps } from "../src/systems/economy/adjacency";
import { TIER_MULTIPLIER } from "../src/types/adjacency";
import type {
  GameState,
  District,
  Player,
  AdjacencyDictionary,
} from "../src/types";

// ─── Tile / State factory helpers ────────────────────────────────────────────

type TileFeature = "none" | "mountains" | "geothermal_fissure" | "woods" | "hills" | "reef" | "rainforest" | "marsh";

function makeTile(hexId: string, feature: TileFeature = "none") {
  const [q, r] = hexId.split(",").map(Number);
  return {
    hex_id: hexId,
    coord: { q, r },
    baseTerrain: "plains" as const,
    feature,
    yields: { food: 0, production: 0, gold: 0, science: 0, culture: 0, faith: 0 },
    ownerId: null,
    improvement: null,
    unitIds: [],
    cityId: null,
  };
}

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
  };
}

function makeState(
  districts: District[],
  mapEntries: [string, TileFeature][]
): GameState {
  const map = Object.fromEntries(
    mapEntries.map(([hexId, feature]) => [hexId, makeTile(hexId, feature)])
  );
  return {
    turn: 1,
    activePlayerIndex: 0,
    phase: "playing",
    era: "ANCIENT",
    players: [makePlayer()],
    religions: {},
    map,
    units: [],
    cities: [],
    districts,
    unitSlots: {},
    mapSize: { width: 10, height: 10 },
    actionHistory: [],
    globalModifiers: {},
    activeModifiers: [],
    log: [],
    randomSeed: 42,
  };
}

// ─── Primary specification test ───────────────────────────────────────────────
//
// Setup: Campus at (0,0)
//   Neighbours at (1,0) and (-1,0) → mountains    [standard: +1 science each]
//   Neighbour at  (0,1)            → geothermal_fissure  [major:    +2 science]
//   Remaining 3 neighbours         → "none" (no yield)
//
// Expected: 2×1 + 1×2 = 4 science

describe("resolveDistrictYield — primary specification", () => {
  const campusId = "city-1:CAMPUS:0,0";

  const districts: District[] = [
    { district_id: campusId, city_id: "city-1", type: "CAMPUS", hex_id: "0,0" },
  ];

  // (0,0) neighbours in flat-top axial: (1,0) (-1,0) (0,1) (0,-1) (1,-1) (-1,1)
  const mapEntries: [string, TileFeature][] = [
    ["0,0",  "none"],               // campus itself
    ["1,0",  "mountains"],          // standard +1 science
    ["-1,0", "mountains"],          // standard +1 science
    ["0,1",  "geothermal_fissure"], // major    +2 science
    ["0,-1", "none"],
    ["1,-1", "none"],
    ["-1,1", "none"],
  ];

  const dictionary: AdjacencyDictionary = {
    CAMPUS: [
      {
        condition: { kind: "feature", value: "mountains" },
        tier: "standard",
        yields: { science: 1 },
      },
      {
        condition: { kind: "feature", value: "geothermal_fissure" },
        tier: "major",
        yields: { science: 1 },
      },
    ],
  };

  it("returns exactly +4 science for Campus with 2× mountains + 1× geothermal_fissure", () => {
    const state = makeState(districts, mapEntries);
    const result = resolveDistrictYield(campusId, state, dictionary);
    expect(result.science).toBe(4);
  });

  it("returns no other yield keys beyond science", () => {
    const state = makeState(districts, mapEntries);
    const result = resolveDistrictYield(campusId, state, dictionary);
    expect(Object.keys(result)).toEqual(["science"]);
  });
});

// ─── Tier arithmetic ──────────────────────────────────────────────────────────

describe("resolveDistrictYield — minor tier floor behaviour", () => {
  it("floors fractional totals: 1 match at minor tier yields 0, not 0.5", () => {
    const districtId = "city-1:CAMPUS:0,0";
    const state = makeState(
      [{ district_id: districtId, city_id: "city-1", type: "CAMPUS", hex_id: "0,0" }],
      [["0,0", "none"], ["1,0", "woods"]]
    );
    const dict: AdjacencyDictionary = {
      CAMPUS: [
        { condition: { kind: "feature", value: "woods" }, tier: "minor", yields: { culture: 1 } },
      ],
    };
    const result = resolveDistrictYield(districtId, state, dict);
    expect(result.culture ?? 0).toBe(0);
  });

  it("2 matches at minor tier yields exactly 1 (Math.floor(2 × 0.5))", () => {
    const districtId = "city-1:CAMPUS:0,0";
    const state = makeState(
      [{ district_id: districtId, city_id: "city-1", type: "CAMPUS", hex_id: "0,0" }],
      [["0,0", "none"], ["1,0", "woods"], ["-1,0", "woods"]]
    );
    const dict: AdjacencyDictionary = {
      CAMPUS: [
        { condition: { kind: "feature", value: "woods" }, tier: "minor", yields: { culture: 1 } },
      ],
    };
    const result = resolveDistrictYield(districtId, state, dict);
    expect(result.culture).toBe(1);
  });

  it("4 matches at minor tier yields 2 (Math.floor(4 × 0.5))", () => {
    const districtId = "city-1:CAMPUS:0,0";
    const state = makeState(
      [{ district_id: districtId, city_id: "city-1", type: "CAMPUS", hex_id: "0,0" }],
      [
        ["0,0", "none"],
        ["1,0",  "woods"],
        ["-1,0", "woods"],
        ["0,1",  "woods"],
        ["0,-1", "woods"],
      ]
    );
    const dict: AdjacencyDictionary = {
      CAMPUS: [
        { condition: { kind: "feature", value: "woods" }, tier: "minor", yields: { culture: 1 } },
      ],
    };
    const result = resolveDistrictYield(districtId, state, dict);
    expect(result.culture).toBe(2);
  });
});

describe("resolveDistrictYield — standard and major tiers", () => {
  it("standard tier: 3 matching mountains gives +3 science", () => {
    const districtId = "city-1:CAMPUS:0,0";
    const state = makeState(
      [{ district_id: districtId, city_id: "city-1", type: "CAMPUS", hex_id: "0,0" }],
      [["0,0", "none"], ["1,0", "mountains"], ["-1,0", "mountains"], ["0,1", "mountains"]]
    );
    const dict: AdjacencyDictionary = {
      CAMPUS: [
        { condition: { kind: "feature", value: "mountains" }, tier: "standard", yields: { science: 1 } },
      ],
    };
    const result = resolveDistrictYield(districtId, state, dict);
    expect(result.science).toBe(3);
  });

  it("major tier: 1 geothermal_fissure gives +2 science", () => {
    const districtId = "city-1:CAMPUS:0,0";
    const state = makeState(
      [{ district_id: districtId, city_id: "city-1", type: "CAMPUS", hex_id: "0,0" }],
      [["0,0", "none"], ["1,0", "geothermal_fissure"]]
    );
    const dict: AdjacencyDictionary = {
      CAMPUS: [
        { condition: { kind: "feature", value: "geothermal_fissure" }, tier: "major", yields: { science: 1 } },
      ],
    };
    const result = resolveDistrictYield(districtId, state, dict);
    expect(result.science).toBe(2);
  });
});

// ─── District-to-district adjacency ──────────────────────────────────────────

describe("resolveDistrictYield — district condition", () => {
  it("counts adjacent districts of a specific type", () => {
    // Industrial Zone gets +1 production per adjacent ENCAMPMENT
    const izId = "city-1:INDUSTRIAL_ZONE:0,0";
    const enc1 = "city-1:ENCAMPMENT:1,0";
    const enc2 = "city-1:ENCAMPMENT:-1,0";
    const state = makeState(
      [
        { district_id: izId,  city_id: "city-1", type: "INDUSTRIAL_ZONE", hex_id: "0,0" },
        { district_id: enc1, city_id: "city-1", type: "ENCAMPMENT",      hex_id: "1,0" },
        { district_id: enc2, city_id: "city-1", type: "ENCAMPMENT",      hex_id: "-1,0" },
      ],
      [["0,0", "none"], ["1,0", "none"], ["-1,0", "none"]]
    );
    const dict: AdjacencyDictionary = {
      INDUSTRIAL_ZONE: [
        { condition: { kind: "district", value: "ENCAMPMENT" }, tier: "standard", yields: { production: 1 } },
      ],
    };
    const result = resolveDistrictYield(izId, state, dict);
    expect(result.production).toBe(2);
  });
});

// ─── Multi-yield rules ────────────────────────────────────────────────────────

describe("resolveDistrictYield — multiple yield keys in one rule", () => {
  it("a single rule can boost multiple yield types simultaneously", () => {
    const districtId = "city-1:HOLY_SITE:0,0";
    const state = makeState(
      [{ district_id: districtId, city_id: "city-1", type: "HOLY_SITE", hex_id: "0,0" }],
      [["0,0", "none"], ["1,0", "mountains"]]
    );
    const dict: AdjacencyDictionary = {
      HOLY_SITE: [
        {
          condition: { kind: "feature", value: "mountains" },
          tier: "standard",
          yields: { faith: 1, culture: 1 },
        },
      ],
    };
    const result = resolveDistrictYield(districtId, state, dict);
    expect(result.faith).toBe(1);
    expect(result.culture).toBe(1);
  });
});

// ─── Edge cases ───────────────────────────────────────────────────────────────

describe("resolveDistrictYield — edge cases", () => {
  it("returns {} when no neighbours match any rule", () => {
    const districtId = "city-1:CAMPUS:0,0";
    const state = makeState(
      [{ district_id: districtId, city_id: "city-1", type: "CAMPUS", hex_id: "0,0" }],
      [["0,0", "none"], ["1,0", "none"]]
    );
    const dict: AdjacencyDictionary = {
      CAMPUS: [
        { condition: { kind: "feature", value: "mountains" }, tier: "standard", yields: { science: 1 } },
      ],
    };
    const result = resolveDistrictYield(districtId, state, dict);
    expect(result).toEqual({});
  });

  it("returns {} when district has no rules in the dictionary", () => {
    const districtId = "city-1:HARBOR:0,0";
    const state = makeState(
      [{ district_id: districtId, city_id: "city-1", type: "HARBOR", hex_id: "0,0" }],
      [["0,0", "none"], ["1,0", "mountains"]]
    );
    const dict: AdjacencyDictionary = {
      CAMPUS: [
        { condition: { kind: "feature", value: "mountains" }, tier: "standard", yields: { science: 1 } },
      ],
    };
    const result = resolveDistrictYield(districtId, state, dict);
    expect(result).toEqual({});
  });

  it("returns {} when the district ID is not found in state", () => {
    const state = makeState([], []);
    const result = resolveDistrictYield("nonexistent-id", state, {});
    expect(result).toEqual({});
  });

  it("does not mutate the input state", () => {
    const districtId = "city-1:CAMPUS:0,0";
    const state = makeState(
      [{ district_id: districtId, city_id: "city-1", type: "CAMPUS", hex_id: "0,0" }],
      [["0,0", "none"], ["1,0", "mountains"]]
    );
    const frozen = JSON.stringify(state);
    const dict: AdjacencyDictionary = {
      CAMPUS: [{ condition: { kind: "feature", value: "mountains" }, tier: "standard", yields: { science: 1 } }],
    };
    resolveDistrictYield(districtId, state, dict);
    expect(JSON.stringify(state)).toBe(frozen);
  });
});

// ─── mergeYieldMaps ───────────────────────────────────────────────────────────

describe("mergeYieldMaps", () => {
  it("sums values for the same key across multiple maps", () => {
    const result = mergeYieldMaps(
      { science: 2, production: 1 },
      { science: 4, gold: 3 },
      { production: 2 }
    );
    expect(result.science).toBe(6);
    expect(result.production).toBe(3);
    expect(result.gold).toBe(3);
  });

  it("returns {} for no arguments", () => {
    expect(mergeYieldMaps()).toEqual({});
  });

  it("returns the same single map passed in", () => {
    const result = mergeYieldMaps({ faith: 5 });
    expect(result.faith).toBe(5);
  });
});

// ─── TIER_MULTIPLIER constant contract ────────────────────────────────────────

describe("TIER_MULTIPLIER constants", () => {
  it("minor = 0.5", () => expect(TIER_MULTIPLIER.minor).toBe(0.5));
  it("standard = 1.0", () => expect(TIER_MULTIPLIER.standard).toBe(1.0));
  it("major = 2.0", () => expect(TIER_MULTIPLIER.major).toBe(2.0));
});
