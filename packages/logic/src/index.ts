export * from "./types";
export * from "./systems/economy/adjacency";
// Per-city yield calculator — single source of truth for what a city produces per turn.
export { computeCityYields } from "./utils/cityYields";
export type { CityYields } from "./utils/cityYields";
export {
  countAdjacentImprovements,
  getImprovementBaseYield,
  getImprovementType,
  resolveImprovementAdjacencyYield,
} from "./utils/improvementYields";
export * from "./state/store";
export * from "./state/gameLoop";
export * from "./worldgen";
export * from "./state/bootstrap";
export * from "./actions/registry";
export * from "./systems/pipeline";
export { runVisibilitySystem } from "./systems/visibilitySystem";
export { hexNeighbours, parseHexKey, hexKey, hexPath, wrapHexCoordinate } from "./utils/hexMath";
export * from "./utils/economyMath";
export * from "./utils/prng";
export { validateTileConfiguration, validateTileSnapshot } from "./utils/terrainValidation";
// Modifier engine (ADR-011) — also re-exported via types.ts; explicit here
// for tree-shaking transparency.
export * from "./modifiers";
// Event bus (ADR-013)
export * from "./events/events";
export { register, dispatch, reset, isInitialized } from "./events/bus";
export { setupEventBus } from "./events/setup";
export type { EurekaBlueprint, EurekaReward } from "./systems/progression/eurekaListener";
export { EUREKA_BLUEPRINTS } from "./systems/progression/eurekaListener";
// Progression DAG (ADR-014)
export { TECH_NODES } from "./systems/progression/techTree";
export { CIVIC_NODES } from "./systems/progression/civicTree";
export { runProgressionSystem, applyEurekaBoostToProgress, validateDAG } from "./systems/progression/progressionSystem";
export type { SetResearchCommand } from "./actions/handlers/setResearch";
export { SetResearchAction } from "./actions/handlers/setResearch";
// Builder charges & strategic resources (ADR-016)
export type { ImproveTileCommand, HarvestFeatureCommand, HarvestResourceCommand } from "./types";
export { ImproveTileAction } from "./actions/handlers/improveTile";
export { HarvestFeatureAction } from "./actions/handlers/harvestFeature";
export { HarvestResourceAction } from "./actions/handlers/harvestResource";
export { runResourceSystem } from "./systems/resources/resourceSystem";
export {
  BUILDER_MAX_CHARGES,
  MAX_RESOURCE_STOCKPILE,
  RESOURCE_DEFICIT_COMBAT_PENALTY,
  IMPROVEMENT_BASE_YIELDS,
  IMPROVEMENT_TECH_REQUIRED,
  FARM_ADJACENCY_REQUIRED_NEIGHBOURS,
  FARM_ADJACENCY_MATTER_BONUS,
  FARM_ADJACENCY_CIVIC_UNLOCK_IDS,
  FARM_ADJACENCY_LEGACY_UNLOCK_IDS,
  FEATURE_HARVEST_TECH_REQUIRED,
  RESOURCE_HARVEST_TECH_REQUIRED,
  FEATURE_HARVEST_BASE_YIELDS,
  RESOURCE_HARVEST_BASE_YIELDS,
  STRATEGIC_RESOURCE_IMPROVEMENTS,
  STRATEGIC_RESOURCE_EXTRACTION_RATE,
  STARTING_CITY_HOUSING,
  UNIT_RESOURCE_MAINTENANCE,
} from "./constants";
// Loyalty Gradient (ADR-017)
export { calculateLoyaltyPressure } from "./systems/loyalty/calculateLoyaltyPressure";
export type { LoyaltyPressureResult } from "./systems/loyalty/calculateLoyaltyPressure";
export { runLoyaltySystem } from "./systems/loyalty/loyaltySystem";
export {
  FREE_CITIES_PLAYER_ID,
  LOYALTY_INFLUENCE_RADIUS,
  LOYALTY_DECAY_PER_TILE,
  LOYALTY_DELTA_CAP,
  LOYALTY_DEFAULT,
  LOYALTY_MAX,
  LOYALTY_MIN,
} from "./constants";
export { STAT_LOYALTY_PRESSURE, STAT_LOYALTY } from "./modifiers/types";
// Grievance Ledger & Era Score (ADR-018)
export { runGrievanceDecaySystem, registerGrievanceLedgerListeners } from "./systems/diplomacy/grievanceSystem";
export type { HistoricMomentBlueprint } from "./systems/diplomacy/eraScoreListener";
export { HISTORIC_MOMENT_BLUEPRINTS, registerEraScoreListeners } from "./systems/diplomacy/eraScoreListener";
export { DeclareWarAction } from "./actions/handlers/declareWar";
export type { DeclareWarCommand } from "./types";
export {
  GRIEVANCE_DECAY_PER_TURN,
  SURPRISE_WAR_GRIEVANCES,
  FORMAL_WAR_GRIEVANCES,
  ERA_THRESHOLDS,
  GAME_ERA_SEQUENCE,
  GAME_ERA_TECH_UNLOCK_REQUIREMENTS,
} from "./constants";
