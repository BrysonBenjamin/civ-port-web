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

// ─── Builder Units ────────────────────────────────────────────────────────────

export const BUILDER_MAX_CHARGES = 3;

// ─── Strategic Resources (ADR-016) ────────────────────────────────────────────

export const MAX_RESOURCE_STOCKPILE = 20;

/** FLAT_ADD to combat_strength for units in resource deficit. */
export const RESOURCE_DEFICIT_COMBAT_PENALTY = -10;

/**
 * Which tech node must be unlocked before a player may build each improvement.
 * Absent = no tech requirement (e.g. farm, trading_post).
 */
export const IMPROVEMENT_TECH_REQUIRED: Partial<Record<string, string>> = {
  mine:   "MINING",
  quarry: "MASONRY",
} as const;

/**
 * Which strategic resource an improvement generates (+1/turn per tile).
 * Absent = improvement produces no strategic resource.
 */
export const IMPROVEMENT_RESOURCE_OUTPUT: Partial<Record<string, string>> = {
  mine: "iron",
  farm: "horses",
} as const;

/**
 * Maps a unit tag to the strategic resource it consumes for maintenance.
 * A unit with the tag costs 1 of that resource per turn.
 */
export const UNIT_RESOURCE_MAINTENANCE: Record<string, string> = {
  requires_iron:   "iron",
  requires_horses: "horses",
} as const;

// ─── Loyalty Gradient (ADR-017) ──────────────────────────────────────────────

/** Player ID assigned to cities that rebel; never a real Player record. */
export const FREE_CITIES_PLAYER_ID = "FREE_CITIES";

/** Maximum influence radius (in hex tiles) that a city broadcasts pressure. */
export const LOYALTY_INFLUENCE_RADIUS = 9;

/** Pressure decay per tile distance: 10 % reduction per tile. */
export const LOYALTY_DECAY_PER_TILE = 0.1;

/** Maximum absolute loyalty change per turn (applied after pressure + bonus). */
export const LOYALTY_DELTA_CAP = 20;

/** Default loyalty for cities that predate ADR-017 (absent loyaltyScore). */
export const LOYALTY_DEFAULT = 100;

/** Hard bounds for the loyalty score. */
export const LOYALTY_MAX = 100;
export const LOYALTY_MIN = 0;

// ─── Core ────────────────────────────────────────────────────────────────────

export const MAX_ACTION_HISTORY = 50;
