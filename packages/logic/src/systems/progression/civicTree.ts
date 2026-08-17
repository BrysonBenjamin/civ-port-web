/**
 * @module systems/progression/civicTree
 * @description Static Culture (Civics) DAG blueprint (ADR-014).
 *
 * Prerequisites form a DAG — no cycles. validateDAG(CIVIC_NODES) in
 * progressionSystem.ts verifies this at test time.
 *
 * Tier 0 (Ancient): CODE_OF_LAWS
 * Tier 0 (requires CODE_OF_LAWS): CRAFTSMANSHIP (DISCIPLINE card), FOREIGN_TRADE (MARKET_ECONOMY card)
 *
 * Culture comes from the canonical worked-tile/building city yield snapshot.
 */

import type { CivicNode } from "./progressionTypes";

export const CIVIC_NODES: Record<string, CivicNode> = {
  CODE_OF_LAWS: {
    id:            "CODE_OF_LAWS",
    name:          "Code of Laws",
    cost:          20,
    era:           0,
    prerequisites: [],
    unlocks:       [],
  },

  CRAFTSMANSHIP: {
    id:            "CRAFTSMANSHIP",
    name:          "Craftsmanship",
    cost:          40,
    era:           0,
    prerequisites: ["CODE_OF_LAWS"],
    unlocks: [
      { type: "POLICY_CARD", cardId: "DISCIPLINE" },
    ],
  },

  FOREIGN_TRADE: {
    id:            "FOREIGN_TRADE",
    name:          "Foreign Trade",
    cost:          60,
    era:           1,
    prerequisites: ["CODE_OF_LAWS"],
    unlocks: [
      { type: "POLICY_CARD", cardId: "MARKET_ECONOMY" },
    ],
  },
} as const;
