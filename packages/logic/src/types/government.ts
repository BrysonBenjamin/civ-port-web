/**
 * @module types/government
 * @description Blueprint types and static dictionaries for the Government /
 * Policy Card system (Sprint 2.2, ADR-012).
 *
 * All types are JSON-serializable. Blueprint dictionaries (GOVERNMENT_FRAMES,
 * POLICY_CARDS) are static constants — they never live in GameState.
 */

import type { Effect, PolicyCardModifier } from "../modifiers/types";

// ─── Slot Types ───────────────────────────────────────────────────────────────

export type SlotType = "MILITARY" | "ECONOMIC" | "DIPLOMATIC" | "WILDCARD";

// ─── Government Frame Blueprint ───────────────────────────────────────────────

export interface GovernmentSlotConfig {
  readonly type:  SlotType;
  readonly count: number;
}

export interface GovernmentFrame {
  readonly id:    string;
  readonly name:  string;
  readonly slots: readonly GovernmentSlotConfig[];
}

// ─── Policy Card Blueprint ────────────────────────────────────────────────────

export interface PolicyCard {
  readonly card_id:   string;
  readonly name:      string;
  readonly slot_type: SlotType;
  readonly modifiers: readonly PolicyCardModifier[];
}

// ─── Active Government (on Player) ───────────────────────────────────────────

export interface SlottedCard {
  readonly slot:   SlotType;
  readonly cardId: string;
}

export interface ActiveGovernment {
  readonly frameId:      string;
  readonly slottedCards: readonly SlottedCard[];
}

// ─── Slot Compatibility ───────────────────────────────────────────────────────

/**
 * A card may occupy a slot if the slot type matches the card's slot_type,
 * or if the slot is WILDCARD (accepts any card type).
 */
export function isSlotCompatible(slot: SlotType, cardSlotType: SlotType): boolean {
  return slot === cardSlotType || slot === "WILDCARD";
}

// ─── Static Blueprints ────────────────────────────────────────────────────────

export const GOVERNMENT_FRAMES: Record<string, GovernmentFrame> = {
  CHIEFDOM: {
    id:    "CHIEFDOM",
    name:  "Chiefdom",
    slots: [
      { type: "MILITARY",   count: 1 },
      { type: "ECONOMIC",   count: 1 },
      { type: "WILDCARD",   count: 1 },
    ],
  },
  REPUBLIC: {
    id:    "REPUBLIC",
    name:  "Republic",
    slots: [
      { type: "MILITARY",   count: 2 },
      { type: "ECONOMIC",   count: 2 },
      { type: "DIPLOMATIC", count: 1 },
      { type: "WILDCARD",   count: 1 },
    ],
  },
  AUTOCRACY: {
    id:    "AUTOCRACY",
    name:  "Autocracy",
    slots: [
      { type: "MILITARY",   count: 3 },
      { type: "ECONOMIC",   count: 1 },
      { type: "WILDCARD",   count: 2 },
    ],
  },
} as const;

export const POLICY_CARDS: Record<string, PolicyCard> = {
  // ── Military ────────────────────────────────────────────────────────────────
  DISCIPLINE: {
    card_id:   "DISCIPLINE",
    name:      "Discipline",
    slot_type: "MILITARY",
    modifiers: [
      { scope: "ALL_PLAYER_UNITS",  effect: { type: "FLAT_ADD",    stat: "combat_strength", amount: 5 } },
    ],
  },
  WARS_OF_RELIGION: {
    card_id:   "WARS_OF_RELIGION",
    name:      "Wars of Religion",
    slot_type: "MILITARY",
    modifiers: [
      { scope: "ALL_PLAYER_UNITS",  effect: { type: "PERCENT_ADD", stat: "combat_strength", percent: 10 } },
    ],
  },

  // ── Economic ─────────────────────────────────────────────────────────────────
  MARKET_ECONOMY: {
    card_id:   "MARKET_ECONOMY",
    name:      "Market Economy",
    slot_type: "ECONOMIC",
    modifiers: [
      { scope: "ALL_PLAYER_CITIES", effect: { type: "PERCENT_ADD", stat: "credits", percent: 10 } },
    ],
  },
  TRADE_CONFEDERATION: {
    card_id:   "TRADE_CONFEDERATION",
    name:      "Trade Confederation",
    slot_type: "ECONOMIC",
    modifiers: [
      { scope: "ALL_PLAYER_CITIES", effect: { type: "FLAT_ADD",    stat: "credits", amount: 3 } },
      { scope: "ALL_PLAYER_CITIES", effect: { type: "FLAT_ADD",    stat: "matter",  amount: 1 } },
    ],
  },

  // ── Diplomatic ───────────────────────────────────────────────────────────────
  DIPLOMATIC_LEAGUE: {
    card_id:   "DIPLOMATIC_LEAGUE",
    name:      "Diplomatic League",
    slot_type: "DIPLOMATIC",
    modifiers: [
      { scope: "ALL_PLAYER_CITIES", effect: { type: "FLAT_ADD",    stat: "data",    amount: 2 } },
    ],
  },

  // ── Wildcard ─────────────────────────────────────────────────────────────────
  GOD_KING: {
    card_id:   "GOD_KING",
    name:      "God King",
    slot_type: "WILDCARD",
    modifiers: [
      { scope: "ALL_PLAYER_CITIES", effect: { type: "FLAT_ADD",    stat: "matter",  amount: 2 } },
      { scope: "ALL_PLAYER_CITIES", effect: { type: "FLAT_ADD",    stat: "credits", amount: 1 } },
    ],
  },
} as const;

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Returns total available slots of each type for a given frame.
 * Used by SWAP_POLICIES.validate() to check capacity.
 */
export function frameSlotCapacity(frame: GovernmentFrame): Record<SlotType, number> {
  const capacity: Record<SlotType, number> = {
    MILITARY: 0, ECONOMIC: 0, DIPLOMATIC: 0, WILDCARD: 0,
  };
  for (const s of frame.slots) {
    capacity[s.type] += s.count;
  }
  return capacity;
}

