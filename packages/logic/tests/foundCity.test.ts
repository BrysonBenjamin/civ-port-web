import { beforeEach, afterEach, describe, expect, it } from "vitest";
import { STARTING_CITY_HOUSING } from "../src/constants";
import { FoundCityAction } from "../src/actions/handlers/foundCity";
import { setupEventBus } from "../src/events/setup";
import { reset } from "../src/events/bus";
import { EMPTY_RESEARCH_PROGRESS } from "../src/systems/progression/progressionTypes";
import type { GameState, Player, Tile, Unit, UnitSlots } from "../src/types";

function makePlayer(): Player {
  return {
    player_id: "p1",
    name: "Player 1",
    color: "#000",
    isHuman: true,
    treasury: { matter: 50, energy: 0, data: 0, credits: 0 },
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

function makeTile(hexId: string, cityId: string | null = null): Tile {
  const [q, r] = hexId.split(",").map(Number);

  return {
    hex_id: hexId,
    coord: { q, r },
    baseTerrain: "plains",
    feature: "none",
    yields: { matter: 2, energy: 0, data: 0, credits: 0 },
    ownerId: null,
    improvement: null,
    unitIds: hexId === "0,0" ? ["settler-1"] : [],
    cityId,
  };
}

function makeSettler(): Unit {
  return {
    unit_id: "settler-1",
    owner_id: "p1",
    type_id: "SETTLER",
    unit_layer: "CIVILIAN",
    position: "0,0",
    movement_remaining: 2,
    max_movement: 2,
    facing_direction: 0,
    current_health: 50,
    max_health: 50,
    base_strength: 0,
    experience_points: 0,
    tags: [],
  };
}

function makeState(): GameState {
  const map = {
    "0,0": makeTile("0,0"),
    "1,0": makeTile("1,0"),
    "0,1": makeTile("0,1"),
    "-1,1": makeTile("-1,1"),
    "-1,0": makeTile("-1,0"),
    "0,-1": makeTile("0,-1"),
    "1,-1": makeTile("1,-1"),
  };
  const unitSlots: Record<string, UnitSlots> = {
    "0,0": { civilian: "settler-1" },
  };

  return {
    turn: 1,
    activePlayerIndex: 0,
    phase: "playing",
    era: "ANCIENT",
    players: [makePlayer()],
    religions: {},
    map,
    units: [makeSettler()],
    cities: [],
    districts: [],
    unitSlots,
    mapSize: { width: 3, height: 3 },
    actionHistory: [],
    globalModifiers: {},
    activeModifiers: [],
    log: [],
    randomSeed: 0,
    nextCityId: 0,
  };
}

describe("FoundCityAction", () => {
  beforeEach(() => { setupEventBus(); });
  afterEach(() => { reset(); });

  it("assigns the starting housing value to newly founded cities", () => {
    const state = makeState();
    const command = {
      type: "FOUND_CITY" as const,
      unit_id: "settler-1",
      city_name: "New Alpha",
    };

    const validation = FoundCityAction.validate(state, command);
    expect(validation.valid).toBe(true);

    const next = FoundCityAction.perform(state, command);
    expect(next.cities).toHaveLength(1);
    expect(next.cities[0].housing).toBe(STARTING_CITY_HOUSING);
    expect(next.units).toHaveLength(0);
    expect(next.unitSlots["0,0"]).toBeUndefined();
  });

  it("assigns deterministic city IDs from nextCityId counter", () => {
    const state = makeState();
    const command = { type: "FOUND_CITY" as const, unit_id: "settler-1", city_name: "Alpha" };

    const next = FoundCityAction.perform(state, command);
    expect(next.cities[0].city_id).toBe("city-1");
    expect(next.nextCityId).toBe(1);
  });

  it("produces the same city ID for the same initial state regardless of invocation order", () => {
    const state = makeState();
    const command = { type: "FOUND_CITY" as const, unit_id: "settler-1", city_name: "Alpha" };

    const resultA = FoundCityAction.perform(state, command);
    const resultB = FoundCityAction.perform(state, command);
    expect(resultA.cities[0].city_id).toBe(resultB.cities[0].city_id);
    expect(resultA.nextCityId).toBe(resultB.nextCityId);
  });
});
