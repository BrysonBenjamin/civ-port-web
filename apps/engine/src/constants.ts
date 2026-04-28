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

// Computes the world-space bounding box of the flat-top axial hex grid using the
// same shared layout as the terrain mesh, picker, and standalone sandbox generator.
export function computeWorldBounds(width: number, height: number): WorldBounds {
  const SIZE = HexConstants.SIZE;
  const SQRT3 = Math.sqrt(3);
  let minX = Infinity, maxX = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;

  for (let row = 0; row < height; row++) {
    const qOffset = Math.floor(row / 2);
    for (let col = -qOffset; col < width - qOffset; col++) {
      const q = col;
      const r = row;
      const x = 1.5 * q * SIZE;
      const z = SQRT3 * (r + q / 2) * SIZE;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
  }

  // Add one hex-radius of margin on each side so edge tiles are not clipped
  const margin = HexConstants.SIZE * 1.0;
  minX -= margin; maxX += margin;
  minZ -= margin; maxZ += margin;

  const worldWidth  = maxX - minX;
  const worldHeight = maxZ - minZ;
  return {
    minX, maxX, minZ, maxZ,
    centerX: (minX + maxX) / 2,
    centerZ: (minZ + maxZ) / 2,
    worldWidth,
    worldHeight,
    mapWidth: width,
    mapHeight: height,
  };
}

