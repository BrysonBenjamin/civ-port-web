/**
 * @file tests/grievanceEraScore.test.ts
 * Sprint 5.2 — Grievance Ledger & Era Score (ADR-018)
 *
 * Test strategy:
 *   Grievance Decay
 *   1.  runGrievanceDecaySystem — reduces grievances by GRIEVANCE_DECAY_PER_TURN
 *   2.  runGrievanceDecaySystem — multiple aggressors all decay independently
 *   3.  runGrievanceDecaySystem — entries at exactly DECAY floored to 0 are removed
 *   4.  runGrievanceDecaySystem — entries decay below 0 are removed
 *   5.  runGrievanceDecaySystem — empty grievances map remains empty
 *   6.  runGrievanceDecaySystem — only active player grievances are decayed
 *   7.  runGrievanceDecaySystem — inactive player grievances not changed
 *
 *   DECLARE_WAR action + WAR_DECLARED listener
 *   8.  DeclareWarAction — validate rejects self-target
 *   9.  DeclareWarAction — validate rejects unknown target
 *   10. DeclareWarAction — validate accepts valid target
 *   11. Surprise war adds SURPRISE_WAR_GRIEVANCES to victim
 *   12. Formal war adds FORMAL_WAR_GRIEVANCES to victim
 *   13. WAR_DECLARED accumulates on existing grievances (additive)
 *   14. Aggressor's own grievances not changed by declaration
 *   15. State immutability — original state unchanged after dispatch
 *
 *   Era Score — event bus listeners
 *   16. MET_NEW_CIV dispatch → eraScore +3
 *   17. CAMP_CLEARED dispatch → eraScore +3
 *   18. UNIQUE_UNIT_BUILT dispatch → eraScore +5
 *   19. CITY_FOUNDED (FIRST_CITY) dispatch → eraScore +3
 *   20. Non-repeatable: FIRST_CONTACT awarded only once even if event fires twice
 *   21. Non-repeatable: FIRST_CITY awarded only once
 *   22. Repeatable: CAMP_CLEARED awards +3 every time it fires
 *   23. historicMoments records non-repeatable IDs
 *   24. historicMoments not updated for repeatable moments
 *   25. eraScore accumulates across multiple events
 *   26. Listener skips unknown playerId gracefully
 *   27. Log entry added for historic moment award
 *
 *   Era Advancement (inside runGrievanceDecaySystem)
 *   28. era advances when eraScore >= ERA_THRESHOLDS[era].normal
 *   29. era does NOT advance when eraScore < threshold
 *   30. eraScore resets to 0 on era advancement
 *   31. era 0 threshold values match spec (normal=8, golden=13)
 *
 *   ERA_THRESHOLDS constant correctness
 *   32. ERA_THRESHOLDS[0] = { normal: 8, golden: 13 }
 *   33. ERA_THRESHOLDS[1] = { normal: 12, golden: 19 }
 *
 *   Immutability / PRNG
 *   34. runGrievanceDecaySystem does not mutate input state
 *   35. randomSeed unchanged after grievance decay
 */

import { beforeEach, afterEach, describe, it, expect } from "vitest";
import { setupEventBus } from "../src/events/setup";
import { reset, dispatch } from "../src/events/bus";
import { runGrievanceDecaySystem } from "../src/systems/diplomacy/grievanceSystem";
import { HISTORIC_MOMENT_BLUEPRINTS } from "../src/systems/diplomacy/eraScoreListener";
import { DeclareWarAction } from "../src/actions/handlers/declareWar";
import {
  GRIEVANCE_DECAY_PER_TURN,
  SURPRISE_WAR_GRIEVANCES,
  FORMAL_WAR_GRIEVANCES,
  ERA_THRESHOLDS,
} from "../src/constants";
import type { GameState, Player, City, Tile } from "../src/types";
import { EMPTY_RESEARCH_PROGRESS } from "../src/systems/progression/progressionTypes";

// ─── Bus lifecycle ────────────────────────────────────────────────────────────

beforeEach(() => setupEventBus());
afterEach(()  => reset());

// ─── Fixture factories ────────────────────────────────────────────────────────

function makePlayer(id = "p1", extras: Partial<Player> = {}): Player {
  return {
    player_id:           id,
    name:                id === "p1" ? "Player 1" : "Player 2",
    color:               "#000",
    isHuman:             true,
    treasury:            { matter: 50, energy: 0, data: 0, credits: 0 },
    visibility:          {},
    techUnlocks:         {},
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

function makeTile(hexId: string): Tile {
  return {
    hex_id:      hexId,
    coord:       { q: 0, r: 0 },
    baseTerrain: "plains",
    feature:     "none",
    yields:      { matter: 2, energy: 0, data: 0, credits: 0 },
    ownerId:     null,
    improvement: null,
    unitIds:     [],
    cityId:      null,
  };
}

function makeCity(id: string, ownerId: string, position = "0,0"): City {
  return {
    city_id:          id,
    owner_id:         ownerId,
    name:             id,
    position,
    population:       2,
    housing:          5,
    production_queue: [],
    territory:        [position],
    buildings:        [],
    districtIds:      [],
  };
}

function makeState(
  players: Player[],
  extras: Partial<GameState> = {},
): GameState {
  return {
    turn:              1,
    activePlayerIndex: 0,
    phase:             "playing",
    era:               "ANCIENT",
    players,
    religions:         {},
    map:               { "0,0": makeTile("0,0") },
    units:             [],
    cities:            [],
    districts:         [],
    unitSlots:         {},
    mapSize:           { width: 10, height: 10 },
    actionHistory:     [],
    globalModifiers:   {},
    activeModifiers:   [],
    log:               [],
    randomSeed:        42,
    ...extras,
  };
}

// ─── 1. Grievance decay — basic reduction ────────────────────────────────────

describe("runGrievanceDecaySystem — decay", () => {
  it("reduces a single grievance entry by GRIEVANCE_DECAY_PER_TURN", () => {
    const p1 = makePlayer("p1", { grievances: { p2: 80 } });
    const state = makeState([p1, makePlayer("p2")]);

    const next = runGrievanceDecaySystem(state);
    const remaining = next.players[0].grievances?.["p2"];
    expect(remaining).toBe(80 - GRIEVANCE_DECAY_PER_TURN);
  });

  it("decays multiple aggressors independently", () => {
    const p1 = makePlayer("p1", { grievances: { p2: 60, p3: 30 } });
    const state = makeState([p1, makePlayer("p2"), makePlayer("p3")]);

    const next = runGrievanceDecaySystem(state);
    expect(next.players[0].grievances?.["p2"]).toBe(60 - GRIEVANCE_DECAY_PER_TURN);
    expect(next.players[0].grievances?.["p3"]).toBe(30 - GRIEVANCE_DECAY_PER_TURN);
  });

  it("removes entry when grievance decays to exactly 0 (value = DECAY)", () => {
    const p1 = makePlayer("p1", { grievances: { p2: GRIEVANCE_DECAY_PER_TURN } });
    const state = makeState([p1, makePlayer("p2")]);

    const next = runGrievanceDecaySystem(state);
    expect(next.players[0].grievances?.["p2"]).toBeUndefined();
  });

  it("removes entry when grievance would go below 0", () => {
    const p1 = makePlayer("p1", { grievances: { p2: 5 } });
    const state = makeState([p1, makePlayer("p2")]);

    const next = runGrievanceDecaySystem(state);
    expect(next.players[0].grievances?.["p2"]).toBeUndefined();
  });

  it("keeps empty grievances map empty", () => {
    const p1 = makePlayer("p1", { grievances: {} });
    const state = makeState([p1]);

    const next = runGrievanceDecaySystem(state);
    expect(next.players[0].grievances).toEqual({});
  });

  it("handles absent grievances field (≡ empty map)", () => {
    const p1 = makePlayer("p1");    // no grievances property
    const state = makeState([p1]);

    const next = runGrievanceDecaySystem(state);
    expect(next.players[0].grievances).toEqual({});
  });

  it("only decays active player grievances", () => {
    const p1 = makePlayer("p1", { grievances: { p2: 50 } });
    const p2 = makePlayer("p2", { grievances: { p1: 100 } });
    const state = makeState([p1, p2]); // p1 is active (index 0)

    const next = runGrievanceDecaySystem(state);
    // p1 (active): decayed
    expect(next.players[0].grievances?.["p2"]).toBe(50 - GRIEVANCE_DECAY_PER_TURN);
    // p2 (inactive): unchanged
    expect(next.players[1].grievances?.["p1"]).toBe(100);
  });
});

// ─── 8–14. DECLARE_WAR action ─────────────────────────────────────────────────

describe("DeclareWarAction — validation", () => {
  it("rejects declaration against self", () => {
    const p1 = makePlayer("p1");
    const state = makeState([p1]);

    const result = DeclareWarAction.validate(
      { type: "DECLARE_WAR", targetPlayerId: "p1", warType: "SURPRISE" },
      state,
    );
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.reason).toMatch(/yourself/i);
  });

  it("rejects declaration against unknown player", () => {
    const p1 = makePlayer("p1");
    const state = makeState([p1]);

    const result = DeclareWarAction.validate(
      { type: "DECLARE_WAR", targetPlayerId: "unknown", warType: "FORMAL" },
      state,
    );
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.reason).toMatch(/does not exist/i);
  });

  it("accepts valid declaration against existing target", () => {
    const state = makeState([makePlayer("p1"), makePlayer("p2")]);

    const result = DeclareWarAction.validate(
      { type: "DECLARE_WAR", targetPlayerId: "p2", warType: "SURPRISE" },
      state,
    );
    expect(result.valid).toBe(true);
  });
});

describe("DeclareWarAction — perform (WAR_DECLARED listener)", () => {
  it("surprise war adds SURPRISE_WAR_GRIEVANCES to victim", () => {
    const state = makeState([makePlayer("p1"), makePlayer("p2")]);

    const next = DeclareWarAction.perform(
      { type: "DECLARE_WAR", targetPlayerId: "p2", warType: "SURPRISE" },
      state,
    );

    const victim = next.players.find((p) => p.player_id === "p2")!;
    expect(victim.grievances?.["p1"]).toBe(SURPRISE_WAR_GRIEVANCES);
  });

  it("formal war adds FORMAL_WAR_GRIEVANCES to victim", () => {
    const state = makeState([makePlayer("p1"), makePlayer("p2")]);

    const next = DeclareWarAction.perform(
      { type: "DECLARE_WAR", targetPlayerId: "p2", warType: "FORMAL" },
      state,
    );

    const victim = next.players.find((p) => p.player_id === "p2")!;
    expect(victim.grievances?.["p1"]).toBe(FORMAL_WAR_GRIEVANCES);
  });

  it("stacks on existing grievances (additive)", () => {
    const p2 = makePlayer("p2", { grievances: { p1: 50 } });
    const state = makeState([makePlayer("p1"), p2]);

    const next = DeclareWarAction.perform(
      { type: "DECLARE_WAR", targetPlayerId: "p2", warType: "SURPRISE" },
      state,
    );

    const victim = next.players.find((p) => p.player_id === "p2")!;
    expect(victim.grievances?.["p1"]).toBe(50 + SURPRISE_WAR_GRIEVANCES);
  });

  it("aggressor's grievances are unaffected", () => {
    const p1 = makePlayer("p1", { grievances: { p3: 20 } });
    const state = makeState([p1, makePlayer("p2")]);

    const next = DeclareWarAction.perform(
      { type: "DECLARE_WAR", targetPlayerId: "p2", warType: "SURPRISE" },
      state,
    );

    const aggressor = next.players.find((p) => p.player_id === "p1")!;
    expect(aggressor.grievances?.["p3"]).toBe(20);
    expect(aggressor.grievances?.["p2"]).toBeUndefined();
  });

  it("original state is not mutated after dispatch", () => {
    const state = makeState([makePlayer("p1"), makePlayer("p2")]);
    const originalVictimGrievances =
      state.players.find((p) => p.player_id === "p2")?.grievances;

    DeclareWarAction.perform(
      { type: "DECLARE_WAR", targetPlayerId: "p2", warType: "SURPRISE" },
      state,
    );

    const currentVictim = state.players.find((p) => p.player_id === "p2")!;
    // If grievances was absent before, it should still be absent (undefined), not {}
    expect(currentVictim.grievances).toEqual(originalVictimGrievances);
  });
});

// ─── 16–27. Era Score listeners ───────────────────────────────────────────────

describe("Era Score — event bus listeners", () => {
  function stateWithPlayer(extras: Partial<Player> = {}): GameState {
    return makeState([makePlayer("p1", extras), makePlayer("p2")]);
  }

  it("MET_NEW_CIV grants +3 era score", () => {
    const state = stateWithPlayer();
    const next = dispatch(
      { type: "MET_NEW_CIV", playerId: "p1", metPlayerId: "p2" },
      state,
    );
    expect(next.players[0].eraScore).toBe(3);
  });

  it("CAMP_CLEARED grants +3 era score", () => {
    const state = stateWithPlayer();
    const next = dispatch(
      { type: "CAMP_CLEARED", playerId: "p1", hexId: "3,3" },
      state,
    );
    expect(next.players[0].eraScore).toBe(3);
  });

  it("UNIQUE_UNIT_BUILT grants +5 era score", () => {
    const state = stateWithPlayer();
    const next = dispatch(
      { type: "UNIQUE_UNIT_BUILT", playerId: "p1", unitTypeId: "LEGION" },
      state,
    );
    expect(next.players[0].eraScore).toBe(5);
  });

  it("CITY_FOUNDED grants +3 era score (FIRST_CITY moment)", () => {
    const state = stateWithPlayer();
    const next = dispatch(
      { type: "CITY_FOUNDED", playerId: "p1", cityId: "city-1" },
      state,
    );
    expect(next.players[0].eraScore).toBe(3);
  });

  it("non-repeatable FIRST_CONTACT: eraScore +3 only on first MET_NEW_CIV", () => {
    const state = stateWithPlayer();

    const after1 = dispatch(
      { type: "MET_NEW_CIV", playerId: "p1", metPlayerId: "p2" },
      state,
    );
    const after2 = dispatch(
      { type: "MET_NEW_CIV", playerId: "p1", metPlayerId: "p3" },
      after1,
    );

    // Blueprint is non-repeatable: FIRST_CONTACT already in historicMoments after first dispatch
    expect(after2.players[0].eraScore).toBe(3);   // no additional +3
  });

  it("non-repeatable FIRST_CITY: eraScore +3 only on first CITY_FOUNDED", () => {
    const state = stateWithPlayer();

    const after1 = dispatch(
      { type: "CITY_FOUNDED", playerId: "p1", cityId: "city-1" },
      state,
    );
    const after2 = dispatch(
      { type: "CITY_FOUNDED", playerId: "p1", cityId: "city-2" },
      after1,
    );

    expect(after2.players[0].eraScore).toBe(3);   // awarded only once
  });

  it("repeatable CAMP_CLEARED: +3 awarded every time", () => {
    const state = stateWithPlayer();

    const after1 = dispatch(
      { type: "CAMP_CLEARED", playerId: "p1", hexId: "1,1" },
      state,
    );
    const after2 = dispatch(
      { type: "CAMP_CLEARED", playerId: "p1", hexId: "2,2" },
      after1,
    );
    const after3 = dispatch(
      { type: "CAMP_CLEARED", playerId: "p1", hexId: "3,3" },
      after2,
    );

    expect(after3.players[0].eraScore).toBe(9);   // 3 × 3
  });

  it("historicMoments records non-repeatable IDs after award", () => {
    const state = stateWithPlayer();
    const next = dispatch(
      { type: "MET_NEW_CIV", playerId: "p1", metPlayerId: "p2" },
      state,
    );
    expect(next.players[0].historicMoments).toContain("FIRST_CONTACT");
  });

  it("historicMoments not updated for repeatable moments (CAMP_CLEARED)", () => {
    const state = stateWithPlayer();
    const next = dispatch(
      { type: "CAMP_CLEARED", playerId: "p1", hexId: "5,5" },
      state,
    );
    // CAMP_CLEARED is repeatable — its id should NOT be pushed into historicMoments
    expect(next.players[0].historicMoments ?? []).not.toContain("CAMP_CLEARED");
  });

  it("eraScore accumulates across multiple distinct events", () => {
    const state = stateWithPlayer();

    const s1 = dispatch(
      { type: "MET_NEW_CIV",      playerId: "p1", metPlayerId: "p2" },  // +3
      state,
    );
    const s2 = dispatch(
      { type: "CAMP_CLEARED",     playerId: "p1", hexId: "1,1" },        // +3
      s1,
    );
    const s3 = dispatch(
      { type: "UNIQUE_UNIT_BUILT", playerId: "p1", unitTypeId: "LEGION" }, // +5
      s2,
    );

    expect(s3.players[0].eraScore).toBe(11);  // 3 + 3 + 5
  });

  it("listener skips gracefully for unknown playerId", () => {
    const state = stateWithPlayer();
    // Dispatching with a playerId that isn't in state.players should not throw
    expect(() =>
      dispatch(
        { type: "CAMP_CLEARED", playerId: "ghost-player", hexId: "0,0" },
        state,
      )
    ).not.toThrow();
  });

  it("log entry is added for historic moment award", () => {
    const state = stateWithPlayer({ log: [] } as unknown as Partial<Player>);
    const stateWithLog = { ...state, log: [] };
    const next = dispatch(
      { type: "MET_NEW_CIV", playerId: "p1", metPlayerId: "p2" },
      stateWithLog,
    );
    expect(next.log.some((line) => line.includes("First Contact"))).toBe(true);
  });
});

// ─── 28–31. Era advancement ───────────────────────────────────────────────────

describe("Era advancement inside runGrievanceDecaySystem", () => {
  it("era advances when eraScore reaches the normal threshold", () => {
    const threshold = ERA_THRESHOLDS[0].normal;  // 8
    const p1 = makePlayer("p1", { eraScore: threshold, currentEra: 0 });
    const state = makeState([p1]);

    const next = runGrievanceDecaySystem(state);
    expect(next.players[0].currentEra).toBe(1);
  });

  it("era does NOT advance when eraScore is below threshold", () => {
    const threshold = ERA_THRESHOLDS[0].normal;  // 8
    const p1 = makePlayer("p1", { eraScore: threshold - 1, currentEra: 0 });
    const state = makeState([p1]);

    const next = runGrievanceDecaySystem(state);
    expect(next.players[0].currentEra).toBe(0);
  });

  it("eraScore resets to 0 on era advancement", () => {
    const threshold = ERA_THRESHOLDS[0].normal;
    const p1 = makePlayer("p1", { eraScore: threshold, currentEra: 0 });
    const state = makeState([p1]);

    const next = runGrievanceDecaySystem(state);
    expect(next.players[0].eraScore).toBe(0);
  });

  it("absent currentEra treated as 0 (Ancient era)", () => {
    const threshold = ERA_THRESHOLDS[0].normal;
    const p1 = makePlayer("p1", { eraScore: threshold });  // no currentEra
    const state = makeState([p1]);

    const next = runGrievanceDecaySystem(state);
    expect(next.players[0].currentEra).toBe(1);
  });
});

// ─── 32–33. ERA_THRESHOLDS constant ──────────────────────────────────────────

describe("ERA_THRESHOLDS constant", () => {
  it("era 0 (Ancient) has normal=8, golden=13", () => {
    expect(ERA_THRESHOLDS[0]).toEqual({ normal: 8, golden: 13 });
  });

  it("era 1 (Classical) has normal=12, golden=19", () => {
    expect(ERA_THRESHOLDS[1]).toEqual({ normal: 12, golden: 19 });
  });
});

// ─── 34–35. Immutability & PRNG ───────────────────────────────────────────────

describe("Immutability & PRNG", () => {
  it("runGrievanceDecaySystem does not mutate input state", () => {
    const p1 = makePlayer("p1", { grievances: { p2: 100 } });
    const state = makeState([p1, makePlayer("p2")]);
    const originalGrievances = { ...state.players[0].grievances };

    runGrievanceDecaySystem(state);

    expect(state.players[0].grievances).toEqual(originalGrievances);
  });

  it("randomSeed unchanged after grievance decay", () => {
    const p1 = makePlayer("p1", { grievances: { p2: 50 } });
    const state = makeState([p1, makePlayer("p2")]);

    const next = runGrievanceDecaySystem(state);
    expect(next.randomSeed).toBe(state.randomSeed);
  });
});

// ─── HISTORIC_MOMENT_BLUEPRINTS sanity ────────────────────────────────────────

describe("HISTORIC_MOMENT_BLUEPRINTS structure", () => {
  it("all blueprints have required fields", () => {
    for (const bp of HISTORIC_MOMENT_BLUEPRINTS) {
      expect(typeof bp.id).toBe("string");
      expect(typeof bp.name).toBe("string");
      expect(typeof bp.triggerEvent).toBe("string");
      expect(typeof bp.eraScore).toBe("number");
      expect(bp.eraScore).toBeGreaterThan(0);
      expect(typeof bp.repeatable).toBe("boolean");
    }
  });

  it("CAMP_CLEARED blueprint is repeatable", () => {
    const bp = HISTORIC_MOMENT_BLUEPRINTS.find((b) => b.id === "CAMP_CLEARED");
    expect(bp?.repeatable).toBe(true);
  });

  it("FIRST_CONTACT blueprint is non-repeatable", () => {
    const bp = HISTORIC_MOMENT_BLUEPRINTS.find((b) => b.id === "FIRST_CONTACT");
    expect(bp?.repeatable).toBe(false);
  });

  it("UNIQUE_UNIT_BUILT blueprint awards 5 era score", () => {
    const bp = HISTORIC_MOMENT_BLUEPRINTS.find((b) => b.id === "UNIQUE_UNIT_BUILT");
    expect(bp?.eraScore).toBe(5);
  });
});
