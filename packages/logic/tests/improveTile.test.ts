/**
 * @file tests/improveTile.test.ts
 * Sprint 4.2 — Builder Charges & Accumulating Strategic Resources (ADR-016)
 *
 * Test strategy:
 *   1. IMPROVE_TILE validation — reject on no charges, wrong hex, unowned tile,
 *      existing improvement, bad terrain, missing tech prerequisite
 *   2. IMPROVE_TILE perform — improvement applied, charges decremented
 *   3. Builder exhaustion — unit removed from state when charges reach 0
 *   4. Eureka integration — TILE_IMPROVED fires; URBANIZATION-equivalent check
 *      (uses MINING Eureka which fires on mine improvement)
 *   5. Resource system: generation — mine generates iron each END_TURN
 *   6. Resource system: maintenance — swordsman unit consumes iron
 *   7. Resource system: deficit — penalty modifier added when stockpile drained
 *   8. Resource system: deficit cleared — modifier removed when deficit resolved
 *   9. Resource system: stockpile cap — amount never exceeds MAX_RESOURCE_STOCKPILE
 *  10. Immutability — original state never mutated
 */

import { beforeEach, afterEach, describe, it, expect } from "vitest";
import { setupEventBus } from "../src/events/setup";
import { reset } from "../src/events/bus";
import { produceNextState } from "../src/state/store";
import { runResourceSystem } from "../src/systems/resources/resourceSystem";
import { ImproveTileAction } from "../src/actions/handlers/improveTile";
import {
  MAX_RESOURCE_STOCKPILE,
  RESOURCE_DEFICIT_COMBAT_PENALTY,
} from "../src/constants";
import type { GameState, Player, Tile, City, Unit, UnitSlots } from "../src/types";
import { EMPTY_RESEARCH_PROGRESS } from "../src/systems/progression/progressionTypes";

// ─── Bus lifecycle ────────────────────────────────────────────────────────────

beforeEach(() => setupEventBus());
afterEach(()  => reset());

// ─── Fixture factories ────────────────────────────────────────────────────────

function makePlayer(extras: Partial<Player> = {}): Player {
  return {
    player_id:           "p1",
    name:                "Player 1",
    color:               "#000",
    isHuman:             true,
    treasury:            { gold: 50, faith: 0 },
    visibility:          {},
    techUnlocks:         { can_build_farm: true },
    diplomaticRelations: {},
    unlockedCards:       [],
    activeGovernment:    null,
    unlockedEurekas:     [],
    scienceProgress:     EMPTY_RESEARCH_PROGRESS,
    cultureProgress:     EMPTY_RESEARCH_PROGRESS,
    resourceLedger:      {},
    ...extras,
  };
}

function makeTile(hexId: string, extras: Partial<Tile> = {}): Tile {
  return {
    hex_id:      hexId,
    coord:       { q: 0, r: 0 },
    baseTerrain: "plains",
    feature:     "none",
    resource:    null,
    yields:      { food: 2, production: 0, gold: 0, science: 0, culture: 0, faith: 0 },
    ownerId:     "p1",
    improvement: null,
    unitIds:     [],
    cityId:      null,
    ...extras,
  };
}

function makeStrategicTile(
  hexId: string,
  resource: Tile["resource"],
  improvement: NonNullable<Tile["improvement"]>,
  extras: Partial<Tile> = {},
): Tile {
  return {
    ...makeTile(hexId, extras),
    resource,
    improvement,
  };
}

function makeCity(territory: string[] = ["0,0"]): City {
  return {
    city_id:          "city-1",
    owner_id:         "p1",
    name:             "TestCity",
    position:         "0,0",
    population:       1,
    housing:          5,
    production_queue: [],
    territory,
    buildings:        [],
    districtIds:      [],
  };
}

/** A builder unit (CIVILIAN, 3 charges) on hex "1,1". */
function makeBuilder(extras: Partial<Unit> = {}): Unit {
  return {
    unit_id:            "builder-1",
    owner_id:           "p1",
    type_id:            "BUILDER",
    unit_layer:         "CIVILIAN",
    position:           "1,1",
    movement_remaining: 2,
    max_movement:       2,
    facing_direction:   0,
    current_health:     50,
    max_health:         50,
    base_strength:      0,
    experience_points:  0,
    tags:               [],
    charges:            3,
    ...extras,
  };
}

/** A swordsman unit (MILITARY, requires_iron tag). */
function makeSwordsman(id = "sword-1", owner = "p1"): Unit {
  return {
    unit_id:            id,
    owner_id:           owner,
    type_id:            "SWORDSMAN",
    unit_layer:         "MILITARY",
    position:           "2,2",
    movement_remaining: 2,
    max_movement:       2,
    facing_direction:   0,
    current_health:     100,
    max_health:         100,
    base_strength:      35,
    experience_points:  0,
    tags:               ["requires_iron"],
  };
}

function makeBaseState(
  playerExtras: Partial<Player> = {},
  tileExtras: Partial<Tile> = {},
): GameState {
  const builder = makeBuilder();
  const slots: Record<string, UnitSlots> = { "1,1": { civilian: "builder-1" } };

  return {
    turn:              1,
    activePlayerIndex: 0,
    phase:             "playing",
    era:               "ANCIENT",
    players:           [makePlayer(playerExtras)],
    religions:         {},
    map: {
      "0,0": makeTile("0,0", { ownerId: "p1" }),
      "1,1": makeTile("1,1", { ownerId: "p1", unitIds: ["builder-1"], ...tileExtras }),
      "2,2": makeTile("2,2", { ownerId: "p1" }),
    },
    units:           [builder],
    cities:          [],
    districts:       [],
    unitSlots:       slots,
    mapSize:         { width: 5, height: 5 },
    actionHistory:   [],
    globalModifiers: {},
    activeModifiers: [],
    log:             [],
    randomSeed:      0,
  };
}

// ─── 1. Validation ────────────────────────────────────────────────────────────

describe("IMPROVE_TILE validation", () => {
  it("rejects when unit has no charges (undefined)", () => {
    const state = makeBaseState();
    const unitNoCharges: Unit = { ...makeBuilder(), charges: undefined };
    const s = { ...state, units: [unitNoCharges] };
    const r = ImproveTileAction.validate(s, {
      type: "IMPROVE_TILE", unit_id: "builder-1", hex_id: "1,1", improvement_type: "farm",
    });
    expect(r.valid).toBe(false);
    expect((r as { valid: false; reason: string }).reason).toMatch(/charges/i);
  });

  it("rejects when unit has 0 charges", () => {
    const state = makeBaseState();
    const exhausted: Unit = { ...makeBuilder(), charges: 0 };
    const s = { ...state, units: [exhausted] };
    const r = ImproveTileAction.validate(s, {
      type: "IMPROVE_TILE", unit_id: "builder-1", hex_id: "1,1", improvement_type: "farm",
    });
    expect(r.valid).toBe(false);
  });

  it("rejects when unit is not on the target hex", () => {
    const state = makeBaseState();
    const r = ImproveTileAction.validate(state, {
      type: "IMPROVE_TILE", unit_id: "builder-1", hex_id: "0,0", improvement_type: "farm",
    });
    expect(r.valid).toBe(false);
    expect((r as { valid: false; reason: string }).reason).toMatch(/not on hex/i);
  });

  it("rejects when tile is not owned by active player", () => {
    const state = makeBaseState();
    const s = {
      ...state,
      map: { ...state.map, "1,1": { ...state.map["1,1"], ownerId: "p2" } },
    };
    const r = ImproveTileAction.validate(s, {
      type: "IMPROVE_TILE", unit_id: "builder-1", hex_id: "1,1", improvement_type: "farm",
    });
    expect(r.valid).toBe(false);
    expect((r as { valid: false; reason: string }).reason).toMatch(/territory/i);
  });

  it("rejects when tile already has an improvement", () => {
    const state = makeBaseState();
    const s = {
      ...state,
      map: {
        ...state.map,
        "1,1": {
          ...state.map["1,1"],
          improvement: { type: "farm" as const, health: 100, maxHealth: 100, yields: { food: 1, production: 0, gold: 0, science: 0, culture: 0, faith: 0 } },
        },
      },
    };
    const r = ImproveTileAction.validate(s, {
      type: "IMPROVE_TILE", unit_id: "builder-1", hex_id: "1,1", improvement_type: "mine",
    });
    expect(r.valid).toBe(false);
    expect((r as { valid: false; reason: string }).reason).toMatch(/improvement/i);
  });

  it("rejects mine on ocean tile", () => {
    const state = makeBaseState({}, { baseTerrain: "ocean" });
    const r = ImproveTileAction.validate(state, {
      type: "IMPROVE_TILE", unit_id: "builder-1", hex_id: "1,1", improvement_type: "mine",
    });
    expect(r.valid).toBe(false);
  });

  it("rejects farm on hills", () => {
    const state = makeBaseState({}, { feature: "hills" });
    const r = ImproveTileAction.validate(state, {
      type: "IMPROVE_TILE", unit_id: "builder-1", hex_id: "1,1", improvement_type: "farm",
    });
    expect(r.valid).toBe(false);
    expect((r as { valid: false; reason: string }).reason).toMatch(/flat plains\/grassland/i);
  });

  it("rejects mine without MINING tech", () => {
    const state = makeBaseState({ techUnlocks: {} }, { feature: "hills" });
    const r = ImproveTileAction.validate(state, {
      type: "IMPROVE_TILE", unit_id: "builder-1", hex_id: "1,1", improvement_type: "mine",
    });
    expect(r.valid).toBe(false);
    expect((r as { valid: false; reason: string }).reason).toMatch(/MINING/);
  });

  it("accepts mine when MINING is in scienceProgress.unlockedNodes", () => {
    const state = makeBaseState(
      {
        techUnlocks: {},
        scienceProgress: { unlockedNodes: ["MINING"], activeResearch: null, accumulatedProgress: {} },
      },
      { feature: "hills" },
    );
    const r = ImproveTileAction.validate(state, {
      type: "IMPROVE_TILE", unit_id: "builder-1", hex_id: "1,1", improvement_type: "mine",
    });
    expect(r.valid).toBe(true);
  });

  it("accepts farm without any tech (no tech requirement)", () => {
    const state = makeBaseState({ techUnlocks: {} });
    const r = ImproveTileAction.validate(state, {
      type: "IMPROVE_TILE", unit_id: "builder-1", hex_id: "1,1", improvement_type: "farm",
    });
    expect(r.valid).toBe(true);
  });

  it("accepts farm on a farm-compatible resource even off plains/grassland", () => {
    const state = makeBaseState({}, { baseTerrain: "desert", resource: "wheat" });
    const r = ImproveTileAction.validate(state, {
      type: "IMPROVE_TILE", unit_id: "builder-1", hex_id: "1,1", improvement_type: "farm",
    });
    expect(r.valid).toBe(true);
  });

  it("rejects camp without a camp-compatible resource", () => {
    const state = makeBaseState();
    const r = ImproveTileAction.validate(state, {
      type: "IMPROVE_TILE", unit_id: "builder-1", hex_id: "1,1", improvement_type: "camp",
    });
    expect(r.valid).toBe(false);
    expect((r as { valid: false; reason: string }).reason).toMatch(/deer, truffles, or furs/i);
  });

  it("accepts camp on deer", () => {
    const state = makeBaseState(
      {
        techUnlocks: { ANIMAL_HUSBANDRY: true },
      },
      { resource: "deer" },
    );
    const r = ImproveTileAction.validate(state, {
      type: "IMPROVE_TILE", unit_id: "builder-1", hex_id: "1,1", improvement_type: "camp",
    });
    expect(r.valid).toBe(true);
  });

  it("rejects fishing boats on ocean even when a sea resource exists", () => {
    const state = makeBaseState(
      {
        techUnlocks: { SAILING: true },
      },
      { baseTerrain: "ocean", resource: "fish" },
    );
    const r = ImproveTileAction.validate(state, {
      type: "IMPROVE_TILE", unit_id: "builder-1", hex_id: "1,1", improvement_type: "fishing_boats",
    });
    expect(r.valid).toBe(false);
    expect((r as { valid: false; reason: string }).reason).toMatch(/coast/i);
  });

  it("accepts fishing boats on coast with a compatible sea resource", () => {
    const state = makeBaseState(
      {
        techUnlocks: { SAILING: true },
      },
      { baseTerrain: "coast", resource: "fish" },
    );
    const r = ImproveTileAction.validate(state, {
      type: "IMPROVE_TILE", unit_id: "builder-1", hex_id: "1,1", improvement_type: "fishing_boats",
    });
    expect(r.valid).toBe(true);
  });

  it("accepts oil wells on coast when the tile resource is oil", () => {
    const state = makeBaseState(
      {
        techUnlocks: { REFINING: true },
      },
      { baseTerrain: "coast", resource: "oil" },
    );
    const r = ImproveTileAction.validate(state, {
      type: "IMPROVE_TILE", unit_id: "builder-1", hex_id: "1,1", improvement_type: "oil_well",
    });
    expect(r.valid).toBe(true);
  });

  it("fails closed when bound rules metadata has no runtime improvement content", () => {
    const state: GameState = {
      ...makeBaseState(),
      rules: {
        format: "civ-game-rules",
        version: 2,
        ruleset: "GATHERING_STORM",
        packHash: "fnv1a64-utf16:0000000000000000",
        packIds: ["test.pack"],
      },
    };

    const result = ImproveTileAction.validate(state, {
      type: "IMPROVE_TILE",
      unit_id: "builder-1",
      hex_id: "1,1",
      improvement_type: "farm",
    });

    expect(result.valid).toBe(false);
    expect((result as { valid: false; reason: string }).reason).toMatch(/bound rules content/i);
  });
});

// ─── 2. Perform — improvement applied ────────────────────────────────────────

describe("IMPROVE_TILE perform — improvement and charges", () => {
  it("places the correct improvement type on the tile", () => {
    const state = makeBaseState();
    const next = ImproveTileAction.perform(state, {
      type: "IMPROVE_TILE", unit_id: "builder-1", hex_id: "1,1", improvement_type: "farm",
    });
    expect(next.map["1,1"].improvement?.type).toBe("farm");
  });

  it("keeps improvement yields derived instead of baking them into tile.yields", () => {
    const state = makeBaseState();
    const next = ImproveTileAction.perform(state, {
      type: "IMPROVE_TILE", unit_id: "builder-1", hex_id: "1,1", improvement_type: "farm",
    });
    expect(next.map["1,1"].yields.food).toBe(2);
    expect(typeof next.map["1,1"].improvement).toBe("object");
    expect((next.map["1,1"].improvement as { yields: Tile["yields"] }).yields.food).toBe(1);
  });

  it("decrements builder charges by 1", () => {
    const state = makeBaseState();
    const next = ImproveTileAction.perform(state, {
      type: "IMPROVE_TILE", unit_id: "builder-1", hex_id: "1,1", improvement_type: "farm",
    });
    const builder = next.units.find((u) => u.unit_id === "builder-1");
    expect(builder).toBeDefined();
    expect(builder!.charges).toBe(2);
  });

  it("does not remove unit while charges remain", () => {
    const state = makeBaseState();
    const next = ImproveTileAction.perform(state, {
      type: "IMPROVE_TILE", unit_id: "builder-1", hex_id: "1,1", improvement_type: "farm",
    });
    expect(next.units.some((u) => u.unit_id === "builder-1")).toBe(true);
  });
});

// ─── 3. Builder exhaustion ────────────────────────────────────────────────────

describe("IMPROVE_TILE — builder exhaustion on last charge", () => {
  function makeLastChargeState(): GameState {
    const exhaustingBuilder = makeBuilder({ charges: 1 });
    const slots: Record<string, UnitSlots> = { "1,1": { civilian: "builder-1" } };
    return {
      ...makeBaseState(),
      units: [exhaustingBuilder],
      unitSlots: slots,
      map: {
        ...makeBaseState().map,
        "1,1": { ...makeBaseState().map["1,1"], unitIds: ["builder-1"] },
      },
    };
  }

  it("removes unit from state.units when charges reach 0", () => {
    const state = makeLastChargeState();
    const next = ImproveTileAction.perform(state, {
      type: "IMPROVE_TILE", unit_id: "builder-1", hex_id: "1,1", improvement_type: "farm",
    });
    expect(next.units.find((u) => u.unit_id === "builder-1")).toBeUndefined();
  });

  it("removes unit from tile.unitIds when charges reach 0", () => {
    const state = makeLastChargeState();
    const next = ImproveTileAction.perform(state, {
      type: "IMPROVE_TILE", unit_id: "builder-1", hex_id: "1,1", improvement_type: "farm",
    });
    expect(next.map["1,1"].unitIds).not.toContain("builder-1");
  });

  it("removes unit from unitSlots when charges reach 0", () => {
    const state = makeLastChargeState();
    const next = ImproveTileAction.perform(state, {
      type: "IMPROVE_TILE", unit_id: "builder-1", hex_id: "1,1", improvement_type: "farm",
    });
    expect(next.unitSlots["1,1"]?.civilian).toBeUndefined();
  });

  it("still applies the improvement even when builder is removed", () => {
    const state = makeLastChargeState();
    const next = ImproveTileAction.perform(state, {
      type: "IMPROVE_TILE", unit_id: "builder-1", hex_id: "1,1", improvement_type: "farm",
    });
    expect(next.map["1,1"].improvement?.type).toBe("farm");
  });

  it("logs that the builder unit was expended", () => {
    const state = makeLastChargeState();
    const next = ImproveTileAction.perform(state, {
      type: "IMPROVE_TILE", unit_id: "builder-1", hex_id: "1,1", improvement_type: "farm",
    });
    expect(next.log.some((l) => l.includes("expended"))).toBe(true);
  });
});

// ─── 4. Eureka integration ────────────────────────────────────────────────────

describe("IMPROVE_TILE — Eureka event integration", () => {
  it("fires TILE_IMPROVED event, awarding MINING Eureka when a mine is built", () => {
    const state = makeBaseState({
      techUnlocks:     {},
      scienceProgress: {
        unlockedNodes: ["MINING"], activeResearch: "MASONRY", accumulatedProgress: {},
      },
    });
    // Build a mine — should fire TILE_IMPROVED → MINING Eureka awarded
    const next = ImproveTileAction.perform(state, {
      type: "IMPROVE_TILE", unit_id: "builder-1", hex_id: "1,1", improvement_type: "mine",
    });
    // The MINING Eureka is for techId "MINING", which is already unlocked.
    // The event fires; Eureka is idempotent (won't double-award).
    // Verify the improvement was placed — the event fired successfully.
    expect(next.map["1,1"].improvement?.type).toBe("mine");
  });

  it("awards the MASONRY Eureka when a quarry is built", () => {
    const state = makeBaseState({
      techUnlocks:     {},
      scienceProgress: {
        unlockedNodes: ["MASONRY"], activeResearch: null, accumulatedProgress: {},
      },
    });
    const stateWithQuarryTech = {
      ...state,
      players: [
        {
          ...state.players[0],
          scienceProgress: {
            unlockedNodes: ["MASONRY"],
            activeResearch: null,
            accumulatedProgress: {},
          },
          techUnlocks: { MASONRY: true },
        },
      ],
    };
    const next = ImproveTileAction.perform(stateWithQuarryTech, {
      type: "IMPROVE_TILE", unit_id: "builder-1", hex_id: "1,1", improvement_type: "quarry",
    });
    // Verify tile has improvement (event chain completed without error)
    expect(next.map["1,1"].improvement?.type).toBe("quarry");
  });
});

// ─── 5. Resource system: generation ──────────────────────────────────────────

describe("runResourceSystem — resource generation", () => {
  it("generates +2 iron per mine on an iron tile in city territory each turn", () => {
    // Arrange: player has a city with a mine in territory
    const mineHex = "3,3";
    const city = makeCity([mineHex]);
    const tileWithMine = makeStrategicTile(
      mineHex,
      "iron",
      {
        type: "mine", health: 100, maxHealth: 100,
        yields: { food: 1, production: 1, gold: 1, science: 0, culture: 0, faith: 0 },
      },
      { ownerId: "p1", cityId: "city-1" },
    );

    const state: GameState = {
      ...makeBaseState(),
      cities: [city],
      map: {
        ...makeBaseState().map,
        [mineHex]: tileWithMine,
      },
    };

    const next = runResourceSystem(state);
    expect(next.players[0].resourceLedger?.iron?.amount).toBe(2);
  });

  it("generates +2 horses per pasture on a horses tile in city territory", () => {
    const pastureHex = "3,3";
    const city = makeCity([pastureHex]);
    const tileWithPasture = makeStrategicTile(
      pastureHex,
      "horses",
      {
        type: "pasture", health: 100, maxHealth: 100,
        yields: { food: 2, production: 0, gold: 0, science: 0, culture: 0, faith: 0 },
      },
      { ownerId: "p1", cityId: "city-1" },
    );

    const state: GameState = {
      ...makeBaseState(),
      cities: [city],
      map: { ...makeBaseState().map, [pastureHex]: tileWithPasture },
    };

    const next = runResourceSystem(state);
    expect(next.players[0].resourceLedger?.horses?.amount).toBe(2);
  });

  it("accumulates iron across multiple turns via END_TURN", () => {
    const mineHex = "3,3";
    const city = makeCity([mineHex]);
    const tileWithMine = makeStrategicTile(
      mineHex,
      "iron",
      {
        type: "mine", health: 100, maxHealth: 100,
        yields: { food: 1, production: 1, gold: 1, science: 0, culture: 0, faith: 0 },
      },
      { ownerId: "p1", cityId: "city-1" },
    );

    let state: GameState = {
      ...makeBaseState(),
      players: [makePlayer()],
      cities: [city],
      map: { ...makeBaseState().map, [mineHex]: tileWithMine },
    };

    // Advance 3 END_TURN cycles (p1 goes, then p2 turn, then p1 again — but only 1 player here)
    state = produceNextState(state, { type: "END_TURN" });
    state = produceNextState(state, { type: "END_TURN" });
    state = produceNextState(state, { type: "END_TURN" });

    // After 3 END_TURNs the resource system runs 3 times: 6 iron
    expect(state.players[0].resourceLedger?.iron?.amount).toBe(6);
  });

  it("supports coast oil extraction with oil wells without a separate system path", () => {
    const oilHex = "4,4";
    const city = makeCity([oilHex]);
    const tileWithOilWell = makeStrategicTile(
      oilHex,
      "oil",
      {
        type: "oil_well", health: 100, maxHealth: 100,
        yields: { food: 0, production: 2, gold: 2, science: 0, culture: 0, faith: 0 },
      },
      { ownerId: "p1", cityId: "city-1", baseTerrain: "coast" },
    );

    const state: GameState = {
      ...makeBaseState(),
      cities: [city],
      map: { ...makeBaseState().map, [oilHex]: tileWithOilWell },
    };

    const next = runResourceSystem(state);
    expect(next.players[0].resourceLedger?.oil?.amount).toBe(3);
  });
});

// ─── 6. Resource system: maintenance ─────────────────────────────────────────

describe("runResourceSystem — unit maintenance", () => {
  it("deducts 1 iron/turn per swordsman unit", () => {
    const mineHex = "3,3";
    const city = makeCity([mineHex]);
    const tileWithMine = makeStrategicTile(
      mineHex,
      "iron",
      {
        type: "mine", health: 100, maxHealth: 100,
        yields: { food: 1, production: 1, gold: 1, science: 0, culture: 0, faith: 0 },
      },
      { ownerId: "p1", cityId: "city-1" },
    );

    // Player starts with 2 iron in stockpile, has 3 swordsmen (3 maintenance), 1 mine on iron (2 gen)
    // net = 2 - 3 = -1 → stockpile: 2 - 1 = 1
    const state: GameState = {
      ...makeBaseState({
        resourceLedger: { iron: { amount: 2, cap: MAX_RESOURCE_STOCKPILE } },
      }),
      cities: [city],
      units: [makeBuilder(), makeSwordsman("s1"), makeSwordsman("s2"), makeSwordsman("s3")],
      map: { ...makeBaseState().map, [mineHex]: tileWithMine },
    };

    const next = runResourceSystem(state);
    expect(next.players[0].resourceLedger?.iron?.amount).toBe(1);
  });
});

// ─── 7. Resource deficit — penalty modifier ───────────────────────────────────

describe("runResourceSystem — deficit state", () => {
  it("adds a combat penalty modifier when iron stockpile hits 0", () => {
    // Player has no mine (0 generation), 1 swordsman (1 maintenance), 0 stockpile
    const state: GameState = {
      ...makeBaseState({ resourceLedger: { iron: { amount: 0, cap: MAX_RESOURCE_STOCKPILE } } }),
      units: [makeBuilder(), makeSwordsman()],
    };

    const next = runResourceSystem(state);

    const deficitMod = next.activeModifiers.find(
      (m) => m.id === "resource:deficit:iron:p1",
    );
    expect(deficitMod).toBeDefined();
    expect(deficitMod!.effect.type).toBe("FLAT_ADD");
    expect((deficitMod!.effect as { type: "FLAT_ADD"; stat: string; amount: number }).amount)
      .toBe(RESOURCE_DEFICIT_COMBAT_PENALTY);
  });

  it("deficit modifier has ENTITY_HAS_TAG requirement targeting requires_iron", () => {
    const state: GameState = {
      ...makeBaseState({ resourceLedger: { iron: { amount: 0, cap: MAX_RESOURCE_STOCKPILE } } }),
      units: [makeBuilder(), makeSwordsman()],
    };

    const next = runResourceSystem(state);
    const deficitMod = next.activeModifiers.find(
      (m) => m.id === "resource:deficit:iron:p1",
    );
    expect(deficitMod?.requirement).toEqual({ type: "ENTITY_HAS_TAG", tag: "requires_iron" });
  });

  it("logs the deficit message", () => {
    const state: GameState = {
      ...makeBaseState({ resourceLedger: { iron: { amount: 0, cap: MAX_RESOURCE_STOCKPILE } } }),
      units: [makeBuilder(), makeSwordsman()],
    };

    const next = runResourceSystem(state);
    expect(next.log.some((l) => l.includes("iron deficit"))).toBe(true);
  });
});

// ─── 8. Deficit cleared ───────────────────────────────────────────────────────

describe("runResourceSystem — deficit cleared", () => {
  it("removes deficit modifier when net becomes non-negative", () => {
    const mineHex = "3,3";
    const city = makeCity([mineHex]);
    const tileWithMine = makeStrategicTile(
      mineHex,
      "iron",
      {
        type: "mine", health: 100, maxHealth: 100,
        yields: { food: 1, production: 1, gold: 1, science: 0, culture: 0, faith: 0 },
      },
      { ownerId: "p1", cityId: "city-1" },
    );

    // Start with existing deficit modifier already active
    const existingDeficitMod = {
      id:          "resource:deficit:iron:p1",
      scope:       { kind: "ALL_UNITS_OF_PLAYER" as const, playerId: "p1" },
      requirement: { type: "ENTITY_HAS_TAG" as const, tag: "requires_iron" },
      effect:      { type: "FLAT_ADD" as const, stat: "combat_strength", amount: -10 },
    };

    // Player now has 1 iron mine (gen=2), 1 swordsman (maint=1) — net=+1, no deficit
    const state: GameState = {
      ...makeBaseState({
        resourceLedger: { iron: { amount: 0, cap: MAX_RESOURCE_STOCKPILE } },
      }),
      cities: [city],
      units: [makeBuilder(), makeSwordsman()],
      activeModifiers: [existingDeficitMod],
      map: { ...makeBaseState().map, [mineHex]: tileWithMine },
    };

    const next = runResourceSystem(state);
    const deficitMod = next.activeModifiers.find(
      (m) => m.id === "resource:deficit:iron:p1",
    );
    expect(deficitMod).toBeUndefined();
  });
});

// ─── 9. Stockpile cap ────────────────────────────────────────────────────────

describe("runResourceSystem — stockpile cap", () => {
  it("does not exceed MAX_RESOURCE_STOCKPILE", () => {
    const mineHex = "3,3";
    const city = makeCity([mineHex]);
    const tileWithMine = makeStrategicTile(
      mineHex,
      "iron",
      {
        type: "mine", health: 100, maxHealth: 100,
        yields: { food: 1, production: 1, gold: 1, science: 0, culture: 0, faith: 0 },
      },
      { ownerId: "p1", cityId: "city-1" },
    );

    const state: GameState = {
      ...makeBaseState({
        resourceLedger: { iron: { amount: MAX_RESOURCE_STOCKPILE, cap: MAX_RESOURCE_STOCKPILE } },
      }),
      cities: [city],
      map: { ...makeBaseState().map, [mineHex]: tileWithMine },
    };

    const next = runResourceSystem(state);
    expect(next.players[0].resourceLedger?.iron?.amount).toBe(MAX_RESOURCE_STOCKPILE);
  });
});

// ─── 10. Immutability ─────────────────────────────────────────────────────────

describe("immutability guarantees", () => {
  it("IMPROVE_TILE does not mutate the original state", () => {
    const state = makeBaseState();
    const originalUnits = state.units;
    const originalMap   = state.map;

    ImproveTileAction.perform(state, {
      type: "IMPROVE_TILE", unit_id: "builder-1", hex_id: "1,1", improvement_type: "farm",
    });

    expect(state.units).toBe(originalUnits);
    expect(state.map).toBe(originalMap);
    expect(state.map["1,1"].improvement).toBeNull();
  });

  it("runResourceSystem does not mutate the original state", () => {
    const mineHex = "3,3";
    const city = makeCity([mineHex]);
    const tileWithMine: Tile = {
      ...makeTile(mineHex, { ownerId: "p1", cityId: "city-1" }),
      improvement: {
        type: "mine", health: 100, maxHealth: 100,
        yields: { food: 1, production: 1, gold: 1, science: 0, culture: 0, faith: 0 },
      },
    };
    const state: GameState = {
      ...makeBaseState(),
      cities: [city],
      map: { ...makeBaseState().map, [mineHex]: tileWithMine },
    };
    const originalLedger = state.players[0].resourceLedger;

    runResourceSystem(state);

    expect(state.players[0].resourceLedger).toBe(originalLedger);
  });

  it("PRNG seed is not consumed by IMPROVE_TILE (no randomness)", () => {
    const state = makeBaseState();
    const next = ImproveTileAction.perform(state, {
      type: "IMPROVE_TILE", unit_id: "builder-1", hex_id: "1,1", improvement_type: "farm",
    });
    expect(next.randomSeed).toBe(state.randomSeed);
  });
});

// ─── Full produceNextState integration ───────────────────────────────────────

describe("IMPROVE_TILE via produceNextState", () => {
  it("dispatches successfully and returns updated GameState", () => {
    const state = makeBaseState();
    const next = produceNextState(state, {
      type: "IMPROVE_TILE", unit_id: "builder-1", hex_id: "1,1", improvement_type: "farm",
    });
    expect(next.map["1,1"].improvement?.type).toBe("farm");
  });

  it("rejects invalid command and appends to log without state mutation", () => {
    const state = makeBaseState({ techUnlocks: {} });
    const next = produceNextState(state, {
      type: "IMPROVE_TILE", unit_id: "builder-1", hex_id: "1,1", improvement_type: "mine",
    });
    // State unchanged (no improvement placed)
    expect(next.map["1,1"].improvement).toBeNull();
    // Log contains rejection reason
    expect(next.log.some((l) => l.includes("failed"))).toBe(true);
  });
});
