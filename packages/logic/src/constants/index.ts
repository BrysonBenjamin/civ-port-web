/**
 * @module Constants
 * @description Game balance variables. All tunable numbers live here.
 * Centralizing these prevents magic numbers from scattering across actions and systems.
 */

import type { BaseTerrainType, TerrainFeature, YieldModifier } from "@civ/types";

// ─── Terrain Yields ─────────────────────────────────────────────────────────

export const BASE_YIELDS: Readonly<Record<BaseTerrainType, YieldModifier>> = {
  plains:    { matter: 2, energy: 1, data: 0, credits: 0 },
  grassland: { matter: 3, energy: 0, data: 0, credits: 0 },
  tundra:    { matter: 1, energy: 0, data: 0, credits: 1 },
  desert:    { matter: 0, energy: 2, data: 0, credits: 1 },
  ocean:     { matter: 1, energy: 0, data: 0, credits: 2 },
  snow:      { matter: 0, energy: 0, data: 1, credits: 0 },
};

export const FEATURE_YIELD_BONUS: Readonly<Record<TerrainFeature, YieldModifier>> = {
  none:       { matter: 0, energy: 0, data: 0, credits: 0 },
  woods:      { matter: 1, energy: 0, data: 0, credits: 0 },
  rainforest: { matter: 1, energy: 0, data: 1, credits: 0 },
  marsh:      { matter: 0, energy: 0, data: 0, credits: 0 },
  mountains:  { matter: 0, energy: 1, data: 0, credits: 0 },
  hills:      { matter: 0, energy: 1, data: 0, credits: 1 },
  reef:       { matter: 1, energy: 0, data: 0, credits: 1 },
  geothermal_fissure: { matter: 0, energy: 1, data: 1, credits: 0 },
};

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
/** baseline housing granted to newly founded cities until buildings/districts raise it */
export const STARTING_CITY_HOUSING              = 5;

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

// ─── Grievance Ledger (ADR-018) ───────────────────────────────────────────────

/** Grievance points removed from victim's ledger each END_TURN tick. */
export const GRIEVANCE_DECAY_PER_TURN = 10;

/** Grievances added to the victim on a surprise war declaration. */
export const SURPRISE_WAR_GRIEVANCES = 150;

/** Grievances added to the victim on a formal war declaration. */
export const FORMAL_WAR_GRIEVANCES = 25;

// ─── Era Score (ADR-018) ──────────────────────────────────────────────────────

/**
 * Era advancement thresholds.
 * Index = currentEra (0 = Ancient, 1 = Classical, … 6 = Information).
 * normal  = minimum score for a Normal Age next era.
 * golden  = minimum score for a Golden Age next era.
 */
export const ERA_THRESHOLDS: Readonly<Record<number, { normal: number; golden: number }>> = {
  0: { normal:  8, golden: 13 },   // Ancient → Classical
  1: { normal: 12, golden: 19 },   // Classical → Medieval
  2: { normal: 16, golden: 25 },   // Medieval → Renaissance
  3: { normal: 20, golden: 31 },   // Renaissance → Industrial
  4: { normal: 26, golden: 40 },   // Industrial → Modern
  5: { normal: 30, golden: 47 },   // Modern → Information
  6: { normal: 34, golden: 54 },   // Information → Future
} as const;

/** Ordered global era sequence for the game-state era tracker. */
export const GAME_ERA_SEQUENCE = [
  "ANCIENT",
  "CLASSICAL",
  "MEDIEVAL",
  "RENAISSANCE",
  "INDUSTRIAL",
  "MODERN",
  "ATOMIC",
  "INFORMATION",
  "FUTURE",
] as const;

/**
 * Minimum number of unlocked science nodes in a given era before the global
 * game era may advance to the next entry in GAME_ERA_SEQUENCE.
 */
export const GAME_ERA_TECH_UNLOCK_REQUIREMENTS: Readonly<Record<number, number>> = {
  0: 3,
  1: 3,
  2: 3,
  3: 4,
  4: 4,
  5: 4,
  6: 5,
  7: 5,
} as const;

// ─── Core ────────────────────────────────────────────────────────────────────

export const MAX_ACTION_HISTORY = 50;
