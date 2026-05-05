/**
 * @file tests/swapPolicies.test.ts
 * Sprint 2.2 — Governments & Policy Card Slots (ADR-012)
 *
 * Tests the full SWAP_POLICIES pipeline:
 *   - Failure: wrong slot type (Economic card in Military slot)
 *   - Failure: unlocked card constraint
 *   - Failure: exceeds frame capacity
 *   - Success: valid swap → slottedCards updated + modifiers mounted
 *   - Success: re-swap → old modifiers unmounted, new ones mounted
 *   - Success: wildcard slot accepts any card type
 *   - Immutability: original state is never mutated
 */

import { describe, it, expect } from "vitest";
import { SwapPoliciesAction } from "../src/actions/handlers/swapPolicies";
import { getDerivedStat } from "../src/modifiers/resolver";
import type { GameState, City, Player } from "../src/types";
import type { ActiveGovernment } from "../src/types/government";

// ─── State factory ────────────────────────────────────────────────────────────

function makeCity(id: string, ownerId: string): City {
  return {
    city_id: id,
    owner_id: ownerId,
    name: id,
    position: "0,0",
    population: 3,
    housing: 5,
    production_queue: [],
    territory: ["0,0"],
    buildings: [],
    districtIds: [],
  };
}

function makePlayer(id: string, overrides: Partial<Player> = {}): Player {
  const gov: ActiveGovernment = {
    frameId: "CHIEFDOM",
    slottedCards: [],
  };
  return {
    player_id: id,
    name: id,
    color: "#000",
    isHuman: true,
    treasury: { matter: 0, energy: 0, data: 0, credits: 0 },
    visibility: {},
    techUnlocks: {},
    diplomaticRelations: {},
    unlockedCards: [
      "DISCIPLINE",
      "MARKET_ECONOMY",
      "GOD_KING",
      "WARS_OF_RELIGION",
      "TRADE_CONFEDERATION",
      "DIPLOMATIC_LEAGUE",
    ],
    activeGovernment: gov,
    unlockedEurekas: [],
    ...overrides,
  };
}

function makeState(players: Player[], cities: City[] = []): GameState {
  return {
    turn: 1,
    activePlayerIndex: 0,
    phase: "playing",
    era: "ANCIENT",
    players,
    religions: {},
    map: {},
    units: [],
    cities,
    districts: [],
    unitSlots: {},
    mapSize: { width: 1, height: 1 },
    actionHistory: [],
    globalModifiers: {},
    activeModifiers: [],
    log: [],
    randomSeed: 0,
  };
}

// ─── Failure paths ────────────────────────────────────────────────────────────

describe("SWAP_POLICIES — failure paths", () => {
  it("rejects placing an ECONOMIC card in a MILITARY slot", () => {
    const state = makeState([makePlayer("p1")], [makeCity("city-1", "p1")]);
    const result = SwapPoliciesAction.validate(state, {
      type: "SWAP_POLICIES",
      playerId: "p1",
      slottedCards: [{ slot: "MILITARY", cardId: "MARKET_ECONOMY" }],
    });
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.reason).toMatch(/ECONOMIC.*MILITARY|cannot place/i);
    }
  });

  it("rejects placing a MILITARY card in an ECONOMIC slot", () => {
    const state = makeState([makePlayer("p1")]);
    const result = SwapPoliciesAction.validate(state, {
      type: "SWAP_POLICIES",
      playerId: "p1",
      slottedCards: [{ slot: "ECONOMIC", cardId: "DISCIPLINE" }],
    });
    expect(result.valid).toBe(false);
  });

  it("rejects a card the player has not unlocked", () => {
    const player = makePlayer("p1", { unlockedCards: ["DISCIPLINE"] });
    const state = makeState([player]);
    const result = SwapPoliciesAction.validate(state, {
      type: "SWAP_POLICIES",
      playerId: "p1",
      slottedCards: [{ slot: "ECONOMIC", cardId: "MARKET_ECONOMY" }],
    });
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.reason).toMatch(/unlocked/i);
    }
  });

  it("rejects exceeding the frame's slot capacity (Chiefdom has 1 MILITARY)", () => {
    const state = makeState([makePlayer("p1")]);
    const result = SwapPoliciesAction.validate(state, {
      type: "SWAP_POLICIES",
      playerId: "p1",
      slottedCards: [
        { slot: "MILITARY", cardId: "DISCIPLINE" },
        { slot: "MILITARY", cardId: "WARS_OF_RELIGION" },
      ],
    });
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.reason).toMatch(/too many MILITARY/i);
    }
  });

  it("rejects duplicate card IDs in the same configuration", () => {
    const state = makeState([makePlayer("p1")]);
    const result = SwapPoliciesAction.validate(state, {
      type: "SWAP_POLICIES",
      playerId: "p1",
      slottedCards: [
        { slot: "MILITARY", cardId: "DISCIPLINE" },
        { slot: "WILDCARD", cardId: "DISCIPLINE" },
      ],
    });
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.reason).toMatch(/duplicate/i);
    }
  });

  it("does not mutate state on a rejected action (state unchanged)", () => {
    const state = makeState([makePlayer("p1")], [makeCity("city-1", "p1")]);
    const originalModifiers = state.activeModifiers;
    SwapPoliciesAction.validate(state, {
      type: "SWAP_POLICIES",
      playerId: "p1",
      slottedCards: [{ slot: "MILITARY", cardId: "MARKET_ECONOMY" }],
    });
    // validate() must never touch state
    expect(state.activeModifiers).toBe(originalModifiers);
  });
});

// ─── Success path ─────────────────────────────────────────────────────────────

describe("SWAP_POLICIES — success path", () => {
  it("slots a valid ECONOMIC card and records it in slottedCards", () => {
    const state = makeState([makePlayer("p1")], [makeCity("city-1", "p1")]);
    const newState = SwapPoliciesAction.perform(state, {
      type: "SWAP_POLICIES",
      playerId: "p1",
      slottedCards: [{ slot: "ECONOMIC", cardId: "MARKET_ECONOMY" }],
    });

    const player = newState.players.find((p) => p.player_id === "p1")!;
    expect(player.activeGovernment!.slottedCards).toEqual([
      { slot: "ECONOMIC", cardId: "MARKET_ECONOMY" },
    ]);
  });

  it("mounts MARKET_ECONOMY (+10% credits) — city derived stat increases", () => {
    const state = makeState([makePlayer("p1")], [makeCity("city-1", "p1")]);
    const newState = SwapPoliciesAction.perform(state, {
      type: "SWAP_POLICIES",
      playerId: "p1",
      slottedCards: [{ slot: "ECONOMIC", cardId: "MARKET_ECONOMY" }],
    });

    // MARKET_ECONOMY: +10% credits
    // base=10 → floor(10 * 1.10) = 11
    expect(getDerivedStat("city-1", "credits", 10, newState)).toBe(11);
    // Unrelated stat unchanged
    expect(getDerivedStat("city-1", "matter", 5, newState)).toBe(5);
  });

  it("mounts a multi-effect card (TRADE_CONFEDERATION) — both stats increase", () => {
    const state = makeState([makePlayer("p1")], [makeCity("city-1", "p1")]);
    const newState = SwapPoliciesAction.perform(state, {
      type: "SWAP_POLICIES",
      playerId: "p1",
      slottedCards: [{ slot: "ECONOMIC", cardId: "TRADE_CONFEDERATION" }],
    });
    // +3 credits flat, +1 matter flat
    expect(getDerivedStat("city-1", "credits", 0, newState)).toBe(3);
    expect(getDerivedStat("city-1", "matter",  0, newState)).toBe(1);
  });

  it("wildcard slot accepts a WILDCARD card (GOD_KING)", () => {
    const state = makeState([makePlayer("p1")], [makeCity("city-1", "p1")]);
    const validation = SwapPoliciesAction.validate(state, {
      type: "SWAP_POLICIES",
      playerId: "p1",
      slottedCards: [{ slot: "WILDCARD", cardId: "GOD_KING" }],
    });
    expect(validation.valid).toBe(true);

    const newState = SwapPoliciesAction.perform(state, {
      type: "SWAP_POLICIES",
      playerId: "p1",
      slottedCards: [{ slot: "WILDCARD", cardId: "GOD_KING" }],
    });
    // GOD_KING: +2 matter, +1 credits
    expect(getDerivedStat("city-1", "matter",  0, newState)).toBe(2);
    expect(getDerivedStat("city-1", "credits", 0, newState)).toBe(1);
  });

  it("wildcard slot accepts a non-WILDCARD card (MILITARY card in WILDCARD slot)", () => {
    const state = makeState([makePlayer("p1")], [makeCity("city-1", "p1")]);
    const validation = SwapPoliciesAction.validate(state, {
      type: "SWAP_POLICIES",
      playerId: "p1",
      slottedCards: [{ slot: "WILDCARD", cardId: "DISCIPLINE" }],
    });
    expect(validation.valid).toBe(true);
  });

  it("slots a full Chiefdom configuration (1 MILITARY + 1 ECONOMIC + 1 WILDCARD)", () => {
    const state = makeState([makePlayer("p1")], [makeCity("city-1", "p1")]);
    const validation = SwapPoliciesAction.validate(state, {
      type: "SWAP_POLICIES",
      playerId: "p1",
      slottedCards: [
        { slot: "MILITARY",  cardId: "DISCIPLINE" },
        { slot: "ECONOMIC",  cardId: "MARKET_ECONOMY" },
        { slot: "WILDCARD",  cardId: "GOD_KING" },
      ],
    });
    expect(validation.valid).toBe(true);

    const newState = SwapPoliciesAction.perform(state, {
      type: "SWAP_POLICIES",
      playerId: "p1",
      slottedCards: [
        { slot: "MILITARY",  cardId: "DISCIPLINE" },
        { slot: "ECONOMIC",  cardId: "MARKET_ECONOMY" },
        { slot: "WILDCARD",  cardId: "GOD_KING" },
      ],
    });
    // credits: +10% from MARKET_ECONOMY + +1 flat from GOD_KING
    // base=10 → (10+1) * 1.10 = 12.1 → floor = 12
    expect(getDerivedStat("city-1", "credits", 10, newState)).toBe(12);
    // matter: +2 flat from GOD_KING only
    expect(getDerivedStat("city-1", "matter", 0, newState)).toBe(2);
  });
});

// ─── Re-swap: unmount old, mount new ─────────────────────────────────────────

describe("SWAP_POLICIES — re-swap lifecycle", () => {
  it("unmounts old card modifiers when the card is removed", () => {
    const state = makeState([makePlayer("p1")], [makeCity("city-1", "p1")]);

    // Slot MARKET_ECONOMY
    const state1 = SwapPoliciesAction.perform(state, {
      type: "SWAP_POLICIES",
      playerId: "p1",
      slottedCards: [{ slot: "ECONOMIC", cardId: "MARKET_ECONOMY" }],
    });
    expect(getDerivedStat("city-1", "credits", 10, state1)).toBe(11);

    // Swap to TRADE_CONFEDERATION (removes MARKET_ECONOMY)
    const state2 = SwapPoliciesAction.perform(state1, {
      type: "SWAP_POLICIES",
      playerId: "p1",
      slottedCards: [{ slot: "ECONOMIC", cardId: "TRADE_CONFEDERATION" }],
    });
    // TRADE_CONFEDERATION: +3 credits flat only (no % boost)
    // floor(10 + 3) * 1.0 = 13
    expect(getDerivedStat("city-1", "credits", 10, state2)).toBe(13);
  });

  it("does not accumulate duplicate modifiers across multiple swaps", () => {
    const state = makeState([makePlayer("p1")], [makeCity("city-1", "p1")]);

    let s = SwapPoliciesAction.perform(state, {
      type: "SWAP_POLICIES",
      playerId: "p1",
      slottedCards: [{ slot: "ECONOMIC", cardId: "MARKET_ECONOMY" }],
    });
    // Swap twice more with the same card
    s = SwapPoliciesAction.perform(s, {
      type: "SWAP_POLICIES",
      playerId: "p1",
      slottedCards: [{ slot: "ECONOMIC", cardId: "MARKET_ECONOMY" }],
    });
    s = SwapPoliciesAction.perform(s, {
      type: "SWAP_POLICIES",
      playerId: "p1",
      slottedCards: [{ slot: "ECONOMIC", cardId: "MARKET_ECONOMY" }],
    });
    // Still only one +10% bonus, not three
    // floor(10 * 1.10) = 11
    expect(getDerivedStat("city-1", "credits", 10, s)).toBe(11);
  });

  it("clearing all cards removes all policy modifiers", () => {
    const state = makeState([makePlayer("p1")], [makeCity("city-1", "p1")]);
    const state1 = SwapPoliciesAction.perform(state, {
      type: "SWAP_POLICIES",
      playerId: "p1",
      slottedCards: [{ slot: "ECONOMIC", cardId: "MARKET_ECONOMY" }],
    });

    const state2 = SwapPoliciesAction.perform(state1, {
      type: "SWAP_POLICIES",
      playerId: "p1",
      slottedCards: [],   // empty — remove all cards
    });
    // No modifiers active → stat equals base
    expect(getDerivedStat("city-1", "credits", 10, state2)).toBe(10);
    expect(state2.activeModifiers.filter((m) => m.id.startsWith("policy:p1:"))).toHaveLength(0);
  });
});

// ─── Immutability ─────────────────────────────────────────────────────────────

describe("immutability", () => {
  it("does not mutate the input state", () => {
    const state = makeState([makePlayer("p1")], [makeCity("city-1", "p1")]);
    const originalPlayers = state.players;
    const originalMods    = state.activeModifiers;

    SwapPoliciesAction.perform(state, {
      type: "SWAP_POLICIES",
      playerId: "p1",
      slottedCards: [{ slot: "ECONOMIC", cardId: "MARKET_ECONOMY" }],
    });

    expect(state.players).toBe(originalPlayers);
    expect(state.activeModifiers).toBe(originalMods);
  });
});
