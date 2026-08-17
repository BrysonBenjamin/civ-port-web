/**
 * @module Constants
 * @description Game balance variables. All tunable numbers live here.
 * Centralizing these prevents magic numbers from scattering across actions and systems.
 */

import type {
  BaseTerrainType,
  ImprovementType,
  ResourceType,
  StrategicResourceType,
  TerrainFeature,
  YieldModifier,
} from "@civ/types";

// ─── Terrain Yields ─────────────────────────────────────────────────────────

export const BASE_YIELDS: Readonly<Record<BaseTerrainType, YieldModifier>> = {
  plains:    { matter: 2, energy: 1, data: 0, credits: 0 },
  grassland: { matter: 3, energy: 0, data: 0, credits: 0 },
  tundra:    { matter: 1, energy: 0, data: 0, credits: 1 },
  desert:    { matter: 0, energy: 2, data: 0, credits: 1 },
  coast:     { matter: 1, energy: 0, data: 0, credits: 2 },
  ocean:     { matter: 1, energy: 0, data: 0, credits: 2 },
  lake:      { matter: 2, energy: 0, data: 0, credits: 1 },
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
  floodplains: { matter: 1, energy: 0, data: 0, credits: 0 },
  ice: { matter: 0, energy: 0, data: 0, credits: 0 },
  oasis: { matter: 1, energy: 1, data: 0, credits: 0 },
  volcano: { matter: 0, energy: 1, data: 1, credits: 0 },
  volcanic_soil: { matter: 1, energy: 1, data: 0, credits: 0 },
};

// ─── Improvement Yields ─────────────────────────────────────────────────────

export const IMPROVEMENT_BASE_YIELDS: Readonly<Record<ImprovementType, YieldModifier>> = {
  farm:          { matter: 2, energy: 0, data: 0, credits: 0 },
  mine:          { matter: 1, energy: 1, data: 0, credits: 1 },
  quarry:        { matter: 1, energy: 0, data: 0, credits: 2 },
  solar_array:   { matter: 0, energy: 3, data: 0, credits: 0 },
  data_hub:      { matter: 0, energy: 0, data: 3, credits: 0 },
  trading_post:  { matter: 0, energy: 0, data: 0, credits: 3 },
  camp:          { matter: 1, energy: 0, data: 0, credits: 1 },
  pasture:       { matter: 2, energy: 1, data: 0, credits: 0 },
  fishing_boats: { matter: 1, energy: 0, data: 0, credits: 2 },
  plantation:    { matter: 1, energy: 0, data: 0, credits: 2 },
  lumber_mill:   { matter: 2, energy: 1, data: 0, credits: 0 },
  oil_well:      { matter: 0, energy: 3, data: 0, credits: 2 },
} as const;

export const FARM_ADJACENCY_REQUIRED_NEIGHBOURS = 2;
export const FARM_ADJACENCY_MATTER_BONUS = 1;
export const FARM_ADJACENCY_CIVIC_UNLOCK_IDS = ["FEUDALISM", "CIVIC_FEUDALISM"] as const;
export const FARM_ADJACENCY_LEGACY_UNLOCK_IDS = [
  "IMPROVEMENT_FARM_ADJACENCY",
  "MOD_FARM_ADJACENCY_FOOD_BONUS",
] as const;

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

/**
 * @deprecated Use FOOD_GROWTH_THRESHOLD_MULTIPLIER — this constant checked the
 * shared player treasury, which is incorrect for multi-city games. Kept for
 * backwards-compatibility with old test fixtures only.
 */
export const GROWTH_MATTER_THRESHOLD_MULTIPLIER = 10;

/**
 * Per-city food accumulation threshold multiplier.
 * A city grows when: city.foodAccumulated >= city.population × this value.
 * Net food per turn = computeCityYields(state, city).food − city.population.
 */
export const FOOD_GROWTH_THRESHOLD_MULTIPLIER = 10;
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
export const IMPROVEMENT_TECH_REQUIRED: Partial<Record<ImprovementType, string>> = {
  mine: "MINING",
  quarry: "MASONRY",
  camp: "ANIMAL_HUSBANDRY",
  pasture: "ANIMAL_HUSBANDRY",
  fishing_boats: "SAILING",
  plantation: "IRRIGATION",
  lumber_mill: "CONSTRUCTION",
  oil_well: "REFINING",
} as const;

export const FEATURE_HARVEST_TECH_REQUIRED: Partial<Record<TerrainFeature, string>> = {
  woods: "MINING",
  rainforest: "BRONZE_WORKING",
  marsh: "MASONRY",
  floodplains: "IRRIGATION",
} as const;

export const RESOURCE_HARVEST_TECH_REQUIRED: Partial<Record<ResourceType, string>> = {
  stone: "MINING",
  copper: "MINING",
  deer: "ANIMAL_HUSBANDRY",
  cattle: "ANIMAL_HUSBANDRY",
  sheep: "ANIMAL_HUSBANDRY",
  horses: "ANIMAL_HUSBANDRY",
  rice: "IRRIGATION",
  wheat: "IRRIGATION",
  maize: "IRRIGATION",
  bananas: "IRRIGATION",
  citrus: "IRRIGATION",
  cocoa: "IRRIGATION",
  coffee: "IRRIGATION",
  cotton: "IRRIGATION",
  dyes: "IRRIGATION",
  incense: "IRRIGATION",
  silk: "IRRIGATION",
  spices: "IRRIGATION",
  sugar: "IRRIGATION",
  tea: "IRRIGATION",
  tobacco: "IRRIGATION",
  wine: "IRRIGATION",
} as const;

export const FEATURE_HARVEST_BASE_YIELDS: Partial<Record<TerrainFeature, YieldModifier>> = {
  woods: { matter: 15, energy: 0, data: 0, credits: 0 },
  rainforest: { matter: 10, energy: 0, data: 8, credits: 0 },
  marsh: { matter: 8, energy: 0, data: 0, credits: 0 },
  floodplains: { matter: 12, energy: 0, data: 0, credits: 0 },
} as const;

export const RESOURCE_HARVEST_BASE_YIELDS: Partial<Record<ResourceType, YieldModifier>> = {
  bananas: { matter: 12, energy: 0, data: 0, credits: 0 },
  cattle: { matter: 14, energy: 0, data: 0, credits: 0 },
  copper: { matter: 8, energy: 0, data: 0, credits: 14 },
  crabs: { matter: 10, energy: 0, data: 0, credits: 8 },
  deer: { matter: 12, energy: 0, data: 0, credits: 4 },
  fish: { matter: 10, energy: 0, data: 0, credits: 6 },
  maize: { matter: 12, energy: 0, data: 0, credits: 0 },
  rice: { matter: 12, energy: 0, data: 0, credits: 0 },
  sheep: { matter: 12, energy: 0, data: 0, credits: 4 },
  stone: { matter: 16, energy: 0, data: 0, credits: 0 },
  wheat: { matter: 12, energy: 0, data: 0, credits: 0 },
  citrus: { matter: 10, energy: 0, data: 0, credits: 10 },
  cocoa: { matter: 8, energy: 0, data: 0, credits: 12 },
  coffee: { matter: 8, energy: 0, data: 4, credits: 10 },
  cotton: { matter: 8, energy: 0, data: 0, credits: 12 },
  diamonds: { matter: 0, energy: 0, data: 0, credits: 20 },
  dyes: { matter: 8, energy: 0, data: 0, credits: 12 },
  furs: { matter: 8, energy: 0, data: 0, credits: 12 },
  gypsum: { matter: 12, energy: 0, data: 0, credits: 8 },
  incense: { matter: 6, energy: 4, data: 0, credits: 10 },
  ivory: { matter: 8, energy: 0, data: 0, credits: 12 },
  jade: { matter: 0, energy: 0, data: 0, credits: 18 },
  marble: { matter: 12, energy: 0, data: 0, credits: 10 },
  mercury: { matter: 4, energy: 0, data: 4, credits: 12 },
  pearls: { matter: 0, energy: 0, data: 0, credits: 18 },
  salt: { matter: 10, energy: 0, data: 0, credits: 12 },
  silk: { matter: 8, energy: 0, data: 0, credits: 12 },
  silver: { matter: 0, energy: 0, data: 0, credits: 18 },
  spices: { matter: 8, energy: 0, data: 0, credits: 12 },
  sugar: { matter: 10, energy: 0, data: 0, credits: 10 },
  tea: { matter: 6, energy: 0, data: 4, credits: 10 },
  tobacco: { matter: 8, energy: 0, data: 0, credits: 12 },
  truffles: { matter: 10, energy: 0, data: 0, credits: 10 },
  turtles: { matter: 10, energy: 0, data: 0, credits: 10 },
  whales: { matter: 0, energy: 4, data: 0, credits: 14 },
  wine: { matter: 8, energy: 0, data: 0, credits: 12 },
} as const;

export const HARVEST_ERA_MULTIPLIER = 0.25;
export const HARVEST_TURN_INTERVAL = 50;
export const HARVEST_TURN_STEP_MULTIPLIER = 0.1;

/**
 * Which improvements are valid extractors for each strategic resource.
 * Oil uses the same `oil_well` improvement on both land and water tiles until
 * a dedicated offshore improvement is introduced.
 */
export const STRATEGIC_RESOURCE_IMPROVEMENTS: Record<StrategicResourceType, readonly ImprovementType[]> = {
  horses: ["pasture"],
  iron: ["mine"],
  niter: ["mine"],
  coal: ["mine"],
  oil: ["oil_well"],
  aluminum: ["mine"],
  uranium: ["mine"],
} as const;

/**
 * Strategic resources accumulate per improved tile each END_TURN tick.
 */
export const STRATEGIC_RESOURCE_EXTRACTION_RATE: Record<StrategicResourceType, number> = {
  horses: 2,
  iron: 2,
  niter: 2,
  coal: 2,
  oil: 3,
  aluminum: 2,
  uranium: 2,
} as const;

/**
 * Maps a unit tag to the strategic resource it consumes for maintenance.
 * A unit with the tag costs 1 of that resource per turn.
 */
export const UNIT_RESOURCE_MAINTENANCE: Record<string, StrategicResourceType> = {
  requires_iron:   "iron",
  requires_horses: "horses",
  requires_niter: "niter",
  requires_coal: "coal",
  requires_oil: "oil",
  requires_aluminum: "aluminum",
  requires_uranium: "uranium",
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

// ─── Culture / Border Expansion ──────────────────────────────────────────────

/**
 * Base culture cost for each border expansion event.
 * Threshold = CULTURE_BORDER_THRESHOLD_BASE × (city.territory.length + 1),
 * mirroring the food growth scaling so cities cost more to expand as they grow.
 */
export const CULTURE_BORDER_THRESHOLD_BASE = 20;

// ─── Core ────────────────────────────────────────────────────────────────────

export const MAX_ACTION_HISTORY = 50;

// ─── Legacy Global Modifier Keys (migration target: activeModifiers, ADR-011) ──
// These string constants replace raw literals in economy systems.
// Each should eventually become an ActiveModifier with ModifierScope.GLOBAL.

export const LEGACY_GM_NUCLEAR_WINTER = "Nuclear_Winter" as const;
export const LEGACY_GM_GOLDEN_AGE = "Golden_Age" as const;
export const LEGACY_GM_PLAGUE = "Plague" as const;
