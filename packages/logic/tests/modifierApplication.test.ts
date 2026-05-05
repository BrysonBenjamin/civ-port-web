import { describe, expect, it } from "vitest";
import { applyModifiers } from "../src/modifiers/apply";
import { getDerivedStat } from "../src/modifiers/resolver";
import {
  STAT_COMBAT_EXPERIENCE,
  STAT_GREAT_ENGINEER_POINTS,
  STAT_PRODUCTION,
} from "../src/modifiers/types";
import { runSystems } from "../src/systems/pipeline";
import type {
  City,
  District,
  GameState,
  Player,
  Tile,
  Unit,
} from "../src/types";

function makePlayer(id: string): Player {
  return {
    player_id: id,
    name: id,
    color: "#000",
    isHuman: true,
    treasury: { matter: 0, energy: 0, data: 0, credits: 0 },
    visibility: {},
    techUnlocks: {},
    diplomaticRelations: {},
    unlockedCards: [],
    activeGovernment: null,
    unlockedEurekas: [],
  };
}

function makeTile(hexId: string, cityId: string | null = null): Tile {
  const [q, r] = hexId.split(",").map(Number);

  return {
    hex_id: hexId,
    coord: { q, r },
    baseTerrain: "plains",
    feature: "none",
    yields: { matter: 2, energy: 0, data: 0, credits: 0 },
    ownerId: "p1",
    improvement: null,
    unitIds: [],
    cityId,
  };
}

function makeCity(overrides: Partial<City> = {}): City {
  return {
    city_id: "city-1",
    owner_id: "p1",
    name: "Alpha",
    position: "0,0",
    population: 1,
    housing: 5,
    production_queue: [],
    territory: ["0,0"],
    buildings: [],
    districtIds: ["city-1:CITY_CENTER:0,0"],
    ...overrides,
  };
}

function makeUnit(
  unitId: string,
  typeId: string,
  ownerId = "p1",
): Unit {
  return {
    unit_id: unitId,
    owner_id: ownerId,
    type_id: typeId,
    unit_layer: "MILITARY",
    position: "0,0",
    movement_remaining: 2,
    max_movement: 2,
    facing_direction: 0,
    current_health: 100,
    max_health: 100,
    base_strength: 20,
    experience_points: 0,
    tags: typeId === "ARCHER" ? ["ranged_attack"] : [],
  };
}

function makeState(overrides: Partial<GameState> = {}): GameState {
  const cityCenter: District = {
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
    players: [makePlayer("p1"), makePlayer("p2")],
    religions: {},
    map: {
      "0,0": makeTile("0,0", "city-1"),
    },
    units: [],
    cities: [makeCity()],
    districts: [cityCenter],
    unitSlots: {},
    mapSize: { width: 4, height: 4 },
    actionHistory: [],
    globalModifiers: {},
    activeModifiers: [],
    log: [],
    randomSeed: 11,
    ...overrides,
  };
}

describe("applyModifiers", () => {
  it("mounts great engineer points from an Industrial Zone district", () => {
    const industrialZone: District = {
      district_id: "city-1:INDUSTRIAL_ZONE:1,0",
      city_id: "city-1",
      type: "INDUSTRIAL_ZONE",
      hex_id: "1,0",
    };

    const state = makeState({
      cities: [
        makeCity({
          districtIds: ["city-1:CITY_CENTER:0,0", industrialZone.district_id],
        }),
      ],
      districts: [
        {
          district_id: "city-1:CITY_CENTER:0,0",
          city_id: "city-1",
          type: "CITY_CENTER",
          hex_id: "0,0",
        },
        industrialZone,
      ],
      map: {
        "0,0": makeTile("0,0", "city-1"),
        "1,0": makeTile("1,0"),
      },
    });

    const next = applyModifiers(state, { kind: "GLOBAL" });
    expect(getDerivedStat("city-1", STAT_GREAT_ENGINEER_POINTS, 0, next)).toBe(1);
  });

  it("mounts powered production bonuses without duplicating on reapply", () => {
    const state = makeState({
      cities: [makeCity({ buildings: ["BUILDING_FACTORY"] })],
    });

    const once = applyModifiers(state, { kind: "GLOBAL" });
    const twice = applyModifiers(once, { kind: "GLOBAL" });

    expect(getDerivedStat("city-1", STAT_PRODUCTION, 10, once)).toBe(14);
    expect(getDerivedStat("city-1", STAT_PRODUCTION, 10, twice)).toBe(14);
    expect(twice.activeModifiers).toHaveLength(once.activeModifiers.length);
  });

  it("mounts melee and ranged combat experience bonuses for the owning player", () => {
    const state = makeState({
      cities: [makeCity({ buildings: ["BUILDING_BARRACKS"] })],
      units: [
        makeUnit("u-warrior", "WARRIOR", "p1"),
        makeUnit("u-archer", "ARCHER", "p1"),
        makeUnit("u-enemy", "WARRIOR", "p2"),
      ],
    });

    const next = applyModifiers(state, { kind: "GLOBAL" });

    expect(getDerivedStat("u-warrior", STAT_COMBAT_EXPERIENCE, 100, next)).toBe(125);
    expect(getDerivedStat("u-archer", STAT_COMBAT_EXPERIENCE, 100, next)).toBe(125);
    expect(getDerivedStat("u-enemy", STAT_COMBAT_EXPERIENCE, 100, next)).toBe(100);
  });
});

describe("runSystems modifier refresh", () => {
  it("refreshes registry-backed modifiers at the start of the end-turn pipeline", () => {
    const state = makeState({
      cities: [makeCity({ buildings: ["BUILDING_FACTORY"] })],
    });

    const next = runSystems(state);
    expect(getDerivedStat("city-1", STAT_PRODUCTION, 0, next)).toBe(4);
  });
});
