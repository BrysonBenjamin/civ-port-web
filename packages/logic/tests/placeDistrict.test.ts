/**
 * @file tests/placeDistrict.test.ts
 * Sprint 1.1 — Entity Ownership & Unstacked Placement
 *
 * Tests the full PLACE_DISTRICT pipeline:
 *   validate() → success and failure paths
 *   perform()  → state delta shape and immutability guarantee
 */

import { describe, it, expect } from "vitest";
import { PlaceDistrictAction } from "../src/actions/handlers/placeDistrict";
import { createHexEdges } from "@civ/types";
import type {
  GameState,
  City,
  District,
  Player,
  PlaceDistrictCommand,
} from "../src/types";

// ─── Minimal state factory ────────────────────────────────────────────────────
//
// Builds the smallest possible GameState that exercises district placement.
// Tiles are omitted from the map where they don't affect the test assertions.

function makePlayer(id: string): Player {
  return {
    player_id: id,
    name: id,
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

/**
 * Build a minimal city centered at (0,0) with territory:
 *   (0,0)  ← City Center
 *   (1,0)  ← adjacent to center
 *   (0,1)  ← adjacent to center
 *   (2,0)  ← NOT adjacent to center (distance = 2)
 *   (3,0)  ← NOT adjacent to center (distance = 3)
 */
function makeCity(ownerId: string): City {
  return {
    city_id: "city-1",
    owner_id: ownerId,
    name: "TestCity",
    position: "0,0",
    population: 1,
    housing: 5,
    production_queue: [],
    territory: ["0,0", "1,0", "0,1", "2,0", "3,0"],
    buildings: [],
    districtIds: ["city-1:CITY_CENTER:0,0"],
  };
}

function makeBaseState(overrides: Partial<GameState> = {}): GameState {
  const player = makePlayer("p1");
  const city = makeCity("p1");

  const existingCityCenterDistrict: District = {
    district_id: "city-1:CITY_CENTER:0,0",
    city_id: "city-1",
    type: "CITY_CENTER",
    hex_id: "0,0",
  };

  return {
    turn: 1,
    activePlayerIndex: 0,
    phase: "playing",
    era: "ANCIENT",
    players: [player],
    religions: {},
    map: {
      // Provide feature info for tiles that geospatial tests reference
      "0,0":  { hex_id: "0,0",  coord: { q: 0, r: 0 }, baseTerrain: "plains",   feature: "none",      yields: { food:0,production:0,gold:0,science:0,culture:0,faith:0 }, ownerId: "p1", improvement: null, unitIds: [], cityId: "city-1" },
      "1,0":  { hex_id: "1,0",  coord: { q: 1, r: 0 }, baseTerrain: "plains",   feature: "none",      yields: { food:0,production:0,gold:0,science:0,culture:0,faith:0 }, ownerId: "p1", improvement: null, unitIds: [], cityId: null },
      "0,1":  { hex_id: "0,1",  coord: { q: 0, r: 1 }, baseTerrain: "plains",   feature: "none",      yields: { food:0,production:0,gold:0,science:0,culture:0,faith:0 }, ownerId: "p1", improvement: null, unitIds: [], cityId: null },
      "2,0":  { hex_id: "2,0",  coord: { q: 2, r: 0 }, baseTerrain: "plains",   feature: "none",      yields: { food:0,production:0,gold:0,science:0,culture:0,faith:0 }, ownerId: "p1", improvement: null, unitIds: [], cityId: null },
      "3,0":  { hex_id: "3,0",  coord: { q: 3, r: 0 }, baseTerrain: "grassland",feature: "none",      yields: { food:0,production:0,gold:0,science:0,culture:0,faith:0 }, ownerId: "p1", improvement: null, unitIds: [], cityId: null },
      "2,-1": { hex_id: "2,-1", coord: { q: 2, r:-1 }, baseTerrain: "tundra",   feature: "mountains", yields: { food:0,production:0,gold:0,science:0,culture:0,faith:0 }, ownerId: null, improvement: null, unitIds: [], cityId: null },
    },
    units: [],
    cities: [city],
    districts: [existingCityCenterDistrict],
    unitSlots: {},
    mapSize: { width: 10, height: 10 },
    actionHistory: [],
    globalModifiers: {},
    activeModifiers: [],
    log: [],
    randomSeed: 42,
    ...overrides,
  };
}

// ─── Success path ─────────────────────────────────────────────────────────────

describe("PLACE_DISTRICT — success path", () => {
  it("places a CAMPUS on a valid owned hex and returns the updated state delta", () => {
    const state = makeBaseState();
    const cmd: PlaceDistrictCommand = {
      type: "PLACE_DISTRICT",
      playerId: "p1",
      cityId: "city-1",
      districtType: "CAMPUS",
      targetHex: { q: 2, r: 0 },
    };

    const validation = PlaceDistrictAction.validate(state, cmd);
    expect(validation.valid).toBe(true);

    const next = PlaceDistrictAction.perform(state, cmd);
    const districtId = "city-1:CAMPUS:2,0";

    // New district exists in global list
    const placed = next.districts.find((d) => d.district_id === districtId);
    expect(placed).toBeDefined();
    expect(placed!.type).toBe("CAMPUS");
    expect(placed!.hex_id).toBe("2,0");
    expect(placed!.city_id).toBe("city-1");

    // City's districtIds updated
    const updatedCity = next.cities.find((c) => c.city_id === "city-1")!;
    expect(updatedCity.districtIds).toContain(districtId);

    // Log entry appended
    expect(next.log.at(-1)).toMatch(/CAMPUS.*2.*0/);
  });

  it("places an ENCAMPMENT 2 hexes from the city center (non-adjacent)", () => {
    const state = makeBaseState();
    const cmd: PlaceDistrictCommand = {
      type: "PLACE_DISTRICT",
      playerId: "p1",
      cityId: "city-1",
      districtType: "ENCAMPMENT",
      targetHex: { q: 2, r: 0 },  // distance 2 from (0,0) — valid
    };

    expect(PlaceDistrictAction.validate(state, cmd).valid).toBe(true);
  });

  it("places an AQUEDUCT adjacent to a mountain hex", () => {
    // "2,0" is adjacent to "2,-1" which has feature "mountains" in our map
    const state = makeBaseState();
    const cmd: PlaceDistrictCommand = {
      type: "PLACE_DISTRICT",
      playerId: "p1",
      cityId: "city-1",
      districtType: "AQUEDUCT",
      targetHex: { q: 2, r: 0 },
    };

    expect(PlaceDistrictAction.validate(state, cmd).valid).toBe(true);
  });

  it("places an AQUEDUCT when the target hex touches a river edge", () => {
    const state = makeBaseState({
      map: {
        ...makeBaseState().map,
        "2,0": {
          ...makeBaseState().map["2,0"],
          edges: createHexEdges({ E: "river" }),
        },
        "2,-1": {
          ...makeBaseState().map["2,-1"],
          feature: "none",
        },
      },
    });
    const cmd: PlaceDistrictCommand = {
      type: "PLACE_DISTRICT",
      playerId: "p1",
      cityId: "city-1",
      districtType: "AQUEDUCT",
      targetHex: { q: 2, r: 0 },
    };

    expect(PlaceDistrictAction.validate(state, cmd).valid).toBe(true);
  });

  it("does not mutate the input state", () => {
    const state = makeBaseState();
    const original = JSON.stringify(state);
    const cmd: PlaceDistrictCommand = {
      type: "PLACE_DISTRICT",
      playerId: "p1",
      cityId: "city-1",
      districtType: "CAMPUS",
      targetHex: { q: 2, r: 0 },
    };

    PlaceDistrictAction.perform(state, cmd);
    expect(JSON.stringify(state)).toBe(original);
  });
});

// ─── Failure paths ────────────────────────────────────────────────────────────

describe("PLACE_DISTRICT — failure: Encampment adjacent to City Center", () => {
  it("rejects ENCAMPMENT at (1,0) — adjacent to city center at (0,0)", () => {
    const state = makeBaseState();
    const cmd: PlaceDistrictCommand = {
      type: "PLACE_DISTRICT",
      playerId: "p1",
      cityId: "city-1",
      districtType: "ENCAMPMENT",
      targetHex: { q: 1, r: 0 },  // distance 1 from (0,0) — invalid
    };

    const result = PlaceDistrictAction.validate(state, cmd);
    expect(result.valid).toBe(false);
    expect((result as { valid: false; reason: string }).reason).toMatch(
      /adjacent to a City Center/i
    );
  });

  it("rejects ENCAMPMENT adjacent to a second city's center", () => {
    const secondCity = makeCity("p1");
    const secondCityObj: City = {
      ...secondCity,
      city_id: "city-2",
      position: "3,0",          // another city center at (3,0)
      territory: ["3,0", "4,0"],
      districtIds: ["city-2:CITY_CENTER:3,0"],
    };
    const secondCityDistrict: District = {
      district_id: "city-2:CITY_CENTER:3,0",
      city_id: "city-2",
      type: "CITY_CENTER",
      hex_id: "3,0",
    };

    const state = makeBaseState({
      cities: [makeCity("p1"), secondCityObj],
      districts: [
        { district_id: "city-1:CITY_CENTER:0,0", city_id: "city-1", type: "CITY_CENTER", hex_id: "0,0" },
        secondCityDistrict,
      ],
    });

    // (2,0) is adjacent to (3,0) — the second city center
    const cmd: PlaceDistrictCommand = {
      type: "PLACE_DISTRICT",
      playerId: "p1",
      cityId: "city-1",
      districtType: "ENCAMPMENT",
      targetHex: { q: 2, r: 0 },
    };

    const result = PlaceDistrictAction.validate(state, cmd);
    expect(result.valid).toBe(false);
    expect((result as { valid: false; reason: string }).reason).toMatch(
      /adjacent to a City Center/i
    );
  });
});

describe("PLACE_DISTRICT — failure: unowned tile", () => {
  it("rejects placement on a hex outside city territory", () => {
    const state = makeBaseState();
    const cmd: PlaceDistrictCommand = {
      type: "PLACE_DISTRICT",
      playerId: "p1",
      cityId: "city-1",
      districtType: "CAMPUS",
      targetHex: { q: 5, r: 5 },  // not in territory
    };

    const result = PlaceDistrictAction.validate(state, cmd);
    expect(result.valid).toBe(false);
    expect((result as { valid: false; reason: string }).reason).toMatch(
      /not in.*territory/i
    );
  });
});

describe("PLACE_DISTRICT — additional guard cases", () => {
  it("rejects placement on a hex that already has a district", () => {
    const state = makeBaseState({
      districts: [
        { district_id: "city-1:CITY_CENTER:0,0",  city_id: "city-1", type: "CITY_CENTER", hex_id: "0,0" },
        { district_id: "city-1:CAMPUS:2,0",        city_id: "city-1", type: "CAMPUS",      hex_id: "2,0" },
      ],
    });
    const cmd: PlaceDistrictCommand = {
      type: "PLACE_DISTRICT",
      playerId: "p1",
      cityId: "city-1",
      districtType: "HOLY_SITE",
      targetHex: { q: 2, r: 0 },
    };

    const result = PlaceDistrictAction.validate(state, cmd);
    expect(result.valid).toBe(false);
    expect((result as { valid: false; reason: string }).reason).toMatch(
      /already has a CAMPUS/i
    );
  });

  it("rejects CITY_CENTER as a directly placeable type", () => {
    const state = makeBaseState();
    const cmd: PlaceDistrictCommand = {
      type: "PLACE_DISTRICT",
      playerId: "p1",
      cityId: "city-1",
      districtType: "CITY_CENTER",
      targetHex: { q: 2, r: 0 },
    };

    const result = PlaceDistrictAction.validate(state, cmd);
    expect(result.valid).toBe(false);
    expect((result as { valid: false; reason: string }).reason).toMatch(
      /automatically/i
    );
  });

  it("rejects placement when the active player does not own the city", () => {
    const state = makeBaseState({
      cities: [{ ...makeCity("p1"), owner_id: "p2" }],
    });
    const cmd: PlaceDistrictCommand = {
      type: "PLACE_DISTRICT",
      playerId: "p1",
      cityId: "city-1",
      districtType: "CAMPUS",
      targetHex: { q: 2, r: 0 },
    };

    const result = PlaceDistrictAction.validate(state, cmd);
    expect(result.valid).toBe(false);
    expect((result as { valid: false; reason: string }).reason).toMatch(
      /does not belong to the active player/i
    );
  });

  it("rejects AQUEDUCT when no adjacent mountain tile exists", () => {
    // Override the map so (2,-1) is now plains, not mountains
    const state = makeBaseState({
      map: {
        "0,0":  { hex_id: "0,0",  coord: { q: 0, r: 0 }, baseTerrain: "plains", feature: "none", yields: { food:0,production:0,gold:0,science:0,culture:0,faith:0 }, ownerId: "p1", improvement: null, unitIds: [], cityId: "city-1" },
        "1,0":  { hex_id: "1,0",  coord: { q: 1, r: 0 }, baseTerrain: "plains", feature: "none", yields: { food:0,production:0,gold:0,science:0,culture:0,faith:0 }, ownerId: "p1", improvement: null, unitIds: [], cityId: null },
        "0,1":  { hex_id: "0,1",  coord: { q: 0, r: 1 }, baseTerrain: "plains", feature: "none", yields: { food:0,production:0,gold:0,science:0,culture:0,faith:0 }, ownerId: "p1", improvement: null, unitIds: [], cityId: null },
        "2,0":  { hex_id: "2,0",  coord: { q: 2, r: 0 }, baseTerrain: "plains", feature: "none", yields: { food:0,production:0,gold:0,science:0,culture:0,faith:0 }, ownerId: "p1", improvement: null, unitIds: [], cityId: null },
        "3,0":  { hex_id: "3,0",  coord: { q: 3, r: 0 }, baseTerrain: "plains", feature: "none", yields: { food:0,production:0,gold:0,science:0,culture:0,faith:0 }, ownerId: "p1", improvement: null, unitIds: [], cityId: null },
        "2,-1": { hex_id: "2,-1", coord: { q: 2, r:-1 }, baseTerrain: "plains", feature: "none", yields: { food:0,production:0,gold:0,science:0,culture:0,faith:0 }, ownerId: null, improvement: null, unitIds: [], cityId: null },
      },
    });
    const cmd: PlaceDistrictCommand = {
      type: "PLACE_DISTRICT",
      playerId: "p1",
      cityId: "city-1",
      districtType: "AQUEDUCT",
      targetHex: { q: 2, r: 0 },
    };

    const result = PlaceDistrictAction.validate(state, cmd);
    expect(result.valid).toBe(false);
    expect((result as { valid: false; reason: string }).reason).toMatch(
      /adjacent to a mountain/i
    );
  });
});
