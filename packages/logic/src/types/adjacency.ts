/**
 * @module types/adjacency
 * @description Type definitions for the Adjacency Yield Solver (Sprint 1.2).
 *
 * These types are intentionally standalone — they do not import from the main
 * types.ts to avoid circular dependencies. They are re-exported by types.ts.
 *
 * See ADR-009 for the decision to use JIT resolution over state caching.
 */

import type { TerrainFeature } from "@civ/types";

// ─── YieldMap ─────────────────────────────────────────────────────────────────
//
// An open-ended key→number map for derived yield bonuses.
// Intentionally separate from YieldModifier (matter/energy/data/credits) so
// that the adjacency system can express any yield vocabulary (science, culture,
// production, …) without coupling to the game's current treasury schema.

export type YieldMap = Record<string, number>;

// ─── Adjacency Tiers ─────────────────────────────────────────────────────────
//
// Three fixed bonus tiers, matching the Civ6-inspired design spec.
//
//  minor    → +0.5 per match  (Math.floor applied — needs 2 matches for +1)
//  standard → +1.0 per match
//  major    → +2.0 per match

export type AdjacencyTier = "minor" | "standard" | "major";

export const TIER_MULTIPLIER: Record<AdjacencyTier, number> = {
  minor: 0.5,
  standard: 1.0,
  major: 2.0,
} as const;

// ─── AdjacencyCondition ───────────────────────────────────────────────────────
//
// Two kinds of neighbouring trigger:
//   "feature"  — matches a tile by its TerrainFeature value
//   "district" — matches a tile that hosts a specific district type (string,
//                not DistrictType enum, to keep this file decoupled from types.ts)

export type AdjacencyCondition =
  | { readonly kind: "feature";  readonly value: TerrainFeature }
  | { readonly kind: "district"; readonly value: string };

// ─── AdjacencyRule ────────────────────────────────────────────────────────────
//
// A single data-driven adjacency rule. JSON-serializable — no functions.
//
// Example: "Campus gets +1 science per adjacent Mountain"
//   {
//     condition: { kind: "feature", value: "mountains" },
//     tier: "standard",
//     yields: { science: 1 },
//   }
//
// Example: "Campus gets +0.5 science per adjacent Campus (minor)"
//   {
//     condition: { kind: "district", value: "CAMPUS" },
//     tier: "minor",
//     yields: { science: 1 },
//   }

export interface AdjacencyRule {
  /** What neighbouring hex type triggers this rule. */
  readonly condition: AdjacencyCondition;
  /** Bonus tier — determines the per-match multiplier. */
  readonly tier: AdjacencyTier;
  /** Base yield amounts to award, scaled by tier × match count. */
  readonly yields: YieldMap;
}

// ─── AdjacencyDictionary ──────────────────────────────────────────────────────
//
// A configuration map from district type string → ordered list of rules.
// Partial so that districts without adjacency bonuses need no entry.
// Keyed by string (not the DistrictType union) to remain decoupled and to
// support mod-added district types at runtime.

export type AdjacencyDictionary = Partial<Record<string, readonly AdjacencyRule[]>>;
