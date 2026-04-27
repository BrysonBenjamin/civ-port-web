/**
 * @module systems/progression/progressionTypes
 * @description Pure data types for the Tech/Civic DAG progression system (ADR-014).
 *
 * All types are JSON-serializable — no functions, no closures.
 * Blueprint types (TechNode, CivicNode) live in static constants (techTree.ts /
 * civicTree.ts) and are NEVER stored inside GameState.
 * Player state is tracked via ResearchProgress embedded in Player.
 */

import type { ActiveModifier } from "../../modifiers/types";

// ─── Node Unlock Variants ─────────────────────────────────────────────────────
//
// What a node grants when it is researched.
// MODIFIER: adds an ActiveModifier to state.activeModifiers (id generated at apply-time).
// POLICY_CARD: adds a card ID to player.unlockedCards.
// GOVERNMENT: unlocks a government frame (Sprint 3.3+, logged only for now).
// UNIT_BLUEPRINT: unlocks a unit type (Sprint 3.3+, logged only for now).

export type NodeUnlock =
  | { readonly type: "MODIFIER";       readonly modifier: Omit<ActiveModifier, "id"> }
  | { readonly type: "POLICY_CARD";    readonly cardId: string }
  | { readonly type: "GOVERNMENT";     readonly frameId: string }
  | { readonly type: "UNIT_BLUEPRINT"; readonly unitTypeId: string };

// ─── Progression Node Blueprint ───────────────────────────────────────────────
//
// Static, immutable record. Tech and Civic nodes share the same shape;
// type aliases make call-site semantics clear.

export interface ProgressionNode {
  readonly id:            string;
  readonly name:          string;
  readonly cost:          number;            // science/culture points required
  readonly era:           number;            // 0 = Ancient, 1 = Classical, …
  readonly prerequisites: readonly string[]; // IDs of nodes that must be unlocked first
  readonly unlocks:       readonly NodeUnlock[];
}

export type TechNode  = ProgressionNode;
export type CivicNode = ProgressionNode;

// ─── Mutable Player Progression State ────────────────────────────────────────
//
// Stored inside Player as optional fields (backwards-compatible with pre-3.2 fixtures).
// The system defaults to EMPTY_RESEARCH_PROGRESS when the field is absent.

export interface ResearchProgress {
  readonly unlockedNodes:       readonly string[];        // IDs of completed nodes
  readonly activeResearch:      string | null;            // currently targeted node
  readonly accumulatedProgress: Record<string, number>;   // nodeId → points invested
}

export const EMPTY_RESEARCH_PROGRESS: ResearchProgress = {
  unlockedNodes:       [],
  activeResearch:      null,
  accumulatedProgress: {},
};
