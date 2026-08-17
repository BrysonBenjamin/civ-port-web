import type { ComponentType } from 'react';
import type { EngineSceneData } from '../../shared/types';
import { DEFAULT_WORLDGEN_SETTINGS } from '@civ/logic';
import type {
  BaseTerrainType,
  HexEdgeMap,
  ImprovementType,
  ReliefType,
  ResourceType,
  TerrainFeature,
  Unit,
  UnitLayer,
  YieldModifier,
} from '@civ/types';
import {
  BONUS_RESOURCE_TYPES,
  LUXURY_RESOURCE_TYPES,
  STRATEGIC_RESOURCE_TYPES,
  createHexEdges,
  isWaterTerrain,
} from '@civ/types';
import type { EngineTileSnapshot } from '@civ/protocol';
import { BiomeInspectorScenario } from './terrain/BiomeInspectorScenario';
import { CityBorderVisualSandboxScenario } from './terrain/CityBorderVisualSandboxScenario';
import { HexOverlayPreviewScenario } from './terrain/HexOverlayPreviewScenario';
import { RiverEdgeViewerScenario } from './terrain/RiverEdgeViewerScenario';
import { WorldgenStageReplayScenario } from './terrain/WorldgenStageReplayScenario';
import { WorldgenSeedPlaygroundScenario } from './terrain/WorldgenSeedPlaygroundScenario';

const ZERO_YIELDS = {
  food: 0,
  production: 0,
  gold: 0,
  science: 0,
  culture: 0,
  faith: 0,
} as const;

interface TileSnapshotOptions {
  baseTerrain?: BaseTerrainType;
  relief?: ReliefType;
  feature?: TerrainFeature;
  visibility?: number;
  elevation?: number;
  edges?: Partial<HexEdgeMap> | null;
  resource?: ResourceType | null;
  improvement?: ImprovementType | null;
  ownerId?: string | null;
  cityId?: string | null;
  yields?: Partial<YieldModifier>;
}

function createTileSnapshot(
  q: number,
  r: number,
  {
    baseTerrain = 'plains',
    relief,
    feature = 'none',
    visibility = 1,
    elevation,
    edges,
    resource = null,
    improvement = null,
    ownerId = null,
    cityId = null,
    yields,
  }: TileSnapshotOptions = {},
): EngineTileSnapshot {
  return {
    hex_id: `${q},${r}`,
    coord: { q, r },
    baseTerrain,
    relief,
    feature,
    yields: {
      ...ZERO_YIELDS,
      ...(yields ?? {}),
    },
    ownerId,
    improvement,
    resource,
    edges: createHexEdges(edges),
    unitIds: [],
    cityId,
    visibility,
    elevation,
  };
}

function createMockUnit(
  unitId: string,
  q: number,
  r: number,
  options: {
    typeId?: string;
    layer?: UnitLayer;
    ownerId?: string;
  } = {},
): Unit {
  const layer = options.layer ?? 'MILITARY';
  return {
    unit_id: unitId,
    owner_id: options.ownerId ?? (layer === 'CIVILIAN' ? 'player-b' : 'player-a'),
    type_id: options.typeId ?? (layer === 'CIVILIAN' ? 'SCOUT' : 'WARRIOR'),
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

function forEachTile(
  width: number,
  height: number,
  visit: (q: number, r: number) => void,
): void {
  for (let row = 0; row < height; row++) {
    const qOffset = Math.floor(row / 2);
    for (let col = -qOffset; col < width - qOffset; col++) {
      visit(col, row);
    }
  }
}

function clampVisibility(value: number): number {
  return Math.max(0, Math.min(1, value));
}

const LOW_POLY_IMPROVEMENT_TYPES: readonly ImprovementType[] = [
  'farm',
  'mine',
  'quarry',
  'solar_array',
  'data_hub',
  'trading_post',
  'camp',
  'pasture',
  'fishing_boats',
  'plantation',
  'lumber_mill',
  'oil_well',
];

const ALL_RESOURCE_TYPES = [
  ...BONUS_RESOURCE_TYPES,
  ...STRATEGIC_RESOURCE_TYPES,
  ...LUXURY_RESOURCE_TYPES,
] as const satisfies readonly ResourceType[];

function resolveGalleryVisibility(col: number): number {
  if (col >= 12) return 0;
  if (col >= 8) return 1;
  return 2;
}

function resolveResourceFixture(resource: ResourceType): TileSnapshotOptions {
  switch (resource) {
    case 'crabs':
    case 'fish':
    case 'pearls':
    case 'turtles':
      return { baseTerrain: 'coast', relief: 'flat', elevation: 0.06 };
    case 'whales':
      return { baseTerrain: 'ocean', relief: 'flat', elevation: 0.05 };
    case 'bananas':
    case 'cocoa':
    case 'coffee':
    case 'dyes':
    case 'spices':
    case 'sugar':
      return { baseTerrain: 'plains', relief: 'flat', feature: 'rainforest', elevation: 0.34 };
    case 'deer':
    case 'furs':
    case 'truffles':
      return { baseTerrain: 'plains', relief: 'flat', feature: 'woods', elevation: 0.36 };
    case 'incense':
      return { baseTerrain: 'desert', relief: 'flat', elevation: 0.32 };
    case 'rice':
      return { baseTerrain: 'grassland', relief: 'flat', feature: 'marsh', elevation: 0.24 };
    case 'stone':
    case 'copper':
    case 'iron':
    case 'niter':
    case 'coal':
    case 'aluminum':
    case 'uranium':
    case 'silver':
    case 'mercury':
    case 'diamonds':
    case 'jade':
    case 'marble':
    case 'gypsum':
    case 'salt':
      return { baseTerrain: 'plains', relief: 'hills', elevation: 0.58 };
    case 'oil':
      return { baseTerrain: 'desert', relief: 'flat', elevation: 0.28 };
    case 'sheep':
      return { baseTerrain: 'plains', relief: 'hills', elevation: 0.56 };
    case 'tea':
      return { baseTerrain: 'grassland', relief: 'hills', elevation: 0.54 };
    default:
      return { baseTerrain: 'grassland', relief: 'flat', elevation: 0.34 };
  }
}

function resolveResourceYieldAccent(resource: ResourceType): Partial<YieldModifier> {
  if (BONUS_RESOURCE_TYPES.includes(resource as typeof BONUS_RESOURCE_TYPES[number])) {
    return { food: 2 };
  }

  if (STRATEGIC_RESOURCE_TYPES.includes(resource as typeof STRATEGIC_RESOURCE_TYPES[number])) {
    return { production: 2 };
  }

  return { gold: 2 };
}

function resolveImprovementFixture(
  improvement: ImprovementType,
): TileSnapshotOptions {
  switch (improvement) {
    case 'farm':
      return { baseTerrain: 'plains', relief: 'flat', resource: 'wheat', elevation: 0.32, yields: { food: 2 } };
    case 'mine':
      return { baseTerrain: 'plains', relief: 'hills', resource: 'iron', elevation: 0.58, yields: { food: 1, production: 1 } };
    case 'quarry':
      return { baseTerrain: 'plains', relief: 'hills', resource: 'stone', elevation: 0.56, yields: { food: 2 } };
    case 'solar_array':
      return { baseTerrain: 'desert', relief: 'flat', elevation: 0.28, yields: { production: 3 } };
    case 'data_hub':
      return { baseTerrain: 'grassland', relief: 'flat', elevation: 0.3, yields: { science: 3 } };
    case 'trading_post':
      return { baseTerrain: 'plains', relief: 'flat', elevation: 0.3, yields: { gold: 3 } };
    case 'camp':
      return { baseTerrain: 'plains', relief: 'flat', feature: 'woods', resource: 'deer', elevation: 0.34, yields: { food: 1, gold: 1 } };
    case 'pasture':
      return { baseTerrain: 'grassland', relief: 'flat', resource: 'sheep', elevation: 0.32, yields: { food: 2 } };
    case 'fishing_boats':
      return { baseTerrain: 'coast', relief: 'flat', resource: 'fish', elevation: 0.05, yields: { food: 2, gold: 1 } };
    case 'plantation':
      return { baseTerrain: 'plains', relief: 'flat', resource: 'sugar', feature: 'rainforest', elevation: 0.34, yields: { food: 1, gold: 2 } };
    case 'lumber_mill':
      return { baseTerrain: 'plains', relief: 'hills', feature: 'woods', elevation: 0.52, yields: { food: 2, science: 1 } };
    case 'oil_well':
      return { baseTerrain: 'desert', relief: 'flat', resource: 'oil', elevation: 0.28, yields: { production: 2, gold: 1 } };
  }
}

function makeWrappedLowPolyWorldgen() {
  return {
    ...DEFAULT_WORLDGEN_SETTINGS,
    isWrapped: true,
    mapSize: 32,
  };
}

export interface SandboxScenarioDefinition {
  id: 'all-desert' | 'city-border-visual-sandbox' | 'hex-overlay-preview' | 'large-island' | 'low-poly-feature-legality-review' | 'low-poly-gameplay-fixture' | 'low-poly-resource-improvement-gallery' | 'relief-stress-test' | 'single-tile-explorer' | 'river-edge-viewer' | 'unit-stress-test' | 'worldgen-seed-playground' | 'worldgen-stage-replay';
  label: string;
  description: string;
  performanceNote: string;
  build?: () => EngineSceneData;
  component?: ComponentType;
}

function buildAllDesertScenario(): EngineSceneData {
  const width = 28;
  const height = 28;
  const mapData: Record<string, EngineTileSnapshot> = {};

  forEachTile(width, height, (q, r) => {
    const duneWave = Math.sin(q * 0.24) * 0.08 + Math.cos(r * 0.19) * 0.06;
    mapData[`${q},${r}`] = createTileSnapshot(q, r, {
      baseTerrain: 'desert',
      visibility: clampVisibility(0.72 + duneWave),
      elevation: clampVisibility(0.22 + duneWave),
    });
  });

  return {
    width,
    height,
    mapData,
    units: [],
  };
}

function buildLargeIslandScenario(): EngineSceneData {
  const width = 64;
  const height = 64;
  const mapData: Record<string, EngineTileSnapshot> = {};
  const units: Unit[] = [];
  const centerQ = 14;
  const centerR = 30;

  forEachTile(width, height, (q, r) => {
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
      landMask < -0.12
        ? 'ocean'
        : landMask < -0.02
          ? 'coast'
        : landMask > 0.62
          ? 'grassland'
          : landMask > 0.18
            ? 'plains'
            : 'desert';

    const feature: TerrainFeature =
      isWaterTerrain(baseTerrain)
        ? 'none'
        : ridgeSignal > 0.92 && landMask > 0.12
          ? 'mountains'
        : landMask > 0.82
          ? 'rainforest'
        : landMask > 0.5 && (q + r) % 3 === 0
            ? 'woods'
            : 'none';

    const revealDistance = Math.hypot(q - centerQ, r - centerR);
    const visibility = clampVisibility(1 - revealDistance / 30);

    mapData[`${q},${r}`] = createTileSnapshot(q, r, {
      baseTerrain,
      feature,
      visibility,
      elevation: isWaterTerrain(baseTerrain)
        ? 0.02
        : clampVisibility(0.25 + landMask * 0.28),
    });
  });

  units.push(createMockUnit('island-warrior', centerQ, centerR));
  units.push(createMockUnit('island-scout', centerQ + 4, centerR - 3, { layer: 'CIVILIAN' }));

  return {
    width,
    height,
    mapData,
    units,
  };
}

function buildUnitStressTestScenario(): EngineSceneData {
  const width = 42;
  const height = 42;
  const mapData: Record<string, EngineTileSnapshot> = {};
  const units: Unit[] = [];

  forEachTile(width, height, (q, r) => {
    const stripe = Math.sin(q * 0.2) + Math.cos(r * 0.14);
    const baseTerrain: BaseTerrainType = stripe > 0.4 ? 'grassland' : 'plains';
    const feature: TerrainFeature = (q + r) % 5 === 0 ? 'woods' : 'none';
    mapData[`${q},${r}`] = createTileSnapshot(q, r, {
      baseTerrain,
      feature,
      visibility: 1,
      elevation: clampVisibility(0.3 + stripe * 0.05),
    });
  });

  let index = 0;
  forEachTile(width, height, (q, r) => {
    if (index >= 140) return;
    if ((q + r) % 2 !== 0) return;

    const layer: UnitLayer = index % 6 === 0 ? 'CIVILIAN' : 'MILITARY';
    units.push(createMockUnit(`stress-unit-${index + 1}`, q, r, { layer }));
    index += 1;
  });

  return {
    width,
    height,
    mapData,
    units,
  };
}

function buildReliefStressTestScenario(): EngineSceneData {
  const width = 77;
  const height = 48;
  const mapData: Record<string, EngineTileSnapshot> = {};
  const units: Unit[] = [];

  forEachTile(width, height, (q, r) => {
    const qOffset = Math.floor(r / 2);
    const screenCol = q + qOffset;
    const normalizedX = width > 1 ? screenCol / (width - 1) : 0;
    const normalizedY = height > 1 ? r / (height - 1) : 0;
    const ridgeBand = Math.abs(Math.sin(q * 0.23 + r * 0.11));
    const crossRidge = Math.abs(Math.cos(q * 0.13 - r * 0.27));
    const basin = Math.hypot(normalizedX - 0.52, normalizedY - 0.48);
    const reliefSignal = ridgeBand * 0.55 + crossRidge * 0.35 + Math.max(0, 0.5 - basin) * 0.42;
    const coldBand = normalizedY < 0.16 || normalizedY > 0.84;
    const dryBand = normalizedX > 0.68 && normalizedY > 0.42;
    const baseTerrain: BaseTerrainType = coldBand
      ? 'tundra'
      : dryBand
        ? 'desert'
        : reliefSignal > 0.7
          ? 'plains'
          : 'grassland';
    const relief: ReliefType = reliefSignal > 0.76
      ? 'mountains'
      : reliefSignal > 0.46
        ? 'hills'
        : 'flat';
    const feature: TerrainFeature = relief === 'mountains'
      ? 'none'
      : relief === 'hills' && (q + r) % 5 === 0
        ? 'woods'
        : relief === 'hills' && normalizedY > 0.38 && normalizedY < 0.68 && (q - r) % 7 === 0
          ? 'rainforest'
          : 'none';
    const elevation = relief === 'mountains'
      ? Math.min(0.98, 0.78 + reliefSignal * 0.18)
      : relief === 'hills'
        ? Math.min(0.72, 0.47 + reliefSignal * 0.18)
        : 0.28 + reliefSignal * 0.08;

    mapData[`${q},${r}`] = createTileSnapshot(q, r, {
      baseTerrain,
      relief,
      feature,
      visibility: 2,
      elevation,
    });
  });

  units.push(createMockUnit('relief-stress-scout', 4, 6, { layer: 'CIVILIAN' }));
  units.push(createMockUnit('relief-stress-warrior', 12, 12));

  return {
    width,
    height,
    mapData,
    units,
    perfCapture: {
      sceneId: 'relief-stress-test',
      portalPrepMs: 0,
      portalPreparedAtEpochMs: Date.now(),
    },
  };
}

function buildLowPolyFeatureLegalityScenario(): EngineSceneData {
  const width = 16;
  const height = 10;
  const mapData: Record<string, EngineTileSnapshot> = {};

  const place = (
    screenCol: number,
    row: number,
    options: TileSnapshotOptions,
  ) => {
    const q = screenCol - Math.floor(row / 2);
    mapData[`${q},${row}`] = createTileSnapshot(q, row, options);
  };

  forEachTile(width, height, (q, r) => {
    const screenCol = q + Math.floor(r / 2);
    const visibility = resolveGalleryVisibility(screenCol);
    const polarBand = r < 2;
    const dryBand = r > 7;
    const waterBand = screenCol > 12;
    const baseTerrain: BaseTerrainType = waterBand
      ? screenCol > 13
        ? 'ocean'
        : 'coast'
      : polarBand
        ? 'tundra'
        : dryBand
          ? 'desert'
          : 'grassland';
    const relief: ReliefType = waterBand
      ? 'flat'
      : screenCol === 5 || screenCol === 9
        ? 'hills'
        : screenCol === 6
          ? 'mountains'
          : 'flat';

    mapData[`${q},${r}`] = createTileSnapshot(q, r, {
      baseTerrain,
      relief,
      visibility,
      elevation: baseTerrain === 'ocean'
        ? 0.04
        : baseTerrain === 'coast'
          ? 0.08
          : relief === 'mountains'
            ? 0.86
            : relief === 'hills'
              ? 0.56
              : 0.3,
    });
  });

  place(1, 2, { baseTerrain: 'grassland', relief: 'flat', feature: 'woods', visibility: 2, elevation: 0.34 });
  place(2, 2, { baseTerrain: 'grassland', relief: 'hills', feature: 'woods', visibility: 2, elevation: 0.52 });
  place(3, 2, { baseTerrain: 'plains', relief: 'hills', feature: 'rainforest', visibility: 2, elevation: 0.54 });
  place(4, 2, { baseTerrain: 'grassland', relief: 'flat', feature: 'marsh', visibility: 2, elevation: 0.24 });
  place(5, 2, { baseTerrain: 'desert', relief: 'flat', feature: 'floodplains', visibility: 2, elevation: 0.26, edges: { E: 'river' } });
  place(6, 2, { baseTerrain: 'desert', relief: 'flat', feature: 'oasis', visibility: 2, elevation: 0.28 });
  place(7, 2, { baseTerrain: 'plains', relief: 'hills', feature: 'geothermal_fissure', visibility: 2, elevation: 0.6 });
  place(8, 2, { baseTerrain: 'plains', relief: 'mountains', feature: 'volcano', visibility: 2, elevation: 0.9 });
  place(9, 2, { baseTerrain: 'plains', relief: 'flat', feature: 'volcanic_soil', visibility: 2, elevation: 0.34 });
  place(12, 2, { baseTerrain: 'coast', relief: 'flat', feature: 'reef', visibility: 1, elevation: 0.06 });
  place(13, 2, { baseTerrain: 'ocean', relief: 'flat', feature: 'ice', visibility: 1, elevation: 0.05 });
  place(11, 6, { baseTerrain: 'snow', relief: 'flat', visibility: 1, elevation: 0.3 });
  place(5, 6, { baseTerrain: 'plains', relief: 'mountains', visibility: 2, elevation: 0.88, edges: { E: 'cliff', SE: 'cliff' } });
  place(13, 6, { baseTerrain: 'lake', relief: 'flat', visibility: 1, elevation: 0.05 });

  return {
    width,
    height,
    mapData,
    units: [],
    worldgen: makeWrappedLowPolyWorldgen(),
    wrappedWorld: {
      curvatureEnabled: true,
      curvatureFactor: 0.0013,
    },
  };
}

function buildLowPolyResourceImprovementGallery(): EngineSceneData {
  const width = 14;
  const height = 12;
  const mapData: Record<string, EngineTileSnapshot> = {};
  const place = (
    screenCol: number,
    row: number,
    options: TileSnapshotOptions,
  ) => {
    const q = screenCol - Math.floor(row / 2);
    mapData[`${q},${row}`] = createTileSnapshot(q, row, options);
  };

  forEachTile(width, height, (q, r) => {
    const screenCol = q + Math.floor(r / 2);
    const visibility = resolveGalleryVisibility(screenCol);
    const coastalBand = screenCol > 10;
    const baseTerrain: BaseTerrainType = coastalBand
      ? screenCol > 12
        ? 'ocean'
        : 'coast'
      : r < 4
        ? 'grassland'
        : r < 8
          ? 'plains'
          : 'desert';

    mapData[`${q},${r}`] = createTileSnapshot(q, r, {
      baseTerrain,
      relief: baseTerrain === 'ocean' || baseTerrain === 'coast'
        ? 'flat'
        : screenCol % 3 === 0
          ? 'hills'
          : 'flat',
      visibility,
      elevation: coastalBand ? 0.06 : screenCol % 3 === 0 ? 0.56 : 0.3,
    });
  });

  ALL_RESOURCE_TYPES.forEach((resource, index) => {
    const screenCol = index % 7;
    const row = Math.floor(index / 7) + 1;
    const fixture = resolveResourceFixture(resource);
    place(screenCol, row, {
      ...fixture,
      resource,
      visibility: resolveGalleryVisibility(screenCol),
      yields: resolveResourceYieldAccent(resource),
    });
  });

  LOW_POLY_IMPROVEMENT_TYPES.forEach((improvement, index) => {
    const screenCol = (index % 6) + 7;
    const row = Math.floor(index / 6) + 7;
    const fixture = resolveImprovementFixture(improvement);
    place(screenCol, row, {
      ...fixture,
      improvement,
      visibility: resolveGalleryVisibility(screenCol),
    });
  });

  return {
    width,
    height,
    mapData,
    units: [],
  };
}

function buildLowPolyGameplayFixtureScenario(): EngineSceneData {
  const width = 24;
  const height = 18;
  const mapData: Record<string, EngineTileSnapshot> = {};
  const units: Unit[] = [];
  const cityCenterQ = 4;
  const cityCenterR = 8;
  const playerA = 'low-poly-player-a';
  const playerB = 'low-poly-player-b';
  const territoryHexIds = [
    `${cityCenterQ},${cityCenterR}`,
    `${cityCenterQ + 1},${cityCenterR}`,
    `${cityCenterQ + 1},${cityCenterR - 1}`,
    `${cityCenterQ},${cityCenterR - 1}`,
    `${cityCenterQ - 1},${cityCenterR}`,
    `${cityCenterQ - 1},${cityCenterR + 1}`,
    `${cityCenterQ},${cityCenterR + 1}`,
    `${cityCenterQ + 2},${cityCenterR}`,
    `${cityCenterQ + 1},${cityCenterR + 1}`,
  ];
  const territorySet = new Set(territoryHexIds);

  forEachTile(width, height, (q, r) => {
    const screenCol = q + Math.floor(r / 2);
    const nearCity = Math.hypot(q - cityCenterQ, r - cityCenterR);
    const visibility = nearCity < 5.5 ? 2 : nearCity < 8.5 ? 1 : 0;
    const eastCoast = screenCol > 16;
    const northernRange = r < 5 && screenCol > 8 && screenCol < 15;
    const southDryBasin = r > 12 && screenCol > 8;
    const baseTerrain: BaseTerrainType = eastCoast
      ? screenCol > 19
        ? 'ocean'
        : 'coast'
      : northernRange
        ? 'tundra'
        : southDryBasin
          ? 'desert'
          : 'grassland';
    const relief: ReliefType = northernRange
      ? screenCol % 2 === 0
        ? 'mountains'
        : 'hills'
      : southDryBasin && screenCol % 3 === 0
        ? 'hills'
        : nearCity < 2.4
          ? 'flat'
          : screenCol % 5 === 0
            ? 'hills'
            : 'flat';
    const feature: TerrainFeature = eastCoast
      ? screenCol === 18 && r === 7
        ? 'reef'
        : 'none'
      : northernRange && relief !== 'mountains'
        ? 'woods'
        : southDryBasin && screenCol === 11
          ? 'oasis'
          : nearCity > 2 && nearCity < 4 && (q + r) % 4 === 0
            ? 'woods'
            : 'none';

    const hexId = `${q},${r}`;
    mapData[hexId] = createTileSnapshot(q, r, {
      baseTerrain,
      relief,
      feature,
      visibility,
      ownerId: territorySet.has(hexId) ? playerA : null,
      cityId: territorySet.has(hexId) ? 'demo-city-a' : null,
      elevation: baseTerrain === 'ocean'
        ? 0.04
        : baseTerrain === 'coast'
          ? 0.06
          : relief === 'mountains'
            ? 0.9
            : relief === 'hills'
              ? 0.58
              : 0.32,
    });
  });

  mapData[`${cityCenterQ},${cityCenterR}`] = createTileSnapshot(cityCenterQ, cityCenterR, {
    baseTerrain: 'grassland',
    relief: 'flat',
    visibility: 2,
    ownerId: playerA,
    cityId: 'demo-city-a',
    yields: { food: 2, production: 1, gold: 1 },
    elevation: 0.34,
  });
  mapData[`${cityCenterQ + 2},${cityCenterR - 1}`] = createTileSnapshot(cityCenterQ + 2, cityCenterR - 1, {
    baseTerrain: 'plains',
    relief: 'hills',
    visibility: 2,
    resource: 'iron',
    improvement: 'mine',
    ownerId: playerA,
    cityId: 'demo-city-a',
    yields: { food: 1, production: 1 },
    elevation: 0.6,
  });
  mapData[`${cityCenterQ - 2},${cityCenterR + 1}`] = createTileSnapshot(cityCenterQ - 2, cityCenterR + 1, {
    baseTerrain: 'plains',
    relief: 'flat',
    feature: 'woods',
    visibility: 2,
    improvement: 'lumber_mill',
    ownerId: playerA,
    yields: { food: 2, science: 1 },
    elevation: 0.36,
  });
  mapData[`${cityCenterQ + 6},${cityCenterR}`] = createTileSnapshot(cityCenterQ + 6, cityCenterR, {
    baseTerrain: 'coast',
    relief: 'flat',
    visibility: 2,
    resource: 'fish',
    improvement: 'fishing_boats',
    yields: { food: 2, gold: 1 },
    elevation: 0.05,
    edges: { E: 'river' },
  });
  mapData[`${cityCenterQ + 5},${cityCenterR - 1}`] = createTileSnapshot(cityCenterQ + 5, cityCenterR - 1, {
    baseTerrain: 'coast',
    relief: 'flat',
    feature: 'reef',
    visibility: 2,
    resource: 'pearls',
    yields: { gold: 2 },
    elevation: 0.06,
  });
  mapData[`${cityCenterQ + 1},${cityCenterR + 4}`] = createTileSnapshot(cityCenterQ + 1, cityCenterR + 4, {
    baseTerrain: 'desert',
    relief: 'flat',
    feature: 'oasis',
    visibility: 1,
    resource: 'incense',
    improvement: 'plantation',
    yields: { gold: 2, food: 1 },
    elevation: 0.28,
  });
  mapData[`${cityCenterQ + 4},${cityCenterR - 5}`] = createTileSnapshot(cityCenterQ + 4, cityCenterR - 5, {
    baseTerrain: 'tundra',
    relief: 'mountains',
    visibility: 1,
    feature: 'volcano',
    elevation: 0.92,
    edges: { E: 'cliff', SE: 'cliff' },
  });
  mapData[`${cityCenterQ + 3},${cityCenterR - 3}`] = createTileSnapshot(cityCenterQ + 3, cityCenterR - 3, {
    baseTerrain: 'tundra',
    relief: 'hills',
    visibility: 2,
    feature: 'geothermal_fissure',
    edges: { E: 'cliff' },
    elevation: 0.6,
  });
  mapData[`${cityCenterQ - 1},${cityCenterR + 2}`] = createTileSnapshot(cityCenterQ - 1, cityCenterR + 2, {
    baseTerrain: 'plains',
    relief: 'flat',
    visibility: 2,
    resource: 'wheat',
    improvement: 'farm',
    ownerId: playerA,
    yields: { food: 3 },
    elevation: 0.32,
    edges: { E: 'river', SE: 'river' },
  });
  mapData[`${cityCenterQ + 1},${cityCenterR + 1}`] = {
    ...mapData[`${cityCenterQ + 1},${cityCenterR + 1}`]!,
    edges: createHexEdges({ NE: 'river' }),
    yields: { ...ZERO_YIELDS, food: 1, production: 1 },
  };

  units.push(createMockUnit('low-poly-warrior', cityCenterQ + 1, cityCenterR, { ownerId: playerA }));
  units.push(createMockUnit('low-poly-archer', cityCenterQ + 3, cityCenterR - 2, { typeId: 'ARCHER', ownerId: playerA }));
  units.push(createMockUnit('low-poly-settler', cityCenterQ - 2, cityCenterR + 2, { typeId: 'SETTLER', layer: 'CIVILIAN', ownerId: playerA }));
  units.push(createMockUnit('low-poly-scout', cityCenterQ + 7, cityCenterR - 1, { typeId: 'SCOUT', layer: 'CIVILIAN', ownerId: playerB }));

  return {
    width,
    height,
    mapData,
    units,
    worldgen: makeWrappedLowPolyWorldgen(),
    wrappedWorld: {
      curvatureEnabled: true,
      curvatureFactor: 0.0013,
    },
    cityBorderOverlay: {
      territoryHexIds,
      playerColor: '#7db7ff',
      strokeDepth: 0.1,
      glowDepth: 0.18,
      glowOpacity: 0.32,
    },
    perfCapture: {
      sceneId: 'low-poly-gameplay-fixture',
      portalPrepMs: 0,
      portalPreparedAtEpochMs: Date.now(),
    },
  };
}

export const DEFAULT_SANDBOX_SCENARIO_ID = 'worldgen-seed-playground' as const;

export const SANDBOX_SCENARIOS: readonly SandboxScenarioDefinition[] = [
  {
    id: 'large-island',
    label: 'Large Island',
    description:
      'Wide island map with ocean edges, mixed visibility, and enough clutter to exercise camera extents.',
    performanceNote:
      'Primary baseline for terrain and clutter performance. Use this when checking map span and future camera clamping.',
    build: buildLargeIslandScenario,
  },
  {
    id: 'all-desert',
    label: 'All Desert',
    description:
      'Deterministic desert field for verifying color balance, exposure, and low-feature terrain rendering.',
    performanceNote:
      'Secondary baseline for terrain-only rendering with minimal clutter noise.',
    build: buildAllDesertScenario,
  },
  {
    id: 'single-tile-explorer',
    label: 'Single Tile Explorer',
    description:
      'Interactive one-tile terrain inspector with logic-enforced legality checks plus quick flat, hill, wooded, rainforest, and mountain presets for crest-motif and relief review.',
    performanceNote:
      'Use this for focused material, hill motif, clutter, feature, and placement-rule inspection without large-scene noise.',
    component: BiomeInspectorScenario,
  },
  {
    id: 'hex-overlay-preview',
    label: 'Hex Overlay Preview',
    description:
      'Static center-hex overlay preview with all six visible border segments already populated for dot-to-dot inspection.',
    performanceNote:
      'Use this to verify the full overlay shape without touching inspector controls or changing edge ownership manually.',
    component: HexOverlayPreviewScenario,
  },
  {
    id: 'city-border-visual-sandbox',
    label: 'City Border Visual Sandbox',
    description:
      'Scoped scenic fixture for iterating on player-colored city perimeter strokes without gameplay or worldgen noise.',
    performanceNote:
      'Use this for look-dev on city-border glow, thickness, and mixed-terrain readability around one fixed small-grown-city footprint.',
    component: CityBorderVisualSandboxScenario,
  },
  {
    id: 'river-edge-viewer',
    label: 'River Edge Viewer',
    description:
      'Focused three-hex strip for checking shared-edge river visibility on both sides of a center tile.',
    performanceNote:
      'Best for fast iteration on river edge rendering and fog behavior without terrain-clutter noise.',
    component: RiverEdgeViewerScenario,
  },
  {
    id: 'worldgen-seed-playground',
    label: 'Worldgen Seed Playground',
    description:
      'Interactive generated-world sandbox with live seed, map-type, and layer controls for tuning terrain, climate, and edge ownership.',
    performanceNote:
      'Primary inspection surface for seeded worldgen balancing, resource distribution, and shared-edge validation.',
    component: WorldgenSeedPlaygroundScenario,
  },
  {
    id: 'worldgen-stage-replay',
    label: 'Worldgen Stage Replay',
    description:
      'Replay intermediate landmass, climate, hydrology, and assembly stages with shared overlay controls.',
    performanceNote:
      'Best for pass-level inspection when you need to compare the intermediate stage output against the final synthesized world.',
    component: WorldgenStageReplayScenario,
  },
  {
    id: 'unit-stress-test',
    label: 'Unit Stress Test',
    description:
      'Dense unit fixture with 140 visible units across a medium map to exercise renderer update pressure.',
    performanceNote:
      'Follow-up baseline for future unit-instancing work after the terrain/clutter path is stable.',
    build: buildUnitStressTestScenario,
  },
  {
    id: 'relief-stress-test',
    label: 'Relief Stress Test',
    description:
      'Dense hill and mountain fixture sized like the default play map for comparing relief render profiles.',
    performanceNote:
      'Switch render profile across default, production, gameDemo, and lowPolyFacets to judge demo relief readability against steady-frame cost.',
    build: buildReliefStressTestScenario,
  },
  {
    id: 'low-poly-feature-legality-review',
    label: 'Low Poly Feature Legality Review',
    description:
      'Curated terrain and feature matrix for checking legal biome, relief, coast, fog, and unexplored reads under the low-poly theme.',
    performanceNote:
      'Use this to validate that lowPolyFacets covers the terrain-feature surface cleanly before tuning larger gameplay fixtures.',
    build: buildLowPolyFeatureLegalityScenario,
  },
  {
    id: 'low-poly-resource-improvement-gallery',
    label: 'Low Poly Resource + Improvement Gallery',
    description:
      'Display gallery covering the current resource roster and all shared improvements with representative terrain contexts and yield accents.',
    performanceNote:
      'Best for checking prop-family consistency, overlap suppression, and yield chip readability on authored fixtures.',
    build: buildLowPolyResourceImprovementGallery,
  },
  {
    id: 'low-poly-gameplay-fixture',
    label: 'Low Poly Gameplay Fixture',
    description:
      'Composed sandbox scene with city center, borders, resources, improvements, rivers, cliffs, units, coast, mountains, and mixed visibility.',
    performanceNote:
      'Primary lowPolyFacets review surface for demo readiness and the gameplay-complete perf comparison fixture.',
    build: buildLowPolyGameplayFixtureScenario,
  },
] as const;

export function getSandboxScenario(
  id: SandboxScenarioDefinition['id'],
): SandboxScenarioDefinition {
  return SANDBOX_SCENARIOS.find((scenario) => scenario.id === id)
    ?? SANDBOX_SCENARIOS[0];
}
