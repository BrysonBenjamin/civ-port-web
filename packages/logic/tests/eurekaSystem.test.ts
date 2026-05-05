/**
 * @file tests/eurekaSystem.test.ts
 * Sprint 3.1 — Headless Event Bus & Eureka System (ADR-013)
 *
 * Integration spec proving the full deterministic chain:
 *   player action → event dispatched → Eureka listener fires → state updated
 *
 * Each test runs with a freshly initialised bus (setupEventBus in beforeEach,
 * reset in afterEach) to guarantee isolation.
 */

import { beforeEach, afterEach, describe, it, expect } from "vitest";
import { setupEventBus } from "../src/events/setup";
import { reset, dispatch, register } from "../src/events/bus";
import { produceNextState } from "../src/state/store";
import { BuildImprovementAction } from "../src/actions/handlers/buildImprovement";
import type { GameState, Player, Tile } from "../src/types";
import type { GameEvent } from "../src/events/events";

// ─── Bus lifecycle ────────────────────────────────────────────────────────────

beforeEach(() => setupEventBus());
afterEach(()  => reset());

// ─── Minimal fixture factory ──────────────────────────────────────────────────

function makePlayer(id: string, extras: Partial<Player> = {}): Player {
  return {
    player_id: id,
    name:      id,
    color:     "#000",
    isHuman:   true,
    treasury:  { matter: 10, energy: 10, data: 0, credits: 10 },
    visibility: {},
    techUnlocks: {},
    diplomaticRelations: {},
    unlockedCards:    [],
    activeGovernment: null,
    unlockedEurekas:  [],
    ...extras,
  };
}

function makeTile(hexId: string, ownerId: string, extras: Partial<Tile> = {}): Tile {
  return {
    hex_id:      hexId,
    coord:       { q: 1, r: 1 },
    baseTerrain: "plains",
    feature:     "none",
    resource:    null,
    yields:      { matter: 2, energy: 1, data: 0, credits: 0 },
    ownerId,
    improvement: null,
    unitIds:     [],
    cityId:      null,
    ...extras,
  };
}

function makeState(
  players: Player[],
  tileOwnerId = "p1",
  tileExtras: Partial<Tile> = {},
): GameState {
  const hexId = "1,1";
  return {
    turn: 1,
    activePlayerIndex: 0,
    phase: "playing",
    era: "ANCIENT",
    players,
    map: { [hexId]: makeTile(hexId, tileOwnerId, tileExtras) },
    religions: {},
    units: [],
    cities: [],
    districts: [],
    unitSlots: {},
    mapSize: { width: 3, height: 3 },
    actionHistory: [],
    globalModifiers: {},
    activeModifiers: [],
    log: [],
    randomSeed: 0,
  };
}

// ─── Unit tests: bus primitives ───────────────────────────────────────────────

describe("EventBus — core primitives", () => {
  it("returns state unchanged when no listeners are registered for event type", () => {
    reset(); // ensure empty bus
    const state = makeState([makePlayer("p1")]);
    const event: GameEvent = { type: "UNIT_KILLED", playerId: "p1", unitTypeId: "WARRIOR" };
    const result = dispatch(event, state);
    expect(result).toBe(state);
  });

  it("chains multiple listeners for the same event type in registration order", () => {
    const calls: string[] = [];
    register("CITY_FOUNDED", (_e, s) => { calls.push("first");  return s; });
    register("CITY_FOUNDED", (_e, s) => { calls.push("second"); return s; });

    const state = makeState([makePlayer("p1")]);
    dispatch({ type: "CITY_FOUNDED", playerId: "p1", cityId: "c1" }, state);
    expect(calls).toEqual(["first", "second"]);
  });

  it("reset() clears all listeners", () => {
    let fired = false;
    register("CITY_FOUNDED", (_e, s) => { fired = true; return s; });
    reset();
    // re-run setupEventBus so the global Eureka listeners come back
    setupEventBus();

    const state = makeState([makePlayer("p1")]);
    dispatch({ type: "CITY_FOUNDED", playerId: "p1", cityId: "c1" }, state);
    // fired would only be true if the custom listener (now removed) ran;
    // setupEventBus would have registered URBANIZATION instead, which won't set 'fired'
    expect(fired).toBe(false);
  });
});

// ─── Unit tests: Eureka listener ──────────────────────────────────────────────

describe("Eureka listener — direct dispatch", () => {
  it("awards MASONRY Eureka when TILE_IMPROVED with 'quarry'", () => {
    const state  = makeState([makePlayer("p1")]);
    const event: GameEvent = {
      type: "TILE_IMPROVED", playerId: "p1", improvementType: "quarry", hexId: "1,1",
    };
    const result = dispatch(event, state);

    expect(result.players[0].unlockedEurekas).toContain("MASONRY");
  });

  it("does NOT award MASONRY Eureka for a non-quarry improvement", () => {
    const state  = makeState([makePlayer("p1")]);
    const event: GameEvent = {
      type: "TILE_IMPROVED", playerId: "p1", improvementType: "farm", hexId: "1,1",
    };
    const result = dispatch(event, state);

    expect(result.players[0].unlockedEurekas).not.toContain("MASONRY");
  });

  it("awards MINING Eureka when TILE_IMPROVED with 'mine'", () => {
    const state  = makeState([makePlayer("p1")]);
    const event: GameEvent = {
      type: "TILE_IMPROVED", playerId: "p1", improvementType: "mine", hexId: "1,1",
    };
    const result = dispatch(event, state);

    expect(result.players[0].unlockedEurekas).toContain("MINING");
    expect(result.players[0].unlockedEurekas).not.toContain("MASONRY");
  });

  it("is idempotent — does not award the same Eureka twice", () => {
    const state = makeState([makePlayer("p1")]);
    const event: GameEvent = {
      type: "TILE_IMPROVED", playerId: "p1", improvementType: "quarry", hexId: "1,1",
    };
    const once   = dispatch(event, state);
    const twice  = dispatch(event, once);

    expect(twice.players[0].unlockedEurekas.filter((e) => e === "MASONRY")).toHaveLength(1);
    // State reference is unchanged after a no-op award attempt
    expect(twice.players[0].unlockedEurekas).toEqual(once.players[0].unlockedEurekas);
  });

  it("awards URBANIZATION (POTTERY) Eureka on CITY_FOUNDED", () => {
    const state  = makeState([makePlayer("p1")]);
    const event: GameEvent = { type: "CITY_FOUNDED", playerId: "p1", cityId: "c1" };
    const result = dispatch(event, state);

    expect(result.players[0].unlockedEurekas).toContain("URBANIZATION");
  });

  it("awards MILITARY_TRADITION Eureka on COMBAT_WON", () => {
    const state  = makeState([makePlayer("p1")]);
    const event: GameEvent = { type: "COMBAT_WON", playerId: "p1", unitTypeId: "WARRIOR" };
    const result = dispatch(event, state);

    expect(result.players[0].unlockedEurekas).toContain("MILITARY_TRADITION");
  });

  it("only awards to the player named in the event, not others", () => {
    const state  = makeState([makePlayer("p1"), makePlayer("p2")]);
    const event: GameEvent = {
      type: "TILE_IMPROVED", playerId: "p1", improvementType: "quarry", hexId: "1,1",
    };
    const result = dispatch(event, state);

    expect(result.players[0].unlockedEurekas).toContain("MASONRY");
    expect(result.players[1].unlockedEurekas).not.toContain("MASONRY");
  });

  it("appends a log entry when a Eureka is awarded", () => {
    const state  = makeState([makePlayer("p1")]);
    const result = dispatch(
      { type: "TILE_IMPROVED", playerId: "p1", improvementType: "quarry", hexId: "1,1" },
      state,
    );

    expect(result.log.some((l) => l.includes("Eureka"))).toBe(true);
    expect(result.log.some((l) => l.includes("Masonry"))).toBe(true);
  });
});

// ─── Integration tests: full action → event → Eureka pipeline ─────────────────

describe("Integration — action → event → Eureka (produceNextState)", () => {
  it("BUILD_IMPROVEMENT quarry triggers MASONRY Eureka via full pipeline", () => {
    const state    = makeState([makePlayer("p1")], "p1", { resource: "stone" });
    const newState = produceNextState(state, {
      type:             "BUILD_IMPROVEMENT",
      hex_id:           "1,1",
      improvement_type: "quarry",
    });

    // Tile was improved
    expect(newState.map["1,1"].improvement?.type).toBe("quarry");
    // Eureka was awarded
    expect(newState.players[0].unlockedEurekas).toContain("MASONRY");
  });

  it("BUILD_IMPROVEMENT farm awards ANIMAL_HUSBANDRY, not MASONRY", () => {
    const state    = makeState([makePlayer("p1")]);
    const newState = produceNextState(state, {
      type:             "BUILD_IMPROVEMENT",
      hex_id:           "1,1",
      improvement_type: "farm",
    });

    expect(newState.players[0].unlockedEurekas).toContain("ANIMAL_HUSBANDRY");
    expect(newState.players[0].unlockedEurekas).not.toContain("MASONRY");
  });

  it("dispatching the same action twice does not double-award the Eureka", () => {
    const state  = makeState([makePlayer("p1")], "p1", { resource: "stone" });
    const state1 = produceNextState(state, {
      type:             "BUILD_IMPROVEMENT",
      hex_id:           "1,1",
      improvement_type: "quarry",
    });
    // The tile is now improved — the second BUILD_IMPROVEMENT will be rejected
    // by validate() ("Tile already has an improvement"), so state1 is returned
    // unchanged. Eureka count stays at 1.
    const state2 = produceNextState(state1, {
      type:             "BUILD_IMPROVEMENT",
      hex_id:           "1,1",
      improvement_type: "quarry",
    });

    expect(
      state2.players[0].unlockedEurekas.filter((e) => e === "MASONRY"),
    ).toHaveLength(1);
  });

  it("original state is not mutated by the action pipeline", () => {
    const state = makeState([makePlayer("p1")], "p1", { resource: "stone" });
    const originalEurekas = state.players[0].unlockedEurekas;

    produceNextState(state, {
      type: "BUILD_IMPROVEMENT", hex_id: "1,1", improvement_type: "quarry",
    });

    expect(state.players[0].unlockedEurekas).toBe(originalEurekas);
    expect(state.players[0].unlockedEurekas).toHaveLength(0);
  });

  it("the Eureka log entry is included in the final state log", () => {
    const state    = makeState([makePlayer("p1")], "p1", { resource: "stone" });
    const newState = produceNextState(state, {
      type: "BUILD_IMPROVEMENT", hex_id: "1,1", improvement_type: "quarry",
    });

    expect(newState.log.some((l) => l.toLowerCase().includes("eureka"))).toBe(true);
  });
});

// ─── Determinism verification ─────────────────────────────────────────────────

describe("Determinism — same inputs produce same outputs", () => {
  it("running the same action on identical states produces identical new states", () => {
    const stateA = makeState([makePlayer("p1")], "p1", { resource: "stone" });
    const stateB = makeState([makePlayer("p1")], "p1", { resource: "stone" });

    const resultA = produceNextState(stateA, {
      type: "BUILD_IMPROVEMENT", hex_id: "1,1", improvement_type: "quarry",
    });
    const resultB = produceNextState(stateB, {
      type: "BUILD_IMPROVEMENT", hex_id: "1,1", improvement_type: "quarry",
    });

    expect(resultA.players[0].unlockedEurekas).toEqual(resultB.players[0].unlockedEurekas);
    expect(resultA.log).toEqual(resultB.log);
  });
});
