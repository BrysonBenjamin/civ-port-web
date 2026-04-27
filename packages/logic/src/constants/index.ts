/**
 * @module Constants
 * @description Game balance variables. All tunable numbers live here.
 * Centralizing these prevents magic numbers from scattering across actions and systems.
 */

// ─── Movement ────────────────────────────────────────────────────────────────

export const TERRAIN_MOVE_COST = {
  woods:      2,
  rainforest: 2,
  marsh:      2,
  hills:      1.5,
  ocean:      0.5, // with double_movement_on_water tag
} as const;

// ─── Combat ──────────────────────────────────────────────────────────────────

export const XP_PER_ATTACK   = 5;
export const HEAL_PER_TURN   = 5;

// ─── Economy ─────────────────────────────────────────────────────────────────

/** matter threshold for city growth: player must have ≥ (population × this) matter */
export const GROWTH_MATTER_THRESHOLD_MULTIPLIER = 10;
/** matter consumed per city per turn (population × 1) */
export const POPULATION_MATTER_CONSUMPTION      = 1;
/** data produced per city per population point */
export const CITY_DATA_PER_POPULATION           = 1;

// ─── Core ────────────────────────────────────────────────────────────────────

export const MAX_ACTION_HISTORY = 50;
