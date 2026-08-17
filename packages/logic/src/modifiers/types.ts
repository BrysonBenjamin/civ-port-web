/**
 * @module modifiers/types
 * @description Pure data types for the Modifier Resolution Pipeline (ADR-011).
 *
 * All types are JSON-serializable discriminated unions — no functions, no closures.
 * The resolver in resolver.ts interprets these values; it never stores them.
 */

import type { UnitClass } from "../blueprints/types";

// ─── Stat Names ───────────────────────────────────────────────────────────────
//
// StatName is an open string type — the resolver is stat-name-agnostic.
// Well-known names are exported as constants for type-safe call sites.

export type StatName = string;

export const STAT_FOOD            = "food";
export const STAT_PRODUCTION      = "production";
export const STAT_GOLD            = "gold";
export const STAT_SCIENCE         = "science";
export const STAT_CULTURE         = "culture";
export const STAT_FAITH           = "faith";
export const STAT_COMBAT_STRENGTH = "combat_strength";
export const STAT_COMBAT_EXPERIENCE = "combat_experience";
export const STAT_MOVEMENT        = "movement";
export const STAT_GREAT_ENGINEER_POINTS = "great_engineer_points";
// ── Loyalty (ADR-017) ──────────────────────────────────────────────────────
/** Scales the pressure a SOURCE city broadcasts to surrounding hexes. */
export const STAT_LOYALTY_PRESSURE = "loyalty_pressure";
/** Per-turn loyalty bonus applied to a TARGET city (e.g. from a Governor). */
export const STAT_LOYALTY          = "loyalty";

// ─── Effect ───────────────────────────────────────────────────────────────────
//
// What a modifier does to a stat.
//
//   FLAT_ADD     +amount added to base before percent scaling
//   PERCENT_ADD  stacks additively with other PERCENT_ADD entries
//   SET_OVERRIDE forces the final value; last entry in pool wins

export type Effect =
  | { readonly type: "FLAT_ADD";      readonly stat: StatName; readonly amount: number }
  | { readonly type: "PERCENT_ADD";   readonly stat: StatName; readonly percent: number }
  | { readonly type: "SET_OVERRIDE";  readonly stat: StatName; readonly value: number };

// ─── Requirement ─────────────────────────────────────────────────────────────
//
// Optional pre-condition evaluated at resolve time.
// Unknown requirement types fail-safe (treated as not satisfied).

export type Requirement =
  | { readonly type: "ALWAYS" }
  | { readonly type: "CITY_POPULATION_GTE";  readonly threshold: number }
  | { readonly type: "ENTITY_HAS_TAG";       readonly tag: string }
  | { readonly type: "ADJACENT_TO_TERRAIN";  readonly terrain: string }
  | { readonly type: "PLAYER_HAS_TECH";      readonly techId: string };

// ─── ModifierScope ────────────────────────────────────────────────────────────
//
// Which entities a modifier applies to. The resolver filters the active pool
// to entries whose scope covers the queried entityId.

export type ModifierScope =
  | { readonly kind: "ENTITY";               readonly entityId: string }
  | { readonly kind: "ALL_CITIES_OF_PLAYER"; readonly playerId: string }
  | { readonly kind: "ALL_UNITS_OF_PLAYER";  readonly playerId: string }
  | { readonly kind: "ALL_UNITS_OF_TYPE";    readonly playerId: string; readonly typeId: string }
  | { readonly kind: "ALL_UNITS_OF_CLASS";   readonly playerId: string; readonly unitClass: UnitClass }
  | { readonly kind: "GLOBAL" };

export interface ModifierSource {
  readonly engine: "MODIFIER_REGISTRY";
  readonly originKind: "CITY" | "UNIT";
  readonly originId: string;
  readonly ownerId: string;
}

// ─── ActiveModifier ───────────────────────────────────────────────────────────
//
// A fully-resolved modifier record stored in GameState.activeModifiers.
// The `requirement` field is optional — absent means always applies.

export interface ActiveModifier {
  readonly id:           string;
  readonly scope:        ModifierScope;
  readonly requirement?: Requirement;
  readonly effect:       Effect;
  readonly source?:      ModifierSource;
}

// ─── Policy Card Scope Template ───────────────────────────────────────────────
//
// Blueprint-level scope descriptor for policy card effects (ADR-012).
// Resolved against a concrete playerId at mount time in SWAP_POLICIES.perform().

export type PolicyScopeTemplate =
  | "ALL_PLAYER_CITIES"
  | "ALL_PLAYER_UNITS";

export interface PolicyCardModifier {
  readonly scope:  PolicyScopeTemplate;
  readonly effect: Effect;
}
