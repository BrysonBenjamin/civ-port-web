/**
 * @file tests/progression.test.ts
 * Sprint 3.2 — Dual DAGs: Science (Tech) & Culture (Civic) Progression (ADR-014)
 *
 * Test strategy:
 *   1. DAG invariant — validateDAG() must not throw for TECH_NODES / CIVIC_NODES
 *   2. SET_RESEARCH validation — prerequisite guards, already-unlocked guard
 *   3. Multi-turn Science simulation — END_TURN pipeline unlocks MINING after 5 turns;
 *      MASONRY after 6 more turns; MASONRY grants a GLOBAL +1 matter ActiveModifier
 *   4. Multi-turn Culture simulation — END_TURN unlocks CODE_OF_LAWS; CRAFTSMANSHIP
 *      grants DISCIPLINE policy card
 *   5. Eureka instant-completion — CITY_FOUNDED Eureka instantly completes POTTERY
 *      when accumulated progress is already close to the cost
 *   6. Eureka boost stored without completion — boost recorded but threshold not met
 *   7. Immutability — original state is never mutated
 *
 * Science yield: Σ(tile.data in city territory) + city.population
 * Culture yield: Σ(tile.credits in city territory)
 */

import { beforeEach, afterEach, describe, it, expect } from "vitest";
import { setupEventBus } from "../src/events/setup";
import { reset, dispatch } from "../src/events/bus";
import { produceNextState } from "../src/state/store";
import {
  runProgressionSystem,
  validateDAG,
} from "../src/systems/progression/progressionSystem";
import { TECH_NODES } from "../src/systems/progression/techTree";
import { CIVIC_NODES } from "../src/systems/progression/civicTree";
import { EMPTY_RESEARCH_PROGRESS } from "../src/systems/progression/progressionTypes";
import type { GameState, Player, Tile, City } from "../src/types";
import type { GameEvent } from "../src/events/events";
import type { ResearchProgress } from "../src/systems/progression/progressionTypes";

// ─── Bus lifecycle ────────────────────────────────────────────────────────────

beforeEach(() => setupEventBus());
afterEach(()  => reset());

// ─── Fixture factory helpers ──────────────────────────────────────────────────
//
// Science per turn (with this fixture) = tile.data(5) + city.population(1) = 6
// Culture per turn (with this fixture) = tile.credits(5)

function makePlayer(extras: Partial<Player> = {}): Player {
  return {
    player_id:           "p1",
    name:                "Player 1",
    color:               "#000",
    isHuman:             true,
    treasury:            { matter: 10, energy: 10, data: 0, credits: 0 },
    visibility:          {},
    techUnlocks:         {},
    diplomaticRelations: {},
    unlockedCards:       [],
    activeGovernment:    null,
    unlockedEurekas:     [],
    scienceProgress:     EMPTY_RESEARCH_PROGRESS,
    cultureProgress:     EMPTY_RESEARCH_PROGRESS,
    ...extras,
  };
}

function makeTile(hexId: string, dataYield = 5, creditsYield = 5): Tile {
  return {
    hex_id:      hexId,
    coord:       { q: 0, r: 0 },
    baseTerrain: "plains",
    feature:     "none",
    yields:      { matter: 1, energy: 1, data: dataYield, credits: creditsYield },
    ownerId:     "p1",
    improvement: null,
    unitIds:     [],
    cityId:      "city-1",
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

function makeState(playerOverrides: Partial<Player> = {}, dataYield = 5, creditsYield = 5): GameState {
  return {
    turn:               1,
    activePlayerIndex:  0,
    phase:              "playing",
    era:                "ANCIENT",
    players:            [makePlayer(playerOverrides)],
    religions:          {},
    map:                { "0,0": makeTile("0,0", dataYield, creditsYield) },
    units:              [],
    cities:             [makeCity(["0,0"])],
    districts:          [],
    unitSlots:          {},
    mapSize:            { width: 3, height: 3 },
    actionHistory:      [],
    globalModifiers:    {},
    activeModifiers:    [],
    log:                [],
    randomSeed:         0,
  };
}

/** Advance the game by N end-of-turn cycles. */
function advanceTurns(state: GameState, turns: number): GameState {
  let s = state;
  for (let i = 0; i < turns; i++) {
    s = produceNextState(s, { type: "END_TURN" });
  }
  return s;
}

// ─── 1. DAG invariant ─────────────────────────────────────────────────────────

describe("DAG invariant — validateDAG()", () => {
  it("TECH_NODES contains no cycles or unknown prerequisites", () => {
    expect(() => validateDAG(TECH_NODES)).not.toThrow();
  });

  it("CIVIC_NODES contains no cycles or unknown prerequisites", () => {
    expect(() => validateDAG(CIVIC_NODES)).not.toThrow();
  });

  it("throws when a cycle is introduced", () => {
    const cyclicNodes = {
      A: { id: "A", name: "A", cost: 10, era: 0, prerequisites: ["B"], unlocks: [] },
      B: { id: "B", name: "B", cost: 10, era: 0, prerequisites: ["A"], unlocks: [] },
    };
    expect(() => validateDAG(cyclicNodes)).toThrow(/cycle/i);
  });

  it("throws when a prerequisite references a missing node", () => {
    const badNodes = {
      A: { id: "A", name: "A", cost: 10, era: 0, prerequisites: ["NONEXISTENT"], unlocks: [] },
    };
    expect(() => validateDAG(badNodes)).toThrow(/unknown prerequisite/i);
  });
});

// ─── 2. SET_RESEARCH action validation ────────────────────────────────────────

describe("SET_RESEARCH — validation", () => {
  it("rejects an unknown node ID", () => {
    const state  = makeState();
    const result = produceNextState(state, {
      type: "SET_RESEARCH", tree: "science", nodeId: "NONEXISTENT",
    });
    expect(result.log.at(-1)).toMatch(/unknown.*NONEXISTENT/i);
    expect(result.players[0].scienceProgress?.activeResearch).toBeNull();
  });

  it("rejects MASONRY when MINING prerequisite is not yet unlocked", () => {
    const state  = makeState();
    const result = produceNextState(state, {
      type: "SET_RESEARCH", tree: "science", nodeId: "MASONRY",
    });
    expect(result.log.at(-1)).toMatch(/prerequisite.*MINING/i);
    expect(result.players[0].scienceProgress?.activeResearch).toBeNull();
  });

  it("rejects a node that is already unlocked", () => {
    const progress: ResearchProgress = {
      unlockedNodes:       ["POTTERY"],
      activeResearch:      null,
      accumulatedProgress: {},
    };
    const state  = makeState({ scienceProgress: progress });
    const result = produceNextState(state, {
      type: "SET_RESEARCH", tree: "science", nodeId: "POTTERY",
    });
    expect(result.log.at(-1)).toMatch(/already unlocked/i);
  });

  it("accepts MINING (no prerequisites) and sets activeResearch", () => {
    const state  = makeState();
    const result = produceNextState(state, {
      type: "SET_RESEARCH", tree: "science", nodeId: "MINING",
    });
    expect(result.players[0].scienceProgress?.activeResearch).toBe("MINING");
    expect(result.log.at(-1)).toMatch(/Mining/);
  });

  it("accepts MASONRY when MINING is already unlocked", () => {
    const progress: ResearchProgress = {
      unlockedNodes:       ["MINING"],
      activeResearch:      null,
      accumulatedProgress: {},
    };
    const state  = makeState({ scienceProgress: progress });
    const result = produceNextState(state, {
      type: "SET_RESEARCH", tree: "science", nodeId: "MASONRY",
    });
    expect(result.players[0].scienceProgress?.activeResearch).toBe("MASONRY");
  });
});

// ─── 3. Multi-turn Science simulation ─────────────────────────────────────────
//
// Fixture: 1 city, tile.data=5, population=1
// Pipeline order: Production → Growth → Healing → Progression
// Turn 1: GrowthSystem fires first (matter 10 >= 10*pop 1), pop grows to 2.
//   Then ProgressionSystem sees population=2 → 5+2=7 science.
// Subsequent turns: matter < 10*2, no further growth → 7 science/turn.
// Science/turn = 7 from turn 1 onward.
//
// MINING cost = 30  → unlocks after 5 turns (5 × 7 = 35 ≥ 30 — actually on turn 5: 35 ≥ 30 ✓)
//   Turn 4: 4 × 7 = 28 < 30 (not yet). Turn 5: 35 ≥ 30 → unlock.
// MASONRY cost = 35 → unlocks after 5 more turns (5 × 7 = 35 ≥ 35)

describe("Science research — multi-turn simulation", () => {
  it("does not unlock MINING before 5 turns", () => {
    const state = makeState();
    const after4 = produceNextState(state, { type: "SET_RESEARCH", tree: "science", nodeId: "MINING" });
    const result = advanceTurns(after4, 4);
    expect(result.players[0].scienceProgress?.unlockedNodes).not.toContain("MINING");
    // Turn 1: pop grows 1→2 (GrowthSystem runs before ProgressionSystem), sci yield = 5+2 = 7
    // Turns 2-4: pop stays 2, sci yield = 7 each turn
    // Total after 4 turns: 7 × 4 = 28
    expect(result.players[0].scienceProgress?.accumulatedProgress["MINING"]).toBe(28);
  });

  it("unlocks MINING exactly on turn 5 (5 × 6 science = 30 = cost)", () => {
    const state  = makeState();
    const withResearch = produceNextState(state, { type: "SET_RESEARCH", tree: "science", nodeId: "MINING" });
    const result = advanceTurns(withResearch, 5);

    expect(result.players[0].scienceProgress?.unlockedNodes).toContain("MINING");
    expect(result.players[0].scienceProgress?.activeResearch).toBeNull();
    // Accumulated entry is cleared after unlock
    expect(result.players[0].scienceProgress?.accumulatedProgress["MINING"]).toBeUndefined();
  });

  it("log contains the unlock announcement", () => {
    const state = makeState();
    const withResearch = produceNextState(state, { type: "SET_RESEARCH", tree: "science", nodeId: "MINING" });
    const result = advanceTurns(withResearch, 5);
    expect(result.log.some((l) => l.includes("Mining"))).toBe(true);
  });

  it("unlocks MASONRY after 5 more turns and grants a GLOBAL +1 matter modifier", () => {
    // Bootstrap: unlock MINING first, then research MASONRY
    // MASONRY cost = 35; 5 × 7 sci/turn = 35 → unlocks exactly on turn 5
    const base = makeState();
    const withMining = produceNextState(base, { type: "SET_RESEARCH", tree: "science", nodeId: "MINING" });
    const miningDone = advanceTurns(withMining, 5);

    const withMasonry = produceNextState(miningDone, {
      type: "SET_RESEARCH", tree: "science", nodeId: "MASONRY",
    });
    const result = advanceTurns(withMasonry, 5);

    expect(result.players[0].scienceProgress?.unlockedNodes).toContain("MASONRY");
    expect(result.players[0].scienceProgress?.unlockedNodes).toContain("MINING");

    // Verify the GLOBAL +1 matter modifier was added
    const modifier = result.activeModifiers.find((m) => m.id === "tech:MASONRY:0");
    expect(modifier).toBeDefined();
    expect(modifier?.scope).toEqual({ kind: "GLOBAL" });
    expect(modifier?.effect).toEqual({ type: "FLAT_ADD", stat: "matter", amount: 1 });
  });

  it("snapshot: full progression + modifier state after MASONRY research", () => {
    const base = makeState();
    const withMining  = produceNextState(base, { type: "SET_RESEARCH", tree: "science", nodeId: "MINING" });
    const miningDone  = advanceTurns(withMining, 5);
    const withMasonry = produceNextState(miningDone, { type: "SET_RESEARCH", tree: "science", nodeId: "MASONRY" });
    const result      = advanceTurns(withMasonry, 5);

    expect({
      unlockedNodes:  result.players[0].scienceProgress?.unlockedNodes,
      activeResearch: result.players[0].scienceProgress?.activeResearch,
      modifiers:      result.activeModifiers.map((m) => ({
        id:     m.id,
        scope:  m.scope,
        effect: m.effect,
      })),
    }).toMatchSnapshot();
  });

  it("does not apply science yield when no activeResearch is set", () => {
    const state  = makeState(); // no SET_RESEARCH
    const result = advanceTurns(state, 10);
    expect(result.players[0].scienceProgress?.accumulatedProgress).toEqual({});
    expect(result.players[0].scienceProgress?.unlockedNodes).toEqual([]);
  });
});

// ─── 4. Multi-turn Culture simulation ─────────────────────────────────────────
//
// Fixture: tile.credits=5  → 5 culture/turn
// CODE_OF_LAWS cost = 20  → unlocks after exactly 4 turns (4 × 5 = 20)
// CRAFTSMANSHIP cost = 40 → unlocks after 8 more turns (8 × 5 = 40)
//   CRAFTSMANSHIP grants DISCIPLINE policy card

describe("Culture research — multi-turn simulation", () => {
  it("unlocks CODE_OF_LAWS after 4 turns (4 × 5 culture = 20 = cost)", () => {
    const state = makeState();
    const withResearch = produceNextState(state, {
      type: "SET_RESEARCH", tree: "culture", nodeId: "CODE_OF_LAWS",
    });
    const result = advanceTurns(withResearch, 4);

    expect(result.players[0].cultureProgress?.unlockedNodes).toContain("CODE_OF_LAWS");
    expect(result.players[0].cultureProgress?.activeResearch).toBeNull();
  });

  it("unlocks CRAFTSMANSHIP and grants DISCIPLINE policy card", () => {
    const state  = makeState();
    const withCOL = produceNextState(state, {
      type: "SET_RESEARCH", tree: "culture", nodeId: "CODE_OF_LAWS",
    });
    const colDone = advanceTurns(withCOL, 4);

    const withCraft = produceNextState(colDone, {
      type: "SET_RESEARCH", tree: "culture", nodeId: "CRAFTSMANSHIP",
    });
    const result = advanceTurns(withCraft, 8);

    expect(result.players[0].cultureProgress?.unlockedNodes).toContain("CRAFTSMANSHIP");
    expect(result.players[0].unlockedCards).toContain("DISCIPLINE");
  });

  it("snapshot: culture progression state after CRAFTSMANSHIP", () => {
    const state   = makeState();
    const withCOL = produceNextState(state, { type: "SET_RESEARCH", tree: "culture", nodeId: "CODE_OF_LAWS" });
    const colDone = advanceTurns(withCOL, 4);
    const withCraft = produceNextState(colDone, { type: "SET_RESEARCH", tree: "culture", nodeId: "CRAFTSMANSHIP" });
    const result  = advanceTurns(withCraft, 8);

    expect({
      unlockedNodes:  result.players[0].cultureProgress?.unlockedNodes,
      activeResearch: result.players[0].cultureProgress?.activeResearch,
      unlockedCards:  result.players[0].unlockedCards,
    }).toMatchSnapshot();
  });

  it("Science and Culture trees progress independently on the same turn", () => {
    const state = makeState();
    const withBoth = [
      { type: "SET_RESEARCH" as const, tree: "science" as const, nodeId: "MINING" },
      { type: "SET_RESEARCH" as const, tree: "culture" as const, nodeId: "CODE_OF_LAWS" },
    ].reduce((s, cmd) => produceNextState(s, cmd), state);

    // 4 turns at 7 sci/turn:  MINING (cost 30) → 28 pts, NOT yet done.
    // 4 turns at 5 cul/turn:  CODE_OF_LAWS (cost 20) → 20 pts, DONE.
    const result = advanceTurns(withBoth, 4);

    expect(result.players[0].scienceProgress?.unlockedNodes).not.toContain("MINING");
    expect(result.players[0].scienceProgress?.accumulatedProgress["MINING"]).toBe(28);
    expect(result.players[0].cultureProgress?.unlockedNodes).toContain("CODE_OF_LAWS");
  });
});

// ─── 5. Eureka instant completion ─────────────────────────────────────────────
//
// URBANIZATION Eureka fires on CITY_FOUNDED → +40% of POTTERY cost = floor(0.4 × 20) = 8 points.
// If accumulated >= 13 before the Eureka fires → 13 + 8 = 21 >= 20 → instant unlock.

describe("Eureka → instant research completion", () => {
  it("CITY_FOUNDED instantly completes POTTERY when accumulated is already 13/20", () => {
    // Pre-seed: 13 points accumulated toward POTTERY (cost 20)
    const progress: ResearchProgress = {
      unlockedNodes:       [],
      activeResearch:      "POTTERY",
      accumulatedProgress: { POTTERY: 13 },
    };
    const state  = makeState({ scienceProgress: progress });
    const event: GameEvent = { type: "CITY_FOUNDED", playerId: "p1", cityId: "c1" };
    const result = dispatch(event, state);

    // Eureka boost: floor(0.40 × 20) = 8 → 13 + 8 = 21 >= 20 → unlock
    expect(result.players[0].scienceProgress?.unlockedNodes).toContain("POTTERY");
    expect(result.players[0].scienceProgress?.activeResearch).toBeNull();
    expect(result.players[0].unlockedEurekas).toContain("URBANIZATION");
  });

  it("Eureka boost is stored without completion when accumulated is 0/20 (8 < 20)", () => {
    const state  = makeState(); // scienceProgress = EMPTY
    const event: GameEvent = { type: "CITY_FOUNDED", playerId: "p1", cityId: "c1" };
    const result = dispatch(event, state);

    // boost = 8, stored but not enough to unlock
    expect(result.players[0].scienceProgress?.unlockedNodes).not.toContain("POTTERY");
    expect(result.players[0].scienceProgress?.accumulatedProgress["POTTERY"]).toBe(8);
    expect(result.players[0].unlockedEurekas).toContain("URBANIZATION");
  });

  it("Eureka boost applied to non-active research is still stored correctly", () => {
    // Player is researching MINING, but POTTERY boost fires from CITY_FOUNDED
    const progress: ResearchProgress = {
      unlockedNodes:       [],
      activeResearch:      "MINING",
      accumulatedProgress: {},
    };
    const state  = makeState({ scienceProgress: progress });
    const event: GameEvent = { type: "CITY_FOUNDED", playerId: "p1", cityId: "c1" };
    const result = dispatch(event, state);

    // MINING research is unchanged; POTTERY gets 8 points in reserve
    expect(result.players[0].scienceProgress?.activeResearch).toBe("MINING");
    expect(result.players[0].scienceProgress?.accumulatedProgress["POTTERY"]).toBe(8);
    expect(result.players[0].scienceProgress?.accumulatedProgress["MINING"]).toBeUndefined();
  });

  it("TILE_IMPROVED quarry fires MASONRY Eureka and stores 40% of MASONRY cost", () => {
    // MASONRY cost = 35, boost = floor(0.40 × 35) = 14
    const state  = makeState();
    const event: GameEvent = {
      type: "TILE_IMPROVED", playerId: "p1", improvementType: "quarry", hexId: "0,0",
    };
    const result = dispatch(event, state);

    expect(result.players[0].scienceProgress?.accumulatedProgress["MASONRY"]).toBe(14);
    expect(result.players[0].unlockedEurekas).toContain("MASONRY");
  });

  it("Eureka is idempotent — second CITY_FOUNDED does not double-boost POTTERY", () => {
    const state   = makeState();
    const event: GameEvent = { type: "CITY_FOUNDED", playerId: "p1", cityId: "c1" };
    const once    = dispatch(event, state);
    const twice   = dispatch(event, once);

    // First Eureka: 8 points. Second CITY_FOUNDED Eureka: no-op (already awarded)
    expect(twice.players[0].scienceProgress?.accumulatedProgress["POTTERY"]).toBe(8);
    expect(twice.players[0].unlockedEurekas.filter((e) => e === "URBANIZATION")).toHaveLength(1);
  });
});

// ─── 6. Global era tracker ────────────────────────────────────────────────────

describe("Global era tracker", () => {
  it("starts in the Ancient era", () => {
    expect(makeState().era).toBe("ANCIENT");
  });

  it("advances the global era to Classical after enough Ancient techs are unlocked", () => {
    const progress: ResearchProgress = {
      unlockedNodes: ["POTTERY", "MINING", "ANIMAL_HUSBANDRY"],
      activeResearch: null,
      accumulatedProgress: {},
    };
    const state = makeState({ scienceProgress: progress });

    const result = runProgressionSystem(state);

    expect(result.era).toBe("CLASSICAL");
    expect(result.log.at(-1)).toMatch(/Classical Era/i);
  });

  it("does not advance the global era when the current-era unlock threshold is not met", () => {
    const progress: ResearchProgress = {
      unlockedNodes: ["POTTERY", "MINING"],
      activeResearch: null,
      accumulatedProgress: {},
    };
    const state = makeState({ scienceProgress: progress });

    const result = runProgressionSystem(state);

    expect(result.era).toBe("ANCIENT");
  });
});

// ─── 7. Immutability ──────────────────────────────────────────────────────────

describe("Immutability — state is never mutated", () => {
  it("SET_RESEARCH does not mutate the input state", () => {
    const state    = makeState();
    const original = state.players[0].scienceProgress;

    produceNextState(state, { type: "SET_RESEARCH", tree: "science", nodeId: "MINING" });

    expect(state.players[0].scienceProgress).toBe(original);
    expect(state.players[0].scienceProgress?.activeResearch).toBeNull();
  });

  it("END_TURN progression does not mutate the input state", () => {
    const base = makeState();
    const withResearch = produceNextState(base, {
      type: "SET_RESEARCH", tree: "science", nodeId: "MINING",
    });
    const originalProgress = withResearch.players[0].scienceProgress;

    advanceTurns(withResearch, 3);

    expect(withResearch.players[0].scienceProgress).toBe(originalProgress);
    expect(withResearch.players[0].scienceProgress?.accumulatedProgress).toEqual({});
  });
});
