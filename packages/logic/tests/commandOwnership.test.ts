import { describe, expect, it } from "vitest";
import { AddTagAction } from "../src/actions/handlers/addTag";
import { PlaceDistrictAction } from "../src/actions/handlers/placeDistrict";
import { SwapPoliciesAction } from "../src/actions/handlers/swapPolicies";
import { produceNextState } from "../src/state/store";
import type { City, GameState, Player, Tile, Unit } from "../src/types";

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
    unlockedCards: ["DISCIPLINE"],
    activeGovernment: { frameId: "CHIEFDOM", slottedCards: [] },
    unlockedEurekas: [],
  };
}

function makeTile(hexId: string, ownerId: string, cityId: string | null): Tile {
  const [q, r] = hexId.split(",").map(Number);
  return {
    hex_id: hexId,
    coord: { q, r },
    baseTerrain: "plains",
    feature: "none",
    yields: { food: 0, production: 0, gold: 0, science: 0, culture: 0, faith: 0 },
    ownerId,
    improvement: null,
    unitIds: [],
    cityId,
  };
}

function makeState(): GameState {
  const foreignUnit: Unit = {
    unit_id: "p2-warrior",
    owner_id: "p2",
    type_id: "WARRIOR",
    unit_layer: "MILITARY",
    position: "0,0",
    movement_remaining: 2,
    max_movement: 2,
    facing_direction: 0,
    current_health: 100,
    max_health: 100,
    base_strength: 20,
    experience_points: 0,
    tags: [],
  };
  const foreignCity: City = {
    city_id: "p2-city",
    owner_id: "p2",
    name: "Foreign City",
    position: "0,0",
    population: 1,
    housing: 5,
    production_queue: [],
    territory: ["0,0", "1,0"],
    buildings: [],
    districtIds: ["p2-city:CITY_CENTER:0,0"],
  };

  return {
    turn: 1,
    activePlayerIndex: 0,
    phase: "playing",
    era: "ANCIENT",
    players: [makePlayer("p1"), makePlayer("p2")],
    religions: {},
    map: {
      "0,0": { ...makeTile("0,0", "p2", foreignCity.city_id), unitIds: [foreignUnit.unit_id] },
      "1,0": makeTile("1,0", "p2", null),
    },
    units: [foreignUnit],
    cities: [foreignCity],
    districts: [{
      district_id: "p2-city:CITY_CENTER:0,0",
      city_id: foreignCity.city_id,
      type: "CITY_CENTER",
      hex_id: "0,0",
    }],
    unitSlots: { "0,0": { military: foreignUnit.unit_id } },
    mapSize: { width: 2, height: 1 },
    actionHistory: [],
    globalModifiers: {},
    activeModifiers: [],
    log: [],
    randomSeed: 19,
    nextCityId: 1,
  };
}

describe("active-turn command ownership", () => {
  it("rejects adding tags to another player's unit", () => {
    const state = makeState();
    const command = { type: "ADD_TAG" as const, unit_id: "p2-warrior", tag: "veteran" };

    const validation = AddTagAction.validate(state, command);
    expect(validation.valid).toBe(false);
    const next = produceNextState(state, command);
    expect(next.units[0].tags).toEqual([]);
    expect(next.log.at(-1)).toMatch(/does not belong to active player/i);
  });

  it("rejects changing another player's policies", () => {
    const state = makeState();
    const command = {
      type: "SWAP_POLICIES" as const,
      playerId: "p2",
      slottedCards: [{ slot: "MILITARY" as const, cardId: "DISCIPLINE" }],
    };

    const validation = SwapPoliciesAction.validate(state, command);
    expect(validation.valid).toBe(false);
    const next = produceNextState(state, command);
    expect(next.players[1].activeGovernment?.slottedCards).toEqual([]);
    expect(next.activeModifiers).toEqual([]);
  });

  it("rejects district placement attributed to another player", () => {
    const state = makeState();
    const command = {
      type: "PLACE_DISTRICT" as const,
      playerId: "p2",
      cityId: "p2-city",
      districtType: "CAMPUS" as const,
      targetHex: { q: 1, r: 0 },
    };

    const validation = PlaceDistrictAction.validate(state, command);
    expect(validation.valid).toBe(false);
    const next = produceNextState(state, command);
    expect(next.districts).toHaveLength(1);
    expect(next.cities[0].districtIds).toEqual(["p2-city:CITY_CENTER:0,0"]);
  });
});
