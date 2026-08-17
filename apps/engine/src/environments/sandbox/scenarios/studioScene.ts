import type { EngineTileSnapshot } from '@civ/protocol';
import type { BaseTerrainType, TerrainFeature } from '@civ/types';
import type { EngineSceneData } from '../../shared/types';

const ZERO_YIELDS = {
  food: 0,
  production: 0,
  gold: 0,
  science: 0,
  culture: 0,
  faith: 0,
} as const;

function createStudioTile(
  q: number,
  r: number,
  baseTerrain: BaseTerrainType,
  visibility: number,
  feature: TerrainFeature = 'none',
): EngineTileSnapshot {
  return {
    hex_id: `${q},${r}`,
    coord: { q, r },
    baseTerrain,
    feature,
    yields: ZERO_YIELDS,
    ownerId: null,
    improvement: null,
    resource: null,
    unitIds: [],
    cityId: null,
    visibility,
  };
}

export function createStudioSceneData(): EngineSceneData {
  const width = 3;
  const height = 3;
  const mapData: Record<string, EngineTileSnapshot> = {
    '0,0': createStudioTile(0, 0, 'plains', 1),
    '1,0': createStudioTile(1, 0, 'grassland', 1),
    '2,0': createStudioTile(2, 0, 'desert', 0.35),
    '0,1': createStudioTile(0, 1, 'tundra', 0),
    '1,1': createStudioTile(1, 1, 'grassland', 1, 'woods'),
    '2,1': createStudioTile(2, 1, 'coast', 0.25),
    '-1,2': createStudioTile(-1, 2, 'snow', 0),
    '0,2': createStudioTile(0, 2, 'plains', 0.5),
    '1,2': createStudioTile(1, 2, 'desert', 1),
  };

  return {
    width,
    height,
    mapData,
    units: [],
  };
}
