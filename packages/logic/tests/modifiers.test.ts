/**
 * @file tests/modifiers.test.ts
 * Sprint 2.1 — Universal Modifier Engine (ADR-011)
 *
 * Proves the resolution pipeline is deterministic and correct:
 *   - FLAT_ADD
 *   - PERCENT_ADD
 *   - SET_OVERRIDE
 *   - Stacking: flat + percent together
 *   - Conditional requirement toggles (CITY_POPULATION_GTE)
 *   - Scope filtering (ENTITY, ALL_CITIES_OF_PLAYER, GLOBAL)
 */

import { describe, it, expect } from "vitest";
import { getDerivedStat, getDerivedStats } from "../src/modifiers/resolver";
import type { ActiveModifier } from "../src/modifiers/types";
import type { GameState, City, Player } from "../src/types";

// ─── Minimal state factory ────────────────────────────────────────────────────

function makeCity(id: string, ownerId: string, population = 1): City {
  return {
    city_id: id,
    owner_id: ownerId,
    name: id,
    position: "0,0",
    population,
    housing: 5,
    production_queue: [],
    territory: ["0,0"],
    buildings: [],
    districtIds: [],
  };
}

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

function makeState(modifiers: ActiveModifier[], cities: City[] = []): GameState {
  return {
    turn: 1,
    activePlayerIndex: 0,
    phase: "playing",
    era: "ANCIENT",
    players: [makePlayer("p1")],
    religions: {},
    map: {},
    units: [],
    cities,
    districts: [],
    unitSlots: {},
    mapSize: { width: 1, height: 1 },
    actionHistory: [],
    globalModifiers: {},
    activeModifiers: modifiers,
    log: [],
    randomSeed: 0,
  };
}

// ─── FLAT_ADD ────────────────────────────────────────────────────────────────

describe("FLAT_ADD", () => {
  it("adds a flat amount to the base", () => {
    const mod: ActiveModifier = {
      id: "m1",
      scope: { kind: "ENTITY", entityId: "city-1" },
      effect: { type: "FLAT_ADD", stat: "science", amount: 2 },
    };
    const state = makeState([mod], [makeCity("city-1", "p1")]);
    expect(getDerivedStat("city-1", "science", 5, state)).toBe(7);
  });

  it("stacks multiple FLAT_ADD effects additively", () => {
    const mods: ActiveModifier[] = [
      { id: "m1", scope: { kind: "ENTITY", entityId: "city-1" }, effect: { type: "FLAT_ADD", stat: "science", amount: 3 } },
      { id: "m2", scope: { kind: "ENTITY", entityId: "city-1" }, effect: { type: "FLAT_ADD", stat: "science", amount: 4 } },
    ];
    const state = makeState(mods, [makeCity("city-1", "p1")]);
    // base=5, flat=7 → floor((5+7) * 1.0) = 12
    expect(getDerivedStat("city-1", "science", 5, state)).toBe(12);
  });

  it("does not apply a modifier scoped to a different entity", () => {
    const mod: ActiveModifier = {
      id: "m1",
      scope: { kind: "ENTITY", entityId: "city-2" },
      effect: { type: "FLAT_ADD", stat: "science", amount: 10 },
    };
    const state = makeState([mod], [makeCity("city-1", "p1")]);
    expect(getDerivedStat("city-1", "science", 5, state)).toBe(5);
  });
});

// ─── PERCENT_ADD ─────────────────────────────────────────────────────────────

describe("PERCENT_ADD", () => {
  it("multiplies by (1 + percent/100) with floor", () => {
    const mod: ActiveModifier = {
      id: "m1",
      scope: { kind: "ENTITY", entityId: "city-1" },
      effect: { type: "PERCENT_ADD", stat: "production", percent: 10 },
    };
    const state = makeState([mod], [makeCity("city-1", "p1")]);
    // floor(20 * 1.10) = floor(22) = 22
    expect(getDerivedStat("city-1", "production", 20, state)).toBe(22);
  });

  it("stacks two PERCENT_ADD additively, not compound", () => {
    const mods: ActiveModifier[] = [
      { id: "m1", scope: { kind: "ENTITY", entityId: "city-1" }, effect: { type: "PERCENT_ADD", stat: "production", percent: 25 } },
      { id: "m2", scope: { kind: "ENTITY", entityId: "city-1" }, effect: { type: "PERCENT_ADD", stat: "production", percent: 25 } },
    ];
    const state = makeState(mods, [makeCity("city-1", "p1")]);
    // additive: floor(100 * 1.50) = 150   (not compound 100 * 1.5625 = 156)
    expect(getDerivedStat("city-1", "production", 100, state)).toBe(150);
  });
});

// ─── FLAT + PERCENT stacking order ───────────────────────────────────────────

describe("FLAT + PERCENT stacking order", () => {
  it("applies flat addition before percent scaling", () => {
    const mods: ActiveModifier[] = [
      { id: "m1", scope: { kind: "ENTITY", entityId: "city-1" }, effect: { type: "FLAT_ADD",    stat: "credits", amount: 5 } },
      { id: "m2", scope: { kind: "ENTITY", entityId: "city-1" }, effect: { type: "PERCENT_ADD", stat: "credits", percent: 50 } },
    ];
    const state = makeState(mods, [makeCity("city-1", "p1")]);
    // (10 + 5) * 1.50 = 22.5 → floor = 22
    expect(getDerivedStat("city-1", "credits", 10, state)).toBe(22);
  });
});

// ─── SET_OVERRIDE ─────────────────────────────────────────────────────────────

describe("SET_OVERRIDE", () => {
  it("forces the final value, ignoring base + flat", () => {
    const mods: ActiveModifier[] = [
      { id: "m1", scope: { kind: "ENTITY", entityId: "city-1" }, effect: { type: "FLAT_ADD",     stat: "movement", amount: 999 } },
      { id: "m2", scope: { kind: "ENTITY", entityId: "city-1" }, effect: { type: "SET_OVERRIDE", stat: "movement", value: 5 } },
    ];
    const state = makeState(mods, [makeCity("city-1", "p1")]);
    expect(getDerivedStat("city-1", "movement", 2, state)).toBe(5);
  });

  it("last SET_OVERRIDE wins", () => {
    const mods: ActiveModifier[] = [
      { id: "m1", scope: { kind: "ENTITY", entityId: "city-1" }, effect: { type: "SET_OVERRIDE", stat: "movement", value: 3 } },
      { id: "m2", scope: { kind: "ENTITY", entityId: "city-1" }, effect: { type: "SET_OVERRIDE", stat: "movement", value: 7 } },
    ];
    const state = makeState(mods, [makeCity("city-1", "p1")]);
    expect(getDerivedStat("city-1", "movement", 2, state)).toBe(7);
  });
});

// ─── Scope: ALL_CITIES_OF_PLAYER ─────────────────────────────────────────────

describe("ALL_CITIES_OF_PLAYER scope", () => {
  it("applies to every city owned by the player", () => {
    const mod: ActiveModifier = {
      id: "m1",
      scope: { kind: "ALL_CITIES_OF_PLAYER", playerId: "p1" },
      effect: { type: "FLAT_ADD", stat: "energy", amount: 3 },
    };
    const state = makeState(
      [mod],
      [makeCity("city-1", "p1"), makeCity("city-2", "p1")],
    );
    expect(getDerivedStat("city-1", "energy", 0, state)).toBe(3);
    expect(getDerivedStat("city-2", "energy", 0, state)).toBe(3);
  });

  it("does not apply to cities owned by a different player", () => {
    const mod: ActiveModifier = {
      id: "m1",
      scope: { kind: "ALL_CITIES_OF_PLAYER", playerId: "p1" },
      effect: { type: "FLAT_ADD", stat: "energy", amount: 3 },
    };
    const state = makeState(
      [mod],
      [makeCity("city-enemy", "p2")],
    );
    expect(getDerivedStat("city-enemy", "energy", 0, state)).toBe(0);
  });
});

// ─── Scope: GLOBAL ───────────────────────────────────────────────────────────

describe("GLOBAL scope", () => {
  it("applies to every entity regardless of owner", () => {
    const mod: ActiveModifier = {
      id: "m1",
      scope: { kind: "GLOBAL" },
      effect: { type: "FLAT_ADD", stat: "data", amount: 1 },
    };
    const state = makeState(
      [mod],
      [makeCity("c1", "p1"), makeCity("c2", "p2")],
    );
    expect(getDerivedStat("c1", "data", 0, state)).toBe(1);
    expect(getDerivedStat("c2", "data", 0, state)).toBe(1);
  });
});

// ─── Requirement: CITY_POPULATION_GTE ────────────────────────────────────────

describe("CITY_POPULATION_GTE requirement", () => {
  it("does NOT apply when population is below threshold", () => {
    const mod: ActiveModifier = {
      id: "m1",
      scope: { kind: "ENTITY", entityId: "city-1" },
      requirement: { type: "CITY_POPULATION_GTE", threshold: 5 },
      effect: { type: "FLAT_ADD", stat: "science", amount: 4 },
    };
    const state = makeState([mod], [makeCity("city-1", "p1", 3)]);
    expect(getDerivedStat("city-1", "science", 10, state)).toBe(10);
  });

  it("DOES apply when population meets the threshold", () => {
    const mod: ActiveModifier = {
      id: "m1",
      scope: { kind: "ENTITY", entityId: "city-1" },
      requirement: { type: "CITY_POPULATION_GTE", threshold: 5 },
      effect: { type: "FLAT_ADD", stat: "science", amount: 4 },
    };
    const state = makeState([mod], [makeCity("city-1", "p1", 6)]);
    expect(getDerivedStat("city-1", "science", 10, state)).toBe(14);
  });

  it("toggles correctly when city population changes", () => {
    const mod: ActiveModifier = {
      id: "m1",
      scope: { kind: "ENTITY", entityId: "city-1" },
      requirement: { type: "CITY_POPULATION_GTE", threshold: 5 },
      effect: { type: "FLAT_ADD", stat: "science", amount: 4 },
    };
    const stateBelow = makeState([mod], [makeCity("city-1", "p1", 4)]);
    const stateAbove = makeState([mod], [makeCity("city-1", "p1", 5)]);
    expect(getDerivedStat("city-1", "science", 10, stateBelow)).toBe(10);
    expect(getDerivedStat("city-1", "science", 10, stateAbove)).toBe(14);
  });
});

// ─── Clamp: no negative stats ────────────────────────────────────────────────

describe("output clamping", () => {
  it("clamps the result to 0 (no negative stats)", () => {
    const mod: ActiveModifier = {
      id: "m1",
      scope: { kind: "ENTITY", entityId: "city-1" },
      effect: { type: "FLAT_ADD", stat: "credits", amount: -999 },
    };
    const state = makeState([mod], [makeCity("city-1", "p1")]);
    expect(getDerivedStat("city-1", "credits", 5, state)).toBe(0);
  });
});

// ─── Batch resolver ───────────────────────────────────────────────────────────

describe("getDerivedStats (batch)", () => {
  it("resolves multiple stats in one call", () => {
    const mods: ActiveModifier[] = [
      { id: "m1", scope: { kind: "ENTITY", entityId: "city-1" }, effect: { type: "FLAT_ADD", stat: "matter",  amount: 2 } },
      { id: "m2", scope: { kind: "ENTITY", entityId: "city-1" }, effect: { type: "FLAT_ADD", stat: "credits", amount: 5 } },
    ];
    const state = makeState(mods, [makeCity("city-1", "p1")]);
    const result = getDerivedStats("city-1", { matter: 3, credits: 10 }, state);
    expect(result).toEqual({ matter: 5, credits: 15 });
  });
});
