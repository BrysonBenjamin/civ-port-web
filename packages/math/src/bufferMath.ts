import type { Tile, BaseTerrainType, TerrainFeature } from "@civ/types";

type BufferTile = Tile & {
  readonly visibility?: number;
  readonly elevation?: number;
};

export const TILE_VISIBILITY_UNEXPLORED = 0 as const;
export const TILE_VISIBILITY_FOG_OF_WAR = 1 as const;
export const TILE_VISIBILITY_VISIBLE = 2 as const;

export const TILE_BUFFER_STRIDE = 6 as const;

export const TILE_BUFFER_OFFSETS = {
  q: 0,
  r: 1,
  terrainType: 2,
  elevation: 3,
  featureType: 4,
  visibility: 5,
} as const;

export const TERRAIN_TYPE_IDS: Record<BaseTerrainType, number> = {
  plains: 1,
  grassland: 2,
  tundra: 3,
  desert: 4,
  ocean: 5,
  snow: 6,
  coast: 7,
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
  volcanic_soil: 11,
};

const BASE_ELEVATION_BY_TERRAIN: Record<BaseTerrainType, number> = {
  plains: 0.34,
  grassland: 0.38,
  tundra: 0.44,
  desert: 0.28,
  ocean: 0.0,
  snow: 0.5,
  coast: 0.04,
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
  volcanic_soil: 0.08,
};

function clampUnit(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function encodeTerrainType(baseTerrain: BaseTerrainType): number {
  return TERRAIN_TYPE_IDS[baseTerrain] ?? TERRAIN_TYPE_IDS.ocean;
}

export function encodeFeatureType(feature: TerrainFeature): number {
  return FEATURE_TYPE_IDS[feature] ?? FEATURE_TYPE_IDS.none;
}

export function resolveTileElevation(
  baseTerrain: BaseTerrainType,
  feature: TerrainFeature,
  elevation?: number,
): number {
  if (typeof elevation === "number" && Number.isFinite(elevation)) {
    return clampUnit(elevation);
  }

  const baseElevation = BASE_ELEVATION_BY_TERRAIN[baseTerrain] ?? 0;
  const featureDelta = FEATURE_ELEVATION_DELTA[feature] ?? 0;
  return clampUnit(baseElevation + featureDelta);
}

export function generateMapBuffer(width: number, height: number, mapData: Record<string, Tile>): Float32Array {
  const buffer = new Float32Array(width * height * TILE_BUFFER_STRIDE);

  let i = 0;
  for (let row = 0; row < height; row++) {
    const qOffset = Math.floor(row / 2);
    for (let col = -qOffset; col < width - qOffset; col++) {
      const q = col;
      const r = row;
      const idx = i * TILE_BUFFER_STRIDE;
      const hexId = `${q},${r}`;
      const tile = mapData[hexId] as BufferTile | undefined;

      buffer[idx + TILE_BUFFER_OFFSETS.q] = q;
      buffer[idx + TILE_BUFFER_OFFSETS.r] = r;

      if (tile) {
        const feature = tile.feature ?? "none";
        buffer[idx + TILE_BUFFER_OFFSETS.terrainType] = encodeTerrainType(tile.baseTerrain);
        buffer[idx + TILE_BUFFER_OFFSETS.elevation] = resolveTileElevation(
          tile.baseTerrain,
          feature,
          tile.elevation,
        );
        buffer[idx + TILE_BUFFER_OFFSETS.featureType] = encodeFeatureType(feature);
        // Visibility/elevation may be injected by the portal layer before IPC serialization.
        // Numeric visibility bands map to the logic states:
        //   0 = unexplored, 1 = fog_of_war, 2 = visible.
        buffer[idx + TILE_BUFFER_OFFSETS.visibility] = tile.visibility ?? TILE_VISIBILITY_VISIBLE;
      } else {
        buffer[idx + TILE_BUFFER_OFFSETS.terrainType] = TERRAIN_TYPE_IDS.ocean;
        buffer[idx + TILE_BUFFER_OFFSETS.elevation] = 0.0;
        buffer[idx + TILE_BUFFER_OFFSETS.featureType] = FEATURE_TYPE_IDS.none;
        buffer[idx + TILE_BUFFER_OFFSETS.visibility] = TILE_VISIBILITY_UNEXPLORED;
      }

      i++;
    }
  }

  return buffer;
}
