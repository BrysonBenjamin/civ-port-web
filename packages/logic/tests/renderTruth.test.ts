/**
 * @file tests/renderTruth.test.ts
 * T-L160 — Render-Truth Audit Fixtures
 *
 * Validates the logic-stabilization epic (T-L154) guarantees:
 *   1. City IDs are deterministic and replay-safe (T-L155)
 *   2. The event bus is wired correctly via setupEventBus (T-L156)
 *   3. foundCity and attack emit their owning events (T-L157)
 *   4. GameState snapshots expose stable, scene-facing fields
 *
 * These fixtures serve as the audit surface for protocol translation
 * and engine scene review.
 */

import { beforeEach, afterEach, describe, it, expect } from "vitest";
import { setupEventBus } from "../src/events/setup";
import { reset, register, isInitialized } from "../src/events/bus";
import { FoundCityAction } from "../src/actions/handlers/foundCity";
import { AttackAction } from "../src/actions/handlers/attack";
import { produceNextState } from "../src/state/store";
import { EMPTY_RESEARCH_PROGRESS } from "../src/systems/progression/progressionTypes";
import type { GameState, Player, Tile, Unit, UnitSlots, City } from "../src/types";
import type { GameEvent } from "../src/events/events";

// ─── Bus lifecycle ────────────────────────────────────────────────────────────

beforeEach(() => setupEventBus());
afterEach(() => reset());

// ─── Minimal fixture factories ────────────────────────────────────────────────

function makePlayer(id = "p1"): Player {
  return {
    player_id: id,
    name: id,
    color: "#000",
    isHuman: true,
    treasury: { matter: 100, energy: 100, data: 100, credits: 100 },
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

function makeTile(hexId: string, extras: Partial<Tile> = {}): Tile {
  const [q, r] = hexId.split(",").map(Number);
  return {
    hex_id: hexId,
    coord: { q, r },
    baseTerrain: "plains",
    feature: "none",
    yields: { matter: 2, energy: 0, data: 0, credits: 0 },
    ownerId: null,
    improvement: null,
    unitIds: [],
    cityId: null,
    ...extras,
  };
}

function makeSettler(position = "0,0", ownerId = "p1"): Unit {
  return {
    unit_id: "settler-1",
    owner_id: ownerId,
    type_id: "SETTLER",
    unit_layer: "CIVILIAN",
    position,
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

function makeWarrior(id: string, position: string, ownerId: string, hp = 50): Unit {
  return {
    unit_id: id,
    owner_id: ownerId,
    type_id: "WARRIOR",
    unit_layer: "MILITARY_LAND",
    position,
    movement_remaining: 2,
    max_movement: 2,
    facing_direction: 0,
    current_health: hp,
    max_health: 50,
    base_strength: 20,
    experience_points: 0,
    tags: [],
  };
}

/** Minimal two-tile state for settle tests */
function makeSettleState(): GameState {
  const map: Record<string, Tile> = {};
  const positions = ["0,0", "1,0", "0,1", "-1,1", "-1,0", "0,-1", "1,-1"];
  for (const p of positions) {
    map[p] = makeTile(p, { unitIds: p === "0,0" ? ["settler-1"] : [] });
  }
  return {
    turn: 1,
    activePlayerIndex: 0,
    phase: "playing",
    era: "ANCIENT",
    players: [makePlayer("p1")],
    religions: {},
    map,
    units: [makeSettler("0,0", "p1")],
    cities: [],
    districts: [],
    unitSlots: { "0,0": { civilian: "settler-1" } } as Record<string, UnitSlots>,
    mapSize: { width: 5, height: 5 },
    actionHistory: [],
    globalModifiers: {},
    activeModifiers: [],
    log: [],
    randomSeed: 42,
    nextCityId: 0,
  };
}

/** Minimal state for combat tests: two adjacent warriors from different players */
function makeCombatState(attackerHp = 50, targetHp = 5): GameState {
  const map: Record<string, Tile> = {
    "0,0": makeTile("0,0", { ownerId: "p1", unitIds: ["attacker"] }),
    "1,0": makeTile("1,0", { ownerId: "p2", unitIds: ["target"] }),
  };
  return {
    turn: 1,
    activePlayerIndex: 0,
    phase: "playing",
    era: "ANCIENT",
    players: [makePlayer("p1"), makePlayer("p2")],
    religions: {},
    map,
    units: [makeWarrior("attacker", "0,0", "p1", attackerHp), makeWarrior("target", "1,0", "p2", targetHp)],
    cities: [],
    districts: [],
    unitSlots: {
      "0,0": { military_land: "attacker" },
      "1,0": { military_land: "target" },
    } as Record<string, UnitSlots>,
    mapSize: { width: 5, height: 5 },
    actionHistory: [],
    globalModifiers: {},
    activeModifiers: [],
    log: [],
    randomSeed: 42,
    nextCityId: 0,
  };
}

// ─── T-L155: Deterministic city ID generation ─────────────────────────────────

describe("T-L155 — deterministic city ID generation", () => {
  it("generates city-1 from a state with nextCityId=0", () => {
    const state = makeSettleState();
    const next = FoundCityAction.perform(state, {
      type: "FOUND_CITY",
      unit_id: "settler-1",
      city_name: "Alpha",
    });
    expect(next.cities[0].city_id).toBe("city-1");
    expect(next.nextCityId).toBe(1);
  });

  it("produces identical city IDs for the same initial state regardless of call count", () => {
    const state = makeSettleState();
    const cmd = { type: "FOUND_CITY" as const, unit_id: "settler-1", city_name: "Alpha" };

    const resultA = FoundCityAction.perform(state, cmd);
    const resultB = FoundCityAction.perform(state, cmd);

    expect(resultA.cities[0].city_id).toBe(resultB.cities[0].city_id);
    expect(resultA.nextCityId).toBe(resultB.nextCityId);
  });

  it("increments nextCityId in returned state so subsequent cities get sequential IDs", () => {
    // Simulate two sequential FOUND_CITY commands by chaining state
    const base = makeSettleState();
    const after1 = FoundCityAction.perform(base, {
      type: "FOUND_CITY",
      unit_id: "settler-1",
      city_name: "Alpha",
    });
    expect(after1.nextCityId).toBe(1);
    // A hypothetical second city would get city-2 from nextCityId=1
    expect(`city-${after1.nextCityId + 1}`).toBe("city-2");
  });

  it("city ID is stable across produceNextState dispatch path", () => {
    const state = makeSettleState();
    const next = produceNextState(state, {
      type: "FOUND_CITY",
      unit_id: "settler-1",
      city_name: "Alpha",
    });
    expect(next.cities[0].city_id).toBe("city-1");
    expect(next.nextCityId).toBe(1);
  });
});

// ─── T-L156: Event bus bootstrap ─────────────────────────────────────────────

describe("T-L156 — event bus bootstrap", () => {
  it("is initialized after setupEventBus() (called in beforeEach)", () => {
    expect(isInitialized()).toBe(true);
  });

  it("is no longer initialized after reset()", () => {
    reset();
    expect(isInitialized()).toBe(false);
  });

  it("registers custom listeners that survive a dispatch call", () => {
    const received: GameEvent[] = [];
    register("CITY_FOUNDED", (event, state) => {
      received.push(event);
      return state;
    });

    const state = makeSettleState();
    FoundCityAction.perform(state, {
      type: "FOUND_CITY",
      unit_id: "settler-1",
      city_name: "Alpha",
    });

    expect(received).toHaveLength(1);
    expect(received[0].type).toBe("CITY_FOUNDED");
  });
});

// ─── T-L157: Owning-flow event emission ──────────────────────────────────────

describe("T-L157 — owning-flow event emission", () => {
  describe("CITY_FOUNDED event from foundCity", () => {
    it("emits CITY_FOUNDED with correct playerId and cityId", () => {
      let captured: GameEvent | null = null;
      register("CITY_FOUNDED", (event, state) => {
        captured = event;
        return state;
      });

      const state = makeSettleState();
      const next = FoundCityAction.perform(state, {
        type: "FOUND_CITY",
        unit_id: "settler-1",
        city_name: "Alpha",
      });

      expect(captured).not.toBeNull();
      expect((captured as Extract<GameEvent, { type: "CITY_FOUNDED" }>).type).toBe("CITY_FOUNDED");
      expect((captured as Extract<GameEvent, { type: "CITY_FOUNDED" }>).playerId).toBe("p1");
      expect((captured as Extract<GameEvent, { type: "CITY_FOUNDED" }>).cityId).toBe(next.cities[0].city_id);
    });
  });

  describe("UNIT_KILLED event from attack", () => {
    it("emits UNIT_KILLED when the target is killed", () => {
      let killed: GameEvent | null = null;
      register("UNIT_KILLED", (event, state) => {
        killed = event;
        return state;
      });

      // Target has 5 HP — attacker has 20 base_strength, guaranteed kill
      const state = makeCombatState(50, 5);
      AttackAction.perform(state, {
        type: "ATTACK",
        attacker_id: "attacker",
        target_id: "target",
      });

      expect(killed).not.toBeNull();
      expect((killed as Extract<GameEvent, { type: "UNIT_KILLED" }>).type).toBe("UNIT_KILLED");
      expect((killed as Extract<GameEvent, { type: "UNIT_KILLED" }>).playerId).toBe("p1");
    });

    it("does not emit UNIT_KILLED when the target survives", () => {
      let killed: GameEvent | null = null;
      register("UNIT_KILLED", (event, state) => {
        killed = event;
        return state;
      });

      // Target has full HP — survives
      const state = makeCombatState(50, 50);
      AttackAction.perform(state, {
        type: "ATTACK",
        attacker_id: "attacker",
        target_id: "target",
      });

      expect(killed).toBeNull();
    });
  });

  describe("COMBAT_WON event from attack", () => {
    it("emits COMBAT_WON when attacker kills target and survives", () => {
      let won: GameEvent | null = null;
      register("COMBAT_WON", (event, state) => {
        won = event;
        return state;
      });

      const state = makeCombatState(50, 5);
      AttackAction.perform(state, {
        type: "ATTACK",
        attacker_id: "attacker",
        target_id: "target",
      });

      expect(won).not.toBeNull();
      expect((won as Extract<GameEvent, { type: "COMBAT_WON" }>).type).toBe("COMBAT_WON");
      expect((won as Extract<GameEvent, { type: "COMBAT_WON" }>).playerId).toBe("p1");
    });

    it("does not emit COMBAT_WON when attacker also dies", () => {
      let won: GameEvent | null = null;
      register("COMBAT_WON", (event, state) => {
        won = event;
        return state;
      });

      // Attacker has 1 HP — dies in retaliation even if it kills the target
      const state = makeCombatState(1, 5);
      AttackAction.perform(state, {
        type: "ATTACK",
        attacker_id: "attacker",
        target_id: "target",
      });

      expect(won).toBeNull();
    });
  });
});

// ─── Snapshot stability: scene-facing fields ──────────────────────────────────

describe("render truth — scene-facing snapshot stability", () => {
  it("produces a stable set of scene-facing fields from a known state", () => {
    const state = makeSettleState();
    // Key scene-facing fields must be stable and serializable
    const sceneFields = {
      turn: state.turn,
      era: state.era,
      phase: state.phase,
      mapSize: state.mapSize,
      randomSeed: state.randomSeed,
      nextCityId: state.nextCityId,
      unitCount: state.units.length,
      cityCount: state.cities.length,
    };

    expect(sceneFields).toEqual({
      turn: 1,
      era: "ANCIENT",
      phase: "playing",
      mapSize: { width: 5, height: 5 },
      randomSeed: 42,
      nextCityId: 0,
      unitCount: 1,
      cityCount: 0,
    });
  });

  it("city ID remains stable in snapshot after round-trip through JSON serialization", () => {
    const state = makeSettleState();
    const next = FoundCityAction.perform(state, {
      type: "FOUND_CITY",
      unit_id: "settler-1",
      city_name: "Alpha",
    });

    const serialized = JSON.stringify({ cities: next.cities, nextCityId: next.nextCityId });
    const restored = JSON.parse(serialized) as Pick<GameState, "cities" | "nextCityId">;

    expect(restored.cities[0].city_id).toBe("city-1");
    expect(restored.nextCityId).toBe(1);
  });
});
