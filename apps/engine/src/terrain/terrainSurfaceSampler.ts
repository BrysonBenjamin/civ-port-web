import { axialToWorld, worldToAxial } from '@civ/math';
import type { EngineTileSnapshot } from '@civ/protocol';
import { resolveTileRelief, type ReliefType } from '@civ/types';
import type { EngineRenderProfile } from '../environments/shared/types';
import { getEngineRenderProfileConfig } from '../environments/shared/renderProfiles';
import { HexConstants } from '../constants';
import { TILE_TOP_Y, sampleFastTerrainSurfaceLift } from './reliefProfiles';

export interface TerrainSurfaceSample {
  readonly y: number;
  readonly surfaceLift: number;
  readonly relief: ReliefType;
  readonly tileHexId: string;
}

export interface TerrainSurfaceSampler {
  sample(worldX: number, worldZ: number): TerrainSurfaceSample | null;
}

export function createTerrainSurfaceSampler(
  mapData: Record<string, EngineTileSnapshot>,
  renderProfile: EngineRenderProfile,
): TerrainSurfaceSampler {
  const materialStrategy = getEngineRenderProfileConfig(renderProfile).materialStrategy;

  return {
    sample(worldX, worldZ) {
      const [q, r] = worldToAxial(worldX, worldZ, HexConstants.SIZE);
      const tile = mapData[`${q},${r}`];
      if (!tile) {
        return null;
      }

      const [centerX, centerZ] = axialToWorld(tile.coord.q, tile.coord.r, HexConstants.SIZE);
      const localX = worldX - centerX;
      const localZ = worldZ - centerZ;
      const surface = sampleFastTerrainSurfaceLift(materialStrategy, tile, localX, localZ, HexConstants.SIZE);

      return {
        y: TILE_TOP_Y + surface.surfaceLift,
        surfaceLift: surface.surfaceLift,
        relief: resolveTileRelief(tile),
        tileHexId: tile.hex_id,
      };
    },
  };
}

export function sampleTerrainSurfaceY(
  sampler: TerrainSurfaceSampler | undefined,
  worldX: number,
  worldZ: number,
  fallbackY = TILE_TOP_Y,
): number {
  return sampler?.sample(worldX, worldZ)?.y ?? fallbackY;
}
