export type HexId = string; // Format: "q,r"
export type HexCoordinate = { q: number; r: number };
export type BaseTerrainType = "plains" | "grassland" | "tundra" | "desert" | "coast" | "ocean" | "lake" | "snow";
export type MapGenerationType = "pangaea" | "continents" | "archipelago" | "small-continents";
export type WorldgenBlendMode = "none" | "west-east" | "north-south" | "quadrants";

export type WorldgenZoneWeightDescriptor =
  | { readonly type: "fill" }
  | { readonly type: "gradient"; readonly axis: "x" | "y"; readonly direction: "positive" | "negative"; readonly edgeSoftness?: number }
  | { readonly type: "band"; readonly axis: "x" | "y"; readonly from: number; readonly to: number; readonly edgeSoftness?: number }
  | { readonly type: "radial"; readonly cx: number; readonly cy: number; readonly innerRadius: number; readonly outerRadius: number }
  | { readonly type: "diagonal"; readonly angleDeg: number; readonly midpoint?: number; readonly width?: number; readonly edgeSoftness?: number };

export interface WorldgenZone {
  readonly mapType: MapGenerationType;
  readonly weight: WorldgenZoneWeightDescriptor;
}

export interface WorldgenSettings {
  readonly mapType?: MapGenerationType;
  readonly secondaryMapType?: MapGenerationType;
  readonly seed?: number;
  readonly isWrapped?: boolean;
  readonly riverDensity?: number;
  readonly mapSize?: number;
  readonly landmassBlendMode?: WorldgenBlendMode;
  readonly landmassBlendStrength?: number;
  readonly equatorThickness?: number;
  readonly rainforestDensity?: number;
  readonly tropicalRainforestBias?: number;
  readonly tectonicPlateDensity?: number;
  readonly mountainUpliftFalloff?: number;
  readonly inlandLakeDensity?: number;
  readonly inlandLakeVariation?: number;
  readonly zones?: readonly WorldgenZone[];
}

export const WORLDGEN_RECIPE_VERSION = 1 as const;

export const WORLDGEN_STAGE_NAMES = [
  "landmass",
  "climate",
  "hydrology",
  "assembly",
] as const;

export type WorldgenStageName = typeof WORLDGEN_STAGE_NAMES[number];

export const WORLDGEN_OVERLAY_LAYER_IDS = [
  "terrain",
  "elevation",
  "moisture",
  "temperature",
  "tectonic",
  "hydrology",
  "ownership",
] as const;

export type WorldgenOverlayLayerId = typeof WORLDGEN_OVERLAY_LAYER_IDS[number];

export interface WorldgenOverlayLayerDefinition {
  readonly id: WorldgenOverlayLayerId;
  readonly label: string;
  readonly description: string;
}

export const WORLDGEN_OVERLAY_LAYERS: readonly WorldgenOverlayLayerDefinition[] = [
  {
    id: "terrain",
    label: "Terrain",
    description: "Natural terrain, features, rivers, cliffs, and placed resources.",
  },
  {
    id: "elevation",
    label: "Elevation",
    description: "Water bands, lowlands, highlands, and peaks.",
  },
  {
    id: "moisture",
    label: "Moisture",
    description: "Arid basins, wet belts, and saturated terrain bands.",
  },
  {
    id: "temperature",
    label: "Temperature",
    description: "Cold-to-hot climate bands from poles to lowlands.",
  },
  {
    id: "tectonic",
    label: "Tectonic",
    description: "Plate pressure, uplift, and mountain-forming regions.",
  },
  {
    id: "hydrology",
    label: "Hydrology",
    description: "Source-to-sink river flow, lakes, and near-water coverage.",
  },
  {
    id: "ownership",
    label: "Ownership",
    description: "Neutral terrain view for reading edge ownership and river lines.",
  },
] as const;

export interface WorldgenCaptureRequest {
  readonly captureStages?: readonly WorldgenStageName[];
}

export const WORLDGEN_RECIPE_PRESET_IDS = [
  "balanced-pangaea",
  "fragmented-continents",
  "wet-world",
  "dry-world",
  "island-archipelago",
  "small-continents-islands",
] as const;

export type WorldgenRecipePresetId = typeof WORLDGEN_RECIPE_PRESET_IDS[number];

export const WORLDGEN_RECIPE_PASS_IDS = ["preset", "settings", "capture"] as const;

export type WorldgenRecipePassId = typeof WORLDGEN_RECIPE_PASS_IDS[number];

export interface WorldgenRecipePresetPass {
  readonly id: "preset";
  readonly options: {
    readonly presetId: WorldgenRecipePresetId;
  };
}

export interface WorldgenRecipeSettingsPass {
  readonly id: "settings";
  readonly options: WorldgenSettings;
}

export interface WorldgenRecipeCapturePass {
  readonly id: "capture";
  readonly options: {
    readonly captureStages: readonly WorldgenStageName[];
  };
}

export type WorldgenRecipePass =
  | WorldgenRecipePresetPass
  | WorldgenRecipeSettingsPass
  | WorldgenRecipeCapturePass;

export interface WorldgenRecipe {
  readonly version: typeof WORLDGEN_RECIPE_VERSION;
  readonly name?: string;
  readonly presetId?: WorldgenRecipePresetId;
  readonly worldgen: Required<WorldgenSettings>;
  readonly passes: readonly WorldgenRecipePass[];
}

export interface WorldgenRecipeValidationIssue {
  readonly path: readonly (string | number)[];
  readonly code: string;
  readonly message: string;
}

export interface WorldgenRecipeValidationResult {
  readonly ok: boolean;
  readonly recipe?: WorldgenRecipe;
  readonly issues?: readonly WorldgenRecipeValidationIssue[];
}

export type ReliefType = "flat" | "hills" | "mountains";

// Generated maps should carry topography in Tile.relief. The relief-bearing
// feature values remain accepted here for authored-map and test-fixture
// compatibility while the broader rollout moves consumers onto the new field.
export type TerrainFeature =
  | "none"
  | "woods"
  | "rainforest"
  | "marsh"
  | "mountains"
  | "hills"
  | "reef"
  | "geothermal_fissure"
  | "floodplains"
  | "ice"
  | "oasis"
  | "volcano"
  | "volcanic_soil";

export type HexEdgeType = "flat" | "river" | "cliff";
export type OwnedHexEdge = "NE" | "E" | "SE";
export type HexEdgeMap = Record<OwnedHexEdge, HexEdgeType>;

export const OWNED_HEX_EDGES: readonly OwnedHexEdge[] = ["NE", "E", "SE"];

export const FLAT_HEX_EDGES: HexEdgeMap = {
  NE: "flat",
  E: "flat",
  SE: "flat",
};

export function createHexEdges(overrides?: Partial<HexEdgeMap> | null): HexEdgeMap {
  return {
    ...FLAT_HEX_EDGES,
    ...(overrides ?? {}),
  };
}

export function hasRiverEdge(edges?: Partial<HexEdgeMap> | null): boolean {
  const resolved = edges ?? FLAT_HEX_EDGES;
  return resolved.NE === "river" || resolved.E === "river" || resolved.SE === "river";
}

export const LAND_TERRAIN_TYPES: readonly BaseTerrainType[] = [
  "plains",
  "grassland",
  "tundra",
  "desert",
  "snow",
];

export const WATER_TERRAIN_TYPES: readonly BaseTerrainType[] = [
  "coast",
  "ocean",
  "lake",
];

export function isWaterTerrain(baseTerrain: BaseTerrainType): boolean {
  return baseTerrain === "coast" || baseTerrain === "ocean" || baseTerrain === "lake";
}

export function isLandTerrain(baseTerrain: BaseTerrainType): boolean {
  return !isWaterTerrain(baseTerrain);
}

export type BonusResourceType =
  | "bananas"
  | "cattle"
  | "copper"
  | "crabs"
  | "deer"
  | "fish"
  | "maize"
  | "rice"
  | "sheep"
  | "stone"
  | "wheat";

export type StrategicResourceType =
  | "horses"
  | "iron"
  | "niter"
  | "coal"
  | "oil"
  | "aluminum"
  | "uranium";

export type LuxuryResourceType =
  | "citrus"
  | "cocoa"
  | "coffee"
  | "cotton"
  | "diamonds"
  | "dyes"
  | "furs"
  | "gypsum"
  | "incense"
  | "ivory"
  | "jade"
  | "marble"
  | "mercury"
  | "pearls"
  | "salt"
  | "silk"
  | "silver"
  | "spices"
  | "sugar"
  | "tea"
  | "tobacco"
  | "truffles"
  | "turtles"
  | "whales"
  | "wine";

export type ResourceType =
  | BonusResourceType
  | StrategicResourceType
  | LuxuryResourceType;

export type ResourceCategory = "bonus" | "strategic" | "luxury";

export const BONUS_RESOURCE_TYPES: readonly BonusResourceType[] = [
  "bananas",
  "cattle",
  "copper",
  "crabs",
  "deer",
  "fish",
  "maize",
  "rice",
  "sheep",
  "stone",
  "wheat",
];

export const STRATEGIC_RESOURCE_TYPES: readonly StrategicResourceType[] = [
  "horses",
  "iron",
  "niter",
  "coal",
  "oil",
  "aluminum",
  "uranium",
];

export const LUXURY_RESOURCE_TYPES: readonly LuxuryResourceType[] = [
  "citrus",
  "cocoa",
  "coffee",
  "cotton",
  "diamonds",
  "dyes",
  "furs",
  "gypsum",
  "incense",
  "ivory",
  "jade",
  "marble",
  "mercury",
  "pearls",
  "salt",
  "silk",
  "silver",
  "spices",
  "sugar",
  "tea",
  "tobacco",
  "truffles",
  "turtles",
  "whales",
  "wine",
];

export const RESOURCE_CATEGORY_BY_TYPE: Record<ResourceType, ResourceCategory> = {
  bananas: "bonus",
  cattle: "bonus",
  copper: "bonus",
  crabs: "bonus",
  deer: "bonus",
  fish: "bonus",
  maize: "bonus",
  rice: "bonus",
  sheep: "bonus",
  stone: "bonus",
  wheat: "bonus",
  horses: "strategic",
  iron: "strategic",
  niter: "strategic",
  coal: "strategic",
  oil: "strategic",
  aluminum: "strategic",
  uranium: "strategic",
  citrus: "luxury",
  cocoa: "luxury",
  coffee: "luxury",
  cotton: "luxury",
  diamonds: "luxury",
  dyes: "luxury",
  furs: "luxury",
  gypsum: "luxury",
  incense: "luxury",
  ivory: "luxury",
  jade: "luxury",
  marble: "luxury",
  mercury: "luxury",
  pearls: "luxury",
  salt: "luxury",
  silk: "luxury",
  silver: "luxury",
  spices: "luxury",
  sugar: "luxury",
  tea: "luxury",
  tobacco: "luxury",
  truffles: "luxury",
  turtles: "luxury",
  whales: "luxury",
  wine: "luxury",
};

export function getResourceCategory(resource: ResourceType): ResourceCategory {
  return RESOURCE_CATEGORY_BY_TYPE[resource];
}

export function isStrategicResource(resource: ResourceType): resource is StrategicResourceType {
  return RESOURCE_CATEGORY_BY_TYPE[resource] === "strategic";
}

export type ImprovementType =
  | "farm"
  | "mine"
  | "quarry"
  | "solar_array"
  | "data_hub"
  | "trading_post"
  | "camp"
  | "pasture"
  | "fishing_boats"
  | "plantation"
  | "lumber_mill"
  | "oil_well";

// Unit layer for the slot-based stacking system (ADR-010).
// One unit per layer per tile — MILITARY blocks MILITARY, not CIVILIAN.
export type UnitLayer = "MILITARY" | "CIVILIAN" | "SUPPORT" | "TRADE";

export interface YieldModifier {
  readonly food: number;
  readonly production: number;
  readonly gold: number;
  readonly science: number;
  readonly culture: number;
  readonly faith: number;
}

export interface Improvement {
  readonly type: ImprovementType;
  readonly health: number;
  readonly maxHealth: number;
  readonly yields: YieldModifier;
}

export interface Tile {
  readonly hex_id: HexId;
  readonly coord: HexCoordinate;
  readonly baseTerrain: BaseTerrainType;
  readonly relief?: ReliefType;
  readonly feature: TerrainFeature;
  readonly elevation?: number;
  readonly visibility?: number;
  readonly edges?: Partial<HexEdgeMap>;
  // Optional for backwards-compatibility while the shared tile contract is
  // rolled through protocol, logic, and renderer consumers.
  readonly resource?: ResourceType | null;
  readonly yields: YieldModifier;
  readonly ownerId: string | null;
  readonly improvement: Improvement | ImprovementType | null;
  readonly unitIds: string[];
  readonly cityId: string | null;
}

interface ReliefBearingTileShape {
  readonly relief?: ReliefType | null;
  readonly feature?: TerrainFeature | null;
}

export function resolveReliefFromFeature(
  feature?: TerrainFeature | null,
): ReliefType {
  if (feature === "hills") return "hills";
  if (feature === "mountains" || feature === "volcano") return "mountains";
  return "flat";
}

export function resolveTileRelief(
  tile?: ReliefBearingTileShape | null,
): ReliefType {
  if (!tile) return "flat";
  return tile.relief ?? resolveReliefFromFeature(tile.feature);
}

export function isHillRelief(
  tile?: ReliefBearingTileShape | null,
): boolean {
  return resolveTileRelief(tile) === "hills";
}

export function isMountainRelief(
  tile?: ReliefBearingTileShape | null,
): boolean {
  return resolveTileRelief(tile) === "mountains";
}

export interface Unit {
  readonly unit_id: string;
  readonly owner_id: string;
  readonly type_id: string;
  readonly unit_layer: UnitLayer;
  readonly position: HexId;
  readonly movement_remaining: number;
  readonly max_movement: number;
  readonly facing_direction: number;
  readonly current_health: number;
  readonly max_health: number;
  readonly base_strength: number;
  readonly experience_points: number;
  readonly tags: string[];
  /** Builder charges remaining. Absent = not a charge-based unit. 0 = exhausted. */
  readonly charges?: number;
}
