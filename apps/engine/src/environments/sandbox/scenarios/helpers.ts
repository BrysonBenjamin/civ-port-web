import {
  TILE_VISIBILITY_FOG_OF_WAR,
  TILE_VISIBILITY_UNEXPLORED,
  TILE_VISIBILITY_VISIBLE,
} from '@civ/math';
import type { EngineTileSnapshot } from '@civ/protocol';
import type {
  BaseTerrainType,
  HexEdgeMap,
  ReliefType,
  TerrainFeature,
  Unit,
  UnitLayer,
} from '@civ/types';
import { createHexEdges } from '@civ/types';
import type { EngineSceneData } from '../../shared/types';

const ZERO_YIELDS = {
  food: 0,
  production: 0,
  gold: 0,
  science: 0,
  culture: 0,
  faith: 0,
} as const;

const DEFAULT_STRESS_GRID_SIZE = 42;

export type FogVisibilityMode =
  | 'visibility-bands'
  | 'all-visible'
  | 'all-fog'
  | 'all-unexplored';

interface TileSnapshotOptions {
  baseTerrain?: BaseTerrainType;
  relief?: ReliefType;
  feature?: TerrainFeature;
  visibility?: number;
  elevation?: number;
  edges?: Partial<HexEdgeMap> | null;
}

interface MockUnitOptions {
  typeId?: string;
  layer?: UnitLayer;
  ownerId?: string;
}

function resolveCenteredQ(width: number, r: number): number {
  return Math.floor(width / 2) - Math.floor(r / 2);
}

export function clampUnit(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function forEachScenarioTile(
  width: number,
  height: number,
  visit: (q: number, r: number) => void,
): void {
  for (let row = 0; row < height; row += 1) {
    const qOffset = Math.floor(row / 2);
    for (let col = -qOffset; col < width - qOffset; col += 1) {
      visit(col, row);
    }
  }
}

export function createTileSnapshot(
  q: number,
  r: number,
  {
    baseTerrain = 'plains',
    relief,
    feature = 'none',
    visibility = TILE_VISIBILITY_VISIBLE,
    elevation,
    edges,
  }: TileSnapshotOptions = {},
): EngineTileSnapshot {
  return {
    hex_id: `${q},${r}`,
    coord: { q, r },
    baseTerrain,
    relief,
    feature,
    yields: ZERO_YIELDS,
    ownerId: null,
    improvement: null,
    resource: null,
    edges: createHexEdges(edges),
    unitIds: [],
    cityId: null,
    visibility,
    elevation,
  };
}

export function createMockUnit(
  unitId: string,
  q: number,
  r: number,
  {
    typeId = 'WARRIOR',
    layer = 'MILITARY',
    ownerId = layer === 'CIVILIAN' ? 'sandbox-player-b' : 'sandbox-player-a',
  }: MockUnitOptions = {},
): Unit {
  return {
    unit_id: unitId,
    owner_id: ownerId,
    type_id: typeId,
    unit_layer: layer,
    position: `${q},${r}`,
    movement_remaining: 2,
    max_movement: 2,
    facing_direction: 0,
    current_health: 100,
    max_health: 100,
    base_strength: 20,
    experience_points: 0,
    tags: [],
  };
}

function resolveVisibilityBand(value: number): number {
  if (value <= 0) return TILE_VISIBILITY_UNEXPLORED;
  if (value < 0.45) return TILE_VISIBILITY_FOG_OF_WAR;
  return TILE_VISIBILITY_VISIBLE;
}

function buildIslandTile(
  q: number,
  r: number,
  width: number,
  height: number,
  centerQ: number,
  centerR: number,
): EngineTileSnapshot {
  const qOffset = Math.floor(r / 2);
  const screenCol = q + qOffset;
  const normalizedX = width > 1 ? screenCol / (width - 1) : 0;
  const normalizedY = height > 1 ? r / (height - 1) : 0;
  const radialDistance = Math.hypot(normalizedX - 0.5, normalizedY - 0.5);
  const ringNoise =
    Math.sin(q * 0.11) * 0.16 +
    Math.cos(r * 0.09) * 0.18 +
    Math.sin((q + r) * 0.05) * 0.12;
  const landMask = 1 - radialDistance * 1.55 + ringNoise * 0.55;
  const ridgeSignal =
    Math.abs(
      Math.sin(q * 0.23) * 0.95 +
      Math.cos(r * 0.19) * 0.65 +
      Math.sin((q - r) * 0.11) * 0.55,
    ) -
    radialDistance * 0.42 +
    ringNoise * 0.3;

  const baseTerrain: BaseTerrainType =
    landMask < -0.08
      ? 'ocean'
      : landMask > 0.62
        ? 'grassland'
        : landMask > 0.18
          ? 'plains'
          : 'desert';

  const feature: TerrainFeature =
    baseTerrain === 'ocean'
      ? 'none'
      : ridgeSignal > 0.92 && landMask > 0.12
        ? 'mountains'
        : landMask > 0.82
          ? 'rainforest'
          : landMask > 0.5 && (q + r) % 3 === 0
            ? 'woods'
            : 'none';

  const revealDistance = Math.hypot(q - centerQ, r - centerR);
  const visibility = resolveVisibilityBand(1 - revealDistance / 30);

  return createTileSnapshot(q, r, {
    baseTerrain,
    feature,
    visibility,
    elevation: baseTerrain === 'ocean'
      ? 0.02
      : clampUnit(0.25 + landMask * 0.28),
  });
}

export function buildLargeIslandScene(): EngineSceneData {
  const width = 64;
  const height = 64;
  const mapData: Record<string, EngineTileSnapshot> = {};
  const centerR = Math.floor(height / 2);
  const centerQ = resolveCenteredQ(width, centerR);

  forEachScenarioTile(width, height, (q, r) => {
    mapData[`${q},${r}`] = buildIslandTile(q, r, width, height, centerQ, centerR);
  });

  return {
    width,
    height,
    mapData,
    units: [
      createMockUnit('island-warrior', centerQ, centerR),
      createMockUnit('island-scout', centerQ + 4, centerR - 3, {
        typeId: 'SCOUT',
        layer: 'CIVILIAN',
      }),
    ],
  };
}

export function buildAllDesertScene(): EngineSceneData {
  const width = 28;
  const height = 28;
  const mapData: Record<string, EngineTileSnapshot> = {};

  forEachScenarioTile(width, height, (q, r) => {
    const duneWave = Math.sin(q * 0.24) * 0.08 + Math.cos(r * 0.19) * 0.06;
    mapData[`${q},${r}`] = createTileSnapshot(q, r, {
      baseTerrain: 'desert',
      elevation: clampUnit(0.22 + duneWave),
    });
  });

  return {
    width,
    height,
    mapData,
    units: [],
  };
}

export function buildFogOfWarScene({
  width = 32,
  height = 32,
  revealRadius,
  fogRadius,
  visibilityMode,
}: {
  width?: number;
  height?: number;
  revealRadius: number;
  fogRadius: number;
  visibilityMode: FogVisibilityMode;
}): EngineSceneData {
  const mapData: Record<string, EngineTileSnapshot> = {};
  const centerR = Math.floor(height / 2);
  const centerQ = resolveCenteredQ(width, centerR);

  forEachScenarioTile(width, height, (q, r) => {
    const tile = buildIslandTile(q, r, width, height, centerQ, centerR);
    const distance = Math.hypot(q - centerQ, r - centerR);

    const visibility =
      visibilityMode === 'all-visible'
        ? TILE_VISIBILITY_VISIBLE
        : visibilityMode === 'all-fog'
          ? TILE_VISIBILITY_FOG_OF_WAR
          : visibilityMode === 'all-unexplored'
            ? TILE_VISIBILITY_UNEXPLORED
            : distance <= revealRadius
              ? TILE_VISIBILITY_VISIBLE
              : distance <= revealRadius + fogRadius
                ? TILE_VISIBILITY_FOG_OF_WAR
                : TILE_VISIBILITY_UNEXPLORED;

    mapData[`${q},${r}`] = {
      ...tile,
      visibility,
    };
  });

  return {
    width,
    height,
    mapData,
    units: [],
  };
}

function resolveStressGridSize(unitCount: number): number {
  const estimatedSide = Math.ceil(Math.sqrt(Math.max(unitCount, 1))) + 8;
  return Math.max(DEFAULT_STRESS_GRID_SIZE, estimatedSide);
}

function buildUnitStressMap(width: number, height: number): Record<string, EngineTileSnapshot> {
  const mapData: Record<string, EngineTileSnapshot> = {};

  forEachScenarioTile(width, height, (q, r) => {
    const stripe = Math.sin(q * 0.2) + Math.cos(r * 0.14);
    const baseTerrain: BaseTerrainType = stripe > 0.4 ? 'grassland' : 'plains';
    const feature: TerrainFeature = (q + r) % 5 === 0 ? 'woods' : 'none';
    mapData[`${q},${r}`] = createTileSnapshot(q, r, {
      baseTerrain,
      feature,
      elevation: clampUnit(0.3 + stripe * 0.05),
    });
  });

  return mapData;
}

function buildUnitStressUnits(
  width: number,
  height: number,
  unitCount: number,
  movementPhase: number,
): Unit[] {
  const unitTypes = ['WARRIOR', 'SCOUT', 'ARCHER', 'SETTLER'] as const;
  const traversableHexes: Array<{ q: number; r: number }> = [];

  forEachScenarioTile(width, height, (q, r) => {
    if ((q + r) % 2 === 0) {
      traversableHexes.push({ q, r });
    }
  });

  return Array.from({ length: unitCount }, (_, index) => {
    const hex = traversableHexes[(index * 7 + movementPhase * 5) % traversableHexes.length];
    const typeId = unitTypes[index % unitTypes.length];
    const layer: UnitLayer = typeId === 'SETTLER' ? 'CIVILIAN' : 'MILITARY';

    return createMockUnit(`stress-unit-${index + 1}`, hex.q, hex.r, {
      typeId,
      layer,
      ownerId: index % 2 === 0 ? 'stress-player-a' : 'stress-player-b',
    });
  });
}

export function buildUnitStressScene({
  unitCount,
  movementPhase,
}: {
  unitCount: number;
  movementPhase: number;
}): EngineSceneData {
  const width = resolveStressGridSize(unitCount);
  const height = resolveStressGridSize(unitCount);

  return {
    width,
    height,
    mapData: buildUnitStressMap(width, height),
    units: buildUnitStressUnits(width, height, unitCount, movementPhase),
  };
}
