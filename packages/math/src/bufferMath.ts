import {
  BONUS_RESOURCE_TYPES,
  createHexEdges,
  isMountainRelief,
  isHillRelief,
  LUXURY_RESOURCE_TYPES,
  OWNED_HEX_EDGES,
  resolveTileRelief,
  STRATEGIC_RESOURCE_TYPES,
  type BaseTerrainType,
  type HexEdgeMap,
  type HexEdgeType,
  type ReliefType,
  type ResourceType,
  type TerrainFeature,
  type Tile,
} from "@civ/types";
import { parseHexKey } from "./hexMath";

type BufferTile = Tile & {
  readonly visibility?: number;
  readonly elevation?: number;
};

export const TILE_VISIBILITY_UNEXPLORED = 0 as const;
export const TILE_VISIBILITY_FOG_OF_WAR = 1 as const;
export const TILE_VISIBILITY_VISIBLE = 2 as const;

export const TILE_BUFFER_STRIDE = 8 as const;

export const TILE_BUFFER_OFFSETS = {
  q: 0,
  r: 1,
  terrainType: 2,
  elevation: 3,
  featureType: 4,
  visibility: 5,
  edgeMask: 6,
  resourceId: 7,
} as const;

export const TERRAIN_TYPE_IDS: Record<BaseTerrainType, number> = {
  plains: 1,
  grassland: 2,
  tundra: 3,
  desert: 4,
  ocean: 5,
  snow: 6,
  coast: 7,
  lake: 8,
};

export const FEATURE_TYPE_IDS: Record<TerrainFeature, number> = {
  none: 0,
  woods: 1,
  hills: 2,
  rainforest: 3,
  marsh: 4,
  mountains: 5,
  reef: 6,
  geothermal_fissure: 7,
  floodplains: 8,
  ice: 9,
  oasis: 10,
  volcano: 11,
  volcanic_soil: 12,
};

export const RELIEF_TYPE_IDS: Record<ReliefType, number> = {
  flat: 0,
  hills: FEATURE_TYPE_IDS.hills,
  mountains: FEATURE_TYPE_IDS.mountains,
};

export const EDGE_TYPE_IDS: Record<HexEdgeType, number> = {
  flat: 0,
  river: 1,
  cliff: 2,
};

const RESOURCE_TYPE_ORDER = [
  ...BONUS_RESOURCE_TYPES,
  ...STRATEGIC_RESOURCE_TYPES,
  ...LUXURY_RESOURCE_TYPES,
] as const;

export const RESOURCE_TYPE_IDS = Object.fromEntries(
  RESOURCE_TYPE_ORDER.map((resource, index) => [resource, index + 1]),
) as Record<ResourceType, number>;

export const TERRAIN_ID_TO_TYPE = Object.fromEntries(
  Object.entries(TERRAIN_TYPE_IDS).map(([terrain, id]) => [id, terrain]),
) as Record<number, BaseTerrainType>;

export const FEATURE_ID_TO_TYPE = Object.fromEntries(
  Object.entries(FEATURE_TYPE_IDS).map(([feature, id]) => [id, feature]),
) as Record<number, TerrainFeature>;

export const RELIEF_ID_TO_TYPE = Object.fromEntries(
  Object.entries(RELIEF_TYPE_IDS).map(([relief, id]) => [id, relief]),
) as Record<number, ReliefType>;

export const RESOURCE_ID_TO_TYPE = Object.fromEntries(
  Object.entries(RESOURCE_TYPE_IDS).map(([resource, id]) => [id, resource]),
) as Record<number, ResourceType>;

const BASE_ELEVATION_BY_TERRAIN: Record<BaseTerrainType, number> = {
  plains: 0.34,
  grassland: 0.38,
  tundra: 0.44,
  desert: 0.28,
  ocean: 0.0,
  snow: 0.5,
  coast: 0.04,
  lake: 0.08,
};

const FEATURE_ELEVATION_DELTA: Record<TerrainFeature, number> = {
  none: 0.0,
  woods: 0.03,
  hills: 0.18,
  rainforest: 0.05,
  marsh: -0.08,
  mountains: 0.42,
  reef: 0.02,
  geothermal_fissure: 0.12,
  floodplains: -0.04,
  ice: 0.01,
  oasis: 0.02,
  volcano: 0.46,
  volcanic_soil: 0.08,
};

const EDGE_MASK_RADIX = 4;

function clampUnit(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function encodeTerrainType(baseTerrain: BaseTerrainType): number {
  return TERRAIN_TYPE_IDS[baseTerrain] ?? TERRAIN_TYPE_IDS.ocean;
}

export function encodeFeatureType(feature: TerrainFeature): number {
  return FEATURE_TYPE_IDS[feature] ?? FEATURE_TYPE_IDS.none;
}

export function encodeReliefType(relief: ReliefType): number {
  return RELIEF_TYPE_IDS[relief] ?? RELIEF_TYPE_IDS.flat;
}

export function encodeEdgeType(edge: HexEdgeType): number {
  return EDGE_TYPE_IDS[edge] ?? EDGE_TYPE_IDS.flat;
}

export function encodeEdgeMask(edges?: Partial<HexEdgeMap> | null): number {
  const resolved = createHexEdges(edges);

  return OWNED_HEX_EDGES.reduce((mask, edge, index) => {
    return mask + (encodeEdgeType(resolved[edge]) * (EDGE_MASK_RADIX ** index));
  }, 0);
}

export function decodeEdgeMask(mask: number): HexEdgeMap {
  const safeMask = Number.isFinite(mask) ? Math.max(0, Math.floor(mask)) : 0;
  const resolved = createHexEdges();

  OWNED_HEX_EDGES.forEach((edge, index) => {
    const encoded = Math.floor(safeMask / (EDGE_MASK_RADIX ** index)) % EDGE_MASK_RADIX;
    resolved[edge] = (
      Object.entries(EDGE_TYPE_IDS).find(([, value]) => value === encoded)?.[0] ?? "flat"
    ) as HexEdgeType;
  });

  return resolved;
}

export function encodeResourceType(resource?: ResourceType | null): number {
  if (!resource) return 0;
  return RESOURCE_TYPE_IDS[resource] ?? 0;
}

function resolveEffectiveFeatureForEncoding(
  tile: Pick<BufferTile, "feature" | "relief">,
): TerrainFeature {
  if (tile.feature === "volcano") {
    return "volcano";
  }

  if (isMountainRelief(tile)) {
    return "mountains";
  }

  // Woods and rainforest on hills retain their feature type so the shader
  // applies forest surface coloring. Hill relief is still detected by the
  // shader via the elevation field (hillReliefMask), so geometry is unaffected.
  if (tile.feature === "woods" || tile.feature === "rainforest") {
    return tile.feature;
  }

  if (isHillRelief(tile)) {
    return "hills";
  }

  return tile.feature ?? "none";
}

export function resolveTileElevation(
  baseTerrain: BaseTerrainType,
  feature: TerrainFeature,
  elevation?: number,
  relief?: ReliefType,
): number {
  if (typeof elevation === "number" && Number.isFinite(elevation)) {
    return clampUnit(elevation);
  }

  const baseElevation = BASE_ELEVATION_BY_TERRAIN[baseTerrain] ?? 0;
  const effectiveFeature = resolveEffectiveFeatureForEncoding({
    feature,
    relief,
  });
  const featureDelta = FEATURE_ELEVATION_DELTA[effectiveFeature] ?? 0;
  return clampUnit(baseElevation + featureDelta);
}

export function generateMapBuffer(width: number, height: number, mapData: Record<string, Tile>): Float32Array {
  const buffer = new Float32Array(width * height * TILE_BUFFER_STRIDE);
  const tileEntries = Object.entries(mapData)
    .map(([hexId, tile]) => ({
      coord: tile.coord ?? parseHexKey(hexId),
      tile: tile as BufferTile,
    }))
    .sort((a, b) => (a.coord.r - b.coord.r) || (a.coord.q - b.coord.q));
  const expectedTileCount = width * height;

  for (let i = 0; i < expectedTileCount; i++) {
    const idx = i * TILE_BUFFER_STRIDE;
    const entry = tileEntries[i];
    const q = entry?.coord.q ?? (i % Math.max(width, 1));
    const r = entry?.coord.r ?? Math.floor(i / Math.max(width, 1));
    const tile = entry?.tile;

    buffer[idx + TILE_BUFFER_OFFSETS.q] = q;
    buffer[idx + TILE_BUFFER_OFFSETS.r] = r;

    if (tile) {
      const feature = tile.feature ?? "none";
      const relief = resolveTileRelief(tile);
      const encodedFeature = resolveEffectiveFeatureForEncoding({
        feature,
        relief,
      });
      buffer[idx + TILE_BUFFER_OFFSETS.terrainType] = encodeTerrainType(tile.baseTerrain);
      buffer[idx + TILE_BUFFER_OFFSETS.elevation] = resolveTileElevation(
        tile.baseTerrain,
        feature,
        tile.elevation,
        relief,
      );
      buffer[idx + TILE_BUFFER_OFFSETS.featureType] = encodeFeatureType(encodedFeature);
      // Visibility/elevation may be injected by the portal layer before IPC serialization.
      // Numeric visibility bands map to the logic states:
      //   0 = unexplored, 1 = fog_of_war, 2 = visible.
      buffer[idx + TILE_BUFFER_OFFSETS.visibility] = tile.visibility ?? TILE_VISIBILITY_VISIBLE;
      buffer[idx + TILE_BUFFER_OFFSETS.edgeMask] = encodeEdgeMask(tile.edges);
      buffer[idx + TILE_BUFFER_OFFSETS.resourceId] = encodeResourceType(tile.resource);
    } else {
      buffer[idx + TILE_BUFFER_OFFSETS.terrainType] = TERRAIN_TYPE_IDS.ocean;
      buffer[idx + TILE_BUFFER_OFFSETS.elevation] = 0.0;
      buffer[idx + TILE_BUFFER_OFFSETS.featureType] = FEATURE_TYPE_IDS.none;
      buffer[idx + TILE_BUFFER_OFFSETS.visibility] = TILE_VISIBILITY_UNEXPLORED;
      buffer[idx + TILE_BUFFER_OFFSETS.edgeMask] = encodeEdgeMask();
      buffer[idx + TILE_BUFFER_OFFSETS.resourceId] = 0.0;
    }
  }

  return buffer;
}
