/**
 * JSON-safe gameplay projection of the compiled rules pack.
 *
 * Compiled definitions are intentionally richer than the state machine needs.
 * These readonly records are the narrow, deterministic content surface stored
 * on a bound GameState and rebuilt when a session is restored.
 */

export const CANONICAL_YIELD_IDS = [
  "YIELD_FOOD",
  "YIELD_PRODUCTION",
  "YIELD_GOLD",
  "YIELD_SCIENCE",
  "YIELD_CULTURE",
  "YIELD_FAITH",
] as const;

export const CANONICAL_YIELD_KEYS = [
  "food",
  "production",
  "gold",
  "science",
  "culture",
  "faith",
] as const;

export type CanonicalYieldId = (typeof CANONICAL_YIELD_IDS)[number];
export type CanonicalYieldKey = (typeof CANONICAL_YIELD_KEYS)[number];

export interface PackYieldChanges {
  readonly food: number;
  readonly production: number;
  readonly gold: number;
  readonly science: number;
  readonly culture: number;
  readonly faith: number;
}

export interface PackCanonicalYield {
  readonly definitionId: CanonicalYieldId;
  readonly key: CanonicalYieldKey;
  readonly canonicalOrder: number;
}

export interface PackImprovementDefinition {
  readonly definitionId: string;
  readonly yieldChanges: PackYieldChanges;
}

export interface PackBuildingDefinition {
  readonly definitionId: string;
  readonly cost: number;
  readonly housing: number;
  readonly yieldChanges: PackYieldChanges;
  readonly requiredDistrictId?: string;
}

export interface PackRuntimeContent {
  readonly canonicalYields: Readonly<
    Record<CanonicalYieldId, PackCanonicalYield>
  >;
  /** Improvement definitions keyed by their runtime ImprovementType value. */
  readonly improvements: Readonly<Record<string, PackImprovementDefinition>>;
  /** Building definitions keyed by compiled definition id. */
  readonly buildings: Readonly<Record<string, PackBuildingDefinition>>;
}
