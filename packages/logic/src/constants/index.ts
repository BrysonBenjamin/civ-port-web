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

function makeYield(values: Partial<YieldModifier>): YieldModifier {
  return {
    food: 0,
    production: 0,
    gold: 0,
    science: 0,
    culture: 0,
    faith: 0,
    ...values,
  };
}

// ─── Terrain Yields ─────────────────────────────────────────────────────────

export const BASE_YIELDS: Readonly<Record<BaseTerrainType, YieldModifier>> = {
  plains:    { food: 2, production: 1, gold: 0, science: 0, culture: 0, faith: 0 },
  grassland: { food: 3, production: 0, gold: 0, science: 0, culture: 0, faith: 0 },
  tundra:    { food: 1, production: 0, gold: 1, science: 0, culture: 0, faith: 0 },
  desert:    { food: 0, production: 2, gold: 1, science: 0, culture: 0, faith: 0 },
  coast:     { food: 1, production: 0, gold: 2, science: 0, culture: 0, faith: 0 },
  ocean:     { food: 1, production: 0, gold: 2, science: 0, culture: 0, faith: 0 },
  lake:      { food: 2, production: 0, gold: 1, science: 0, culture: 0, faith: 0 },
  snow:      { food: 0, production: 0, gold: 0, science: 1, culture: 0, faith: 0 },
};

export const FEATURE_YIELD_BONUS: Readonly<Record<TerrainFeature, YieldModifier>> = {
  none:       { food: 0, production: 0, gold: 0, science: 0, culture: 0, faith: 0 },
  woods:      { food: 1, production: 0, gold: 0, science: 0, culture: 0, faith: 0 },
  rainforest: { food: 1, production: 0, gold: 0, science: 1, culture: 0, faith: 0 },
  marsh:      { food: 0, production: 0, gold: 0, science: 0, culture: 0, faith: 0 },
  mountains:  { food: 0, production: 1, gold: 0, science: 0, culture: 0, faith: 0 },
  hills:      { food: 0, production: 1, gold: 1, science: 0, culture: 0, faith: 0 },
  reef:       { food: 1, production: 0, gold: 1, science: 0, culture: 0, faith: 0 },
  geothermal_fissure: { food: 0, production: 1, gold: 0, science: 1, culture: 0, faith: 0 },
  floodplains: { food: 1, production: 0, gold: 0, science: 0, culture: 0, faith: 0 },
  ice: { food: 0, production: 0, gold: 0, science: 0, culture: 0, faith: 0 },
  oasis: { food: 1, production: 1, gold: 0, science: 0, culture: 0, faith: 0 },
  volcano: { food: 0, production: 1, gold: 0, science: 1, culture: 0, faith: 0 },
  volcanic_soil: { food: 1, production: 1, gold: 0, science: 0, culture: 0, faith: 0 },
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

/**
 * @deprecated Use FOOD_GROWTH_THRESHOLD_MULTIPLIER — this constant checked the
 * shared player treasury, which is incorrect for multi-city games. Kept for
 * backwards-compatibility with old test fixtures only.
 */
export const GROWTH_MATTER_THRESHOLD_MULTIPLIER = 10;

/** A founded City Center always works at least the Civ VI baseline output. */
export const CITY_CENTER_MINIMUM_FOOD = 2;
export const CITY_CENTER_MINIMUM_PRODUCTION = 1;

/**
 * Per-city food accumulation threshold multiplier.
 * A city grows when: city.foodAccumulated >= city.population × this value.
 * Net food per turn = computeCityYields(state, city).food − city.population.
 */
export const FOOD_GROWTH_THRESHOLD_MULTIPLIER = 10;
/** Food consumed per city per turn (population × 2). */
export const FOOD_CONSUMPTION_PER_CITIZEN       = 2;
/** Science produced per city per population point. */
export const CITY_SCIENCE_PER_POPULATION        = 1;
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
  woods: makeYield({ food: 15 }),
  rainforest: makeYield({ food: 10, science: 8 }),
  marsh: makeYield({ food: 8 }),
  floodplains: makeYield({ food: 12 }),
} as const;

export const RESOURCE_HARVEST_BASE_YIELDS: Partial<Record<ResourceType, YieldModifier>> = {
  bananas: makeYield({ food: 12 }),
  cattle: makeYield({ food: 14 }),
  copper: makeYield({ food: 8, gold: 14 }),
  crabs: makeYield({ food: 10, gold: 8 }),
  deer: makeYield({ food: 12, gold: 4 }),
  fish: makeYield({ food: 10, gold: 6 }),
  maize: makeYield({ food: 12 }),
  rice: makeYield({ food: 12 }),
  sheep: makeYield({ food: 12, gold: 4 }),
  stone: makeYield({ food: 16 }),
  wheat: makeYield({ food: 12 }),
  citrus: makeYield({ food: 10, gold: 10 }),
  cocoa: makeYield({ food: 8, gold: 12 }),
  coffee: makeYield({ food: 8, gold: 10, science: 4 }),
  cotton: makeYield({ food: 8, gold: 12 }),
  diamonds: makeYield({ gold: 20 }),
  dyes: makeYield({ food: 8, gold: 12 }),
  furs: makeYield({ food: 8, gold: 12 }),
  gypsum: makeYield({ food: 12, gold: 8 }),
  incense: makeYield({ food: 6, production: 4, gold: 10 }),
  ivory: makeYield({ food: 8, gold: 12 }),
  jade: makeYield({ gold: 18 }),
  marble: makeYield({ food: 12, gold: 10 }),
  mercury: makeYield({ food: 4, gold: 12, science: 4 }),
  pearls: makeYield({ gold: 18 }),
  salt: makeYield({ food: 10, gold: 12 }),
  silk: makeYield({ food: 8, gold: 12 }),
  silver: makeYield({ gold: 18 }),
  spices: makeYield({ food: 8, gold: 12 }),
  sugar: makeYield({ food: 10, gold: 10 }),
  tea: makeYield({ food: 6, gold: 10, science: 4 }),
  tobacco: makeYield({ food: 8, gold: 12 }),
  truffles: makeYield({ food: 10, gold: 10 }),
  turtles: makeYield({ food: 10, gold: 10 }),
  whales: makeYield({ production: 4, gold: 14 }),
  wine: makeYield({ food: 8, gold: 12 }),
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
