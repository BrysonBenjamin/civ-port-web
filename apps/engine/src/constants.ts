import { axialToWorld, parseHexKey } from '@civ/math';
import type { HexCoordinate } from '@civ/types';

export const HexConstants = {
  SIZE: 1.0,
  WATER_LEVEL: -.1,
  BASE_LAND_ELEV: 100,
  GRID_W: 64,
  GRID_H: 64,
  TERRAIN_SUBDIVISIONS: 150,
  TERRAIN_NORMAL_SAMPLE_OFFSET: 0.18,
  TERRAIN_NORMAL_UV_EPSILON: 1 / 2048,
  TACTICAL_GRID_WIDTH: 0.03,
} as const;

export interface WorldBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  centerX: number;
  centerZ: number;
  worldWidth: number;
  worldHeight: number;
  mapWidth: number;
  mapHeight: number;
}

function buildWorldBoundsFromCoords(coords: readonly HexCoordinate[]): WorldBounds | null {
  if (coords.length === 0) {
    return null;
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (const coord of coords) {
    const [x, z] = axialToWorld(coord.q, coord.r, HexConstants.SIZE);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }

  const margin = HexConstants.SIZE * 1.0;
  minX -= margin;
  maxX += margin;
  minZ -= margin;
  maxZ += margin;

  const worldWidth = maxX - minX;
  const worldHeight = maxZ - minZ;
  const mapWidth = new Set(coords.map((coord) => coord.q)).size;
  const mapHeight = new Set(coords.map((coord) => coord.r)).size;

  return {
    minX,
    maxX,
    minZ,
    maxZ,
    centerX: (minX + maxX) / 2,
    centerZ: (minZ + maxZ) / 2,
    worldWidth,
    worldHeight,
    mapWidth,
    mapHeight,
  };
}

// Computes the world-space bounding box of the flat-top axial hex grid using the
// same shared layout as the terrain mesh, picker, and standalone sandbox generator.
export function computeWorldBounds(width: number, height: number): WorldBounds {
  const coords: HexCoordinate[] = [];

  for (let row = 0; row < height; row++) {
    const qOffset = Math.floor(row / 2);
    for (let col = -qOffset; col < width - qOffset; col++) {
      coords.push({ q: col, r: row });
    }
  }

  const bounds = buildWorldBoundsFromCoords(coords);
  if (!bounds) {
    throw new Error('Cannot compute bounds for an empty grid.');
  }

  return {
    ...bounds,
    mapWidth: width,
    mapHeight: height,
  };
}

export function computeWorldBoundsFromMapData(
  mapData: Record<string, { coord?: HexCoordinate }>,
): WorldBounds | null {
  const coords = Object.entries(mapData).map(([hexId, tile]) => tile.coord ?? parseHexKey(hexId));
  return buildWorldBoundsFromCoords(coords);
}
