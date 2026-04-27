/**
 * @module systems/progression/techTree
 * @description Static Science (Technology) DAG blueprint (ADR-014).
 *
 * Prerequisites form a DAG — no cycles. validateDAG(TECH_NODES) in
 * progressionSystem.ts verifies this at test time.
 *
 * Tier 0 (Ancient): POTTERY, ANIMAL_HUSBANDRY, MINING
 * Tier 0 (requires MINING): MASONRY (+1 matter GLOBAL), BRONZE_WORKING (SWORDSMAN unit)
 *
 * Science yield formula: Σ(tile.data in city territory) + city.population
 */

import type { TechNode } from "./progressionTypes";

export const TECH_NODES: Record<string, TechNode> = {
  POTTERY: {
    id:            "POTTERY",
    name:          "Pottery",
    cost:          20,
    era:           0,
    prerequisites: [],
    unlocks:       [],
  },

  ANIMAL_HUSBANDRY: {
    id:            "ANIMAL_HUSBANDRY",
    name:          "Animal Husbandry",
    cost:          25,
    era:           0,
    prerequisites: [],
    unlocks:       [],
  },

  MINING: {
    id:            "MINING",
    name:          "Mining",
    cost:          30,
    era:           0,
    prerequisites: [],
    unlocks:       [],
  },

  MASONRY: {
    id:            "MASONRY",
    name:          "Masonry",
    cost:          35,
    era:           0,
    prerequisites: ["MINING"],
    unlocks: [
      {
        type:     "MODIFIER",
        // +1 matter (GLOBAL) — represents stone-cutting improving resource extraction.
        // Scope uses GLOBAL for Sprint 3.2; player-scoped unlocks are a Sprint 3.3 concern.
        modifier: {
          scope:  { kind: "GLOBAL" },
          effect: { type: "FLAT_ADD", stat: "matter", amount: 1 },
        },
      },
    ],
  },

  BRONZE_WORKING: {
    id:            "BRONZE_WORKING",
    name:          "Bronze Working",
    cost:          50,
    era:           0,
    prerequisites: ["MINING"],
    unlocks: [
      { type: "UNIT_BLUEPRINT", unitTypeId: "SWORDSMAN" },
    ],
  },
} as const;
