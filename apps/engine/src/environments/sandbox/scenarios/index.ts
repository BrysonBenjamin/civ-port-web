import type { ComponentType } from 'react';
import type { EngineSceneData } from '../../shared/types';
import type {
  BaseTerrainType,
  TerrainFeature,
  Unit,
  UnitLayer,
} from '@civ/types';
import { isWaterTerrain } from '@civ/types';
import type { EngineTileSnapshot } from '@civ/protocol';
import { BiomeInspectorScenario } from './terrain/BiomeInspectorScenario';
import { HexOverlayPreviewScenario } from './terrain/HexOverlayPreviewScenario';
import { RiverEdgeViewerScenario } from './terrain/RiverEdgeViewerScenario';
import { WorldgenStageReplayScenario } from './terrain/WorldgenStageReplayScenario';
import { WorldgenSeedPlaygroundScenario } from './terrain/WorldgenSeedPlaygroundScenario';

const ZERO_YIELDS = {
  matter: 0,
  energy: 0,
  data: 0,
  credits: 0,
} as const;

interface TileSnapshotOptions {
  baseTerrain?: BaseTerrainType;
  feature?: TerrainFeature;
  visibility?: number;
  elevation?: number;
}

function createTileSnapshot(
  q: number,
  r: number,
  {
    baseTerrain = 'plains',
    feature = 'none',
    visibility = 1,
    elevation,
  }: TileSnapshotOptions = {},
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
    elevation,
  };
}

function createMockUnit(
  unitId: string,
  q: number,
  r: number,
  layer: UnitLayer = 'MILITARY',
): Unit {
  return {
    unit_id: unitId,
    owner_id: layer === 'CIVILIAN' ? 'player-b' : 'player-a',
    type_id: layer === 'CIVILIAN' ? 'SCOUT' : 'WARRIOR',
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

export interface SandboxScenarioDefinition {
  id: 'all-desert' | 'hex-overlay-preview' | 'large-island' | 'single-tile-explorer' | 'river-edge-viewer' | 'unit-stress-test' | 'worldgen-seed-playground' | 'worldgen-stage-replay';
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
  units.push(createMockUnit('island-scout', centerQ + 4, centerR - 3, 'CIVILIAN'));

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
    units.push(createMockUnit(`stress-unit-${index + 1}`, q, r, layer));
    index += 1;
  });

  return {
    width,
    height,
    mapData,
    units,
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
] as const;

export function getSandboxScenario(
  id: SandboxScenarioDefinition['id'],
): SandboxScenarioDefinition {
  return SANDBOX_SCENARIOS.find((scenario) => scenario.id === id)
    ?? SANDBOX_SCENARIOS[0];
}
