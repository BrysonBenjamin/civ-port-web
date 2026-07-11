import { useMemo, useState } from 'react';
import { useControls } from 'leva';
import { validateTileSnapshot } from '@civ/logic';
import {
  FEATURE_ID_TO_TYPE,
  FEATURE_TYPE_IDS,
  encodeEdgeMask,
  generateMapBuffer,
  hexKey,
  resolveVisibleHexBorderOwner,
  TERRAIN_ID_TO_TYPE,
  TERRAIN_TYPE_IDS,
  TILE_BUFFER_OFFSETS,
  TILE_VISIBILITY_FOG_OF_WAR,
  TILE_VISIBILITY_UNEXPLORED,
  TILE_VISIBILITY_VISIBLE,
  type VisibleHexSide,
} from '@civ/math';
import { createHexEdges, isWaterTerrain, resolveTileRelief, type BaseTerrainType, type OwnedHexEdge } from '@civ/types';
import { useLoadSandboxScene, useSandboxViewportPreset } from '../context';
import { createTileSnapshot } from '../helpers';

const RELIEF_OPTIONS = {
  Flat: 'flat',
  Hills: 'hills',
  Mountains: 'mountains',
} as const;

const RELIEF_ELEVATION = {
  flat: 0.32,
  hills: 0.58,
  mountains: 0.88,
} as const;

const TERRAIN_OPTIONS = {
  'Plains (1)': TERRAIN_TYPE_IDS.plains,
  'Grassland (2)': TERRAIN_TYPE_IDS.grassland,
  'Tundra (3)': TERRAIN_TYPE_IDS.tundra,
  'Desert (4)': TERRAIN_TYPE_IDS.desert,
  'Ocean (5)': TERRAIN_TYPE_IDS.ocean,
  'Snow (6)': TERRAIN_TYPE_IDS.snow,
  'Coast (7)': TERRAIN_TYPE_IDS.coast,
  'Lake (8)': TERRAIN_TYPE_IDS.lake,
} as const;

const FEATURE_OPTIONS = {
  'None (0)': FEATURE_TYPE_IDS.none,
  'Woods (1)': FEATURE_TYPE_IDS.woods,
  'Hills (2)': FEATURE_TYPE_IDS.hills,
  'Rainforest (3)': FEATURE_TYPE_IDS.rainforest,
  'Marsh (4)': FEATURE_TYPE_IDS.marsh,
  'Mountains (5)': FEATURE_TYPE_IDS.mountains,
  'Reef (6)': FEATURE_TYPE_IDS.reef,
  'Geothermal Fissure (7)': FEATURE_TYPE_IDS.geothermal_fissure,
  'Floodplains (8)': FEATURE_TYPE_IDS.floodplains,
  'Ice (9)': FEATURE_TYPE_IDS.ice,
  'Oasis (10)': FEATURE_TYPE_IDS.oasis,
  'Volcano (11)': FEATURE_TYPE_IDS.volcano,
  'Volcanic Soil (12)': FEATURE_TYPE_IDS.volcanic_soil,
} as const;

const EDGE_LINE_TYPE_OPTIONS = {
  Flat: 'flat',
  River: 'river',
  Cliff: 'cliff',
} as const;

type EdgeLineType = (typeof EDGE_LINE_TYPE_OPTIONS)[keyof typeof EDGE_LINE_TYPE_OPTIONS];

const VISIBILITY_OPTIONS = {
  Visible: 'visible',
  Fog: 'fog',
  Unexplored: 'unexplored',
} as const;

type VisibilityOptionId = (typeof VISIBILITY_OPTIONS)[keyof typeof VISIBILITY_OPTIONS];

const VISIBILITY_TO_BUFFER_VALUE: Record<VisibilityOptionId, number> = {
  visible: TILE_VISIBILITY_VISIBLE,
  fog: TILE_VISIBILITY_FOG_OF_WAR,
  unexplored: TILE_VISIBILITY_UNEXPLORED,
};

interface GraphicPackPresetConfig {
  readonly relief: keyof typeof RELIEF_ELEVATION;
  readonly terrainType: number;
  readonly featureType: number;
  readonly visibleLines?: Partial<Record<VisibleHexSide, EdgeLineType>>;
  readonly visibility?: VisibilityOptionId;
}

function buildReviewPreset(
  relief: keyof typeof RELIEF_ELEVATION,
  terrainType: number,
  featureType: number = FEATURE_TYPE_IDS.none,
  visibleLines?: Partial<Record<VisibleHexSide, EdgeLineType>>,
  visibility?: VisibilityOptionId,
): GraphicPackPresetConfig {
  return { relief, terrainType, featureType, visibleLines, visibility };
}

const NORTH_RIVER_REVIEW_EDGE = {
  N: EDGE_LINE_TYPE_OPTIONS.River,
} satisfies Partial<Record<VisibleHexSide, EdgeLineType>>;

const MIXED_RIVER_REVIEW_EDGES = {
  N: EDGE_LINE_TYPE_OPTIONS.River,
  SE: EDGE_LINE_TYPE_OPTIONS.River,
} satisfies Partial<Record<VisibleHexSide, EdgeLineType>>;

const CLIFF_REVIEW_EDGES = {
  NE: EDGE_LINE_TYPE_OPTIONS.Cliff,
  S: EDGE_LINE_TYPE_OPTIONS.Cliff,
} satisfies Partial<Record<VisibleHexSide, EdgeLineType>>;

const MIXED_EDGE_REVIEW_LINES = {
  N: EDGE_LINE_TYPE_OPTIONS.River,
  NE: EDGE_LINE_TYPE_OPTIONS.Cliff,
  S: EDGE_LINE_TYPE_OPTIONS.Cliff,
} satisfies Partial<Record<VisibleHexSide, EdgeLineType>>;

const GRAPHIC_PACK_PRESET_OPTIONS = {
  Manual: 'manual',
  'Terrain / Plains flat': 'terrain-plains-flat',
  'Terrain / Plains hills': 'terrain-plains-hills',
  'Terrain / Plains mountains': 'terrain-plains-mountains',
  'Terrain / Grassland flat': 'terrain-grassland-flat',
  'Terrain / Grassland hills': 'terrain-grassland-hills',
  'Terrain / Grassland mountains': 'terrain-grassland-mountains',
  'Terrain / Tundra flat': 'terrain-tundra-flat',
  'Terrain / Tundra hills': 'terrain-tundra-hills',
  'Terrain / Tundra mountains': 'terrain-tundra-mountains',
  'Terrain / Desert flat': 'terrain-desert-flat',
  'Terrain / Desert hills': 'terrain-desert-hills',
  'Terrain / Desert mountains': 'terrain-desert-mountains',
  'Terrain / Snow flat': 'terrain-snow-flat',
  'Terrain / Snow hills': 'terrain-snow-hills',
  'Terrain / Snow mountains': 'terrain-snow-mountains',
  'Water / Coast flat': 'terrain-coast-flat',
  'Water / Ocean flat': 'terrain-ocean-flat',
  'Water / Lake flat': 'terrain-lake-flat',
  'Woods / Plains flat': 'woods-plains-flat',
  'Woods / Plains hills': 'woods-plains-hills',
  'Woods / Grassland flat': 'woods-grassland-flat',
  'Woods / Grassland hills': 'woods-grassland-hills',
  'Woods / Tundra flat': 'woods-tundra-flat',
  'Woods / Tundra hills': 'woods-tundra-hills',
  'Rainforest / Plains flat': 'rainforest-plains-flat',
  'Rainforest / Plains hills': 'rainforest-plains-hills',
  'Organic / Grassland marsh': 'organic-grassland-marsh-flat',
  'Organic / Desert floodplains': 'organic-desert-floodplains-river',
  'Organic / Plains floodplains': 'organic-plains-floodplains-river',
  'Organic / Grassland floodplains': 'organic-grassland-floodplains-river',
  'Organic / Desert oasis': 'organic-desert-oasis-flat',
  'Water Feature / Coast reef': 'water-coast-reef',
  'Water Feature / Ocean ice': 'water-ocean-ice',
  'Water Feature / Coast ice': 'water-coast-ice',
  'Tectonic / Plains geothermal flat': 'tectonic-plains-geothermal-flat',
  'Tectonic / Plains geothermal hills': 'tectonic-plains-geothermal-hills',
  'Tectonic / Grassland geothermal flat': 'tectonic-grassland-geothermal-flat',
  'Tectonic / Grassland geothermal hills': 'tectonic-grassland-geothermal-hills',
  'Tectonic / Tundra geothermal flat': 'tectonic-tundra-geothermal-flat',
  'Tectonic / Tundra geothermal hills': 'tectonic-tundra-geothermal-hills',
  'Tectonic / Desert geothermal flat': 'tectonic-desert-geothermal-flat',
  'Tectonic / Desert geothermal hills': 'tectonic-desert-geothermal-hills',
  'Tectonic / Snow geothermal flat': 'tectonic-snow-geothermal-flat',
  'Tectonic / Snow geothermal hills': 'tectonic-snow-geothermal-hills',
  'Volcanic Soil / Plains flat': 'volcanic-soil-plains-flat',
  'Volcanic Soil / Plains hills': 'volcanic-soil-plains-hills',
  'Volcanic Soil / Grassland flat': 'volcanic-soil-grassland-flat',
  'Volcanic Soil / Grassland hills': 'volcanic-soil-grassland-hills',
  'Volcanic Soil / Tundra flat': 'volcanic-soil-tundra-flat',
  'Volcanic Soil / Tundra hills': 'volcanic-soil-tundra-hills',
  'Volcano / Plains mountain': 'volcano-plains-mountain',
  'Volcano / Grassland mountain': 'volcano-grassland-mountain',
  'Volcano / Tundra mountain': 'volcano-tundra-mountain',
  'Volcano / Desert mountain': 'volcano-desert-mountain',
  'Volcano / Snow mountain': 'volcano-snow-mountain',
  'Edges / River plains flat': 'edge-river-plains-flat',
  'Edges / River grassland flat': 'edge-river-grassland-flat',
  'Edges / River tundra flat': 'edge-river-tundra-flat',
  'Edges / River desert flat': 'edge-river-desert-flat',
  'Edges / River plains hills': 'edge-river-plains-hills',
  'Edges / Cliff coast': 'edge-cliff-coast',
  'Edges / Cliff hills': 'edge-cliff-hills',
  'Edges / Cliff mountains': 'edge-cliff-mountains',
  'Edges / Mixed river cliffs': 'edge-mixed-river-cliffs',
  'Edges / River floodplains': 'edge-river-floodplains',
  'Edges / River woods': 'edge-river-woods',
  'Edges / River rainforest': 'edge-river-rainforest',
  'Visibility / Visible woods hill': 'visibility-visible-woods-hill',
  'Visibility / Fogged woods hill': 'visibility-fog-woods-hill',
  'Visibility / Unexplored woods hill': 'visibility-unexplored-woods-hill',
} as const;

type GraphicPackPresetId = (typeof GRAPHIC_PACK_PRESET_OPTIONS)[keyof typeof GRAPHIC_PACK_PRESET_OPTIONS];

const GRAPHIC_PACK_PRESET_CONFIG = {
  'terrain-plains-flat': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.plains),
  'terrain-plains-hills': buildReviewPreset(RELIEF_OPTIONS.Hills, TERRAIN_TYPE_IDS.plains),
  'terrain-plains-mountains': buildReviewPreset(RELIEF_OPTIONS.Mountains, TERRAIN_TYPE_IDS.plains),
  'terrain-grassland-flat': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.grassland),
  'terrain-grassland-hills': buildReviewPreset(RELIEF_OPTIONS.Hills, TERRAIN_TYPE_IDS.grassland),
  'terrain-grassland-mountains': buildReviewPreset(RELIEF_OPTIONS.Mountains, TERRAIN_TYPE_IDS.grassland),
  'terrain-tundra-flat': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.tundra),
  'terrain-tundra-hills': buildReviewPreset(RELIEF_OPTIONS.Hills, TERRAIN_TYPE_IDS.tundra),
  'terrain-tundra-mountains': buildReviewPreset(RELIEF_OPTIONS.Mountains, TERRAIN_TYPE_IDS.tundra),
  'terrain-desert-flat': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.desert),
  'terrain-desert-hills': buildReviewPreset(RELIEF_OPTIONS.Hills, TERRAIN_TYPE_IDS.desert),
  'terrain-desert-mountains': buildReviewPreset(RELIEF_OPTIONS.Mountains, TERRAIN_TYPE_IDS.desert),
  'terrain-snow-flat': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.snow),
  'terrain-snow-hills': buildReviewPreset(RELIEF_OPTIONS.Hills, TERRAIN_TYPE_IDS.snow),
  'terrain-snow-mountains': buildReviewPreset(RELIEF_OPTIONS.Mountains, TERRAIN_TYPE_IDS.snow),
  'terrain-coast-flat': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.coast),
  'terrain-ocean-flat': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.ocean),
  'terrain-lake-flat': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.lake),
  'woods-plains-flat': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.plains, FEATURE_TYPE_IDS.woods),
  'woods-plains-hills': buildReviewPreset(RELIEF_OPTIONS.Hills, TERRAIN_TYPE_IDS.plains, FEATURE_TYPE_IDS.woods),
  'woods-grassland-flat': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.grassland, FEATURE_TYPE_IDS.woods),
  'woods-grassland-hills': buildReviewPreset(RELIEF_OPTIONS.Hills, TERRAIN_TYPE_IDS.grassland, FEATURE_TYPE_IDS.woods),
  'woods-tundra-flat': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.tundra, FEATURE_TYPE_IDS.woods),
  'woods-tundra-hills': buildReviewPreset(RELIEF_OPTIONS.Hills, TERRAIN_TYPE_IDS.tundra, FEATURE_TYPE_IDS.woods),
  'rainforest-plains-flat': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.plains, FEATURE_TYPE_IDS.rainforest),
  'rainforest-plains-hills': buildReviewPreset(RELIEF_OPTIONS.Hills, TERRAIN_TYPE_IDS.plains, FEATURE_TYPE_IDS.rainforest),
  'organic-grassland-marsh-flat': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.grassland, FEATURE_TYPE_IDS.marsh),
  'organic-desert-floodplains-river': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.desert, FEATURE_TYPE_IDS.floodplains, NORTH_RIVER_REVIEW_EDGE),
  'organic-plains-floodplains-river': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.plains, FEATURE_TYPE_IDS.floodplains, NORTH_RIVER_REVIEW_EDGE),
  'organic-grassland-floodplains-river': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.grassland, FEATURE_TYPE_IDS.floodplains, NORTH_RIVER_REVIEW_EDGE),
  'organic-desert-oasis-flat': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.desert, FEATURE_TYPE_IDS.oasis),
  'water-coast-reef': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.coast, FEATURE_TYPE_IDS.reef),
  'water-ocean-ice': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.ocean, FEATURE_TYPE_IDS.ice),
  'water-coast-ice': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.coast, FEATURE_TYPE_IDS.ice),
  'tectonic-plains-geothermal-flat': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.plains, FEATURE_TYPE_IDS.geothermal_fissure),
  'tectonic-plains-geothermal-hills': buildReviewPreset(RELIEF_OPTIONS.Hills, TERRAIN_TYPE_IDS.plains, FEATURE_TYPE_IDS.geothermal_fissure),
  'tectonic-grassland-geothermal-flat': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.grassland, FEATURE_TYPE_IDS.geothermal_fissure),
  'tectonic-grassland-geothermal-hills': buildReviewPreset(RELIEF_OPTIONS.Hills, TERRAIN_TYPE_IDS.grassland, FEATURE_TYPE_IDS.geothermal_fissure),
  'tectonic-tundra-geothermal-flat': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.tundra, FEATURE_TYPE_IDS.geothermal_fissure),
  'tectonic-tundra-geothermal-hills': buildReviewPreset(RELIEF_OPTIONS.Hills, TERRAIN_TYPE_IDS.tundra, FEATURE_TYPE_IDS.geothermal_fissure),
  'tectonic-desert-geothermal-flat': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.desert, FEATURE_TYPE_IDS.geothermal_fissure),
  'tectonic-desert-geothermal-hills': buildReviewPreset(RELIEF_OPTIONS.Hills, TERRAIN_TYPE_IDS.desert, FEATURE_TYPE_IDS.geothermal_fissure),
  'tectonic-snow-geothermal-flat': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.snow, FEATURE_TYPE_IDS.geothermal_fissure),
  'tectonic-snow-geothermal-hills': buildReviewPreset(RELIEF_OPTIONS.Hills, TERRAIN_TYPE_IDS.snow, FEATURE_TYPE_IDS.geothermal_fissure),
  'volcanic-soil-plains-flat': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.plains, FEATURE_TYPE_IDS.volcanic_soil),
  'volcanic-soil-plains-hills': buildReviewPreset(RELIEF_OPTIONS.Hills, TERRAIN_TYPE_IDS.plains, FEATURE_TYPE_IDS.volcanic_soil),
  'volcanic-soil-grassland-flat': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.grassland, FEATURE_TYPE_IDS.volcanic_soil),
  'volcanic-soil-grassland-hills': buildReviewPreset(RELIEF_OPTIONS.Hills, TERRAIN_TYPE_IDS.grassland, FEATURE_TYPE_IDS.volcanic_soil),
  'volcanic-soil-tundra-flat': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.tundra, FEATURE_TYPE_IDS.volcanic_soil),
  'volcanic-soil-tundra-hills': buildReviewPreset(RELIEF_OPTIONS.Hills, TERRAIN_TYPE_IDS.tundra, FEATURE_TYPE_IDS.volcanic_soil),
  'volcano-plains-mountain': buildReviewPreset(RELIEF_OPTIONS.Mountains, TERRAIN_TYPE_IDS.plains, FEATURE_TYPE_IDS.volcano),
  'volcano-grassland-mountain': buildReviewPreset(RELIEF_OPTIONS.Mountains, TERRAIN_TYPE_IDS.grassland, FEATURE_TYPE_IDS.volcano),
  'volcano-tundra-mountain': buildReviewPreset(RELIEF_OPTIONS.Mountains, TERRAIN_TYPE_IDS.tundra, FEATURE_TYPE_IDS.volcano),
  'volcano-desert-mountain': buildReviewPreset(RELIEF_OPTIONS.Mountains, TERRAIN_TYPE_IDS.desert, FEATURE_TYPE_IDS.volcano),
  'volcano-snow-mountain': buildReviewPreset(RELIEF_OPTIONS.Mountains, TERRAIN_TYPE_IDS.snow, FEATURE_TYPE_IDS.volcano),
  'edge-river-plains-flat': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.plains, FEATURE_TYPE_IDS.none, NORTH_RIVER_REVIEW_EDGE),
  'edge-river-grassland-flat': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.grassland, FEATURE_TYPE_IDS.none, NORTH_RIVER_REVIEW_EDGE),
  'edge-river-tundra-flat': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.tundra, FEATURE_TYPE_IDS.none, NORTH_RIVER_REVIEW_EDGE),
  'edge-river-desert-flat': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.desert, FEATURE_TYPE_IDS.none, NORTH_RIVER_REVIEW_EDGE),
  'edge-river-plains-hills': buildReviewPreset(RELIEF_OPTIONS.Hills, TERRAIN_TYPE_IDS.plains, FEATURE_TYPE_IDS.none, NORTH_RIVER_REVIEW_EDGE),
  'edge-cliff-coast': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.coast, FEATURE_TYPE_IDS.none, CLIFF_REVIEW_EDGES),
  'edge-cliff-hills': buildReviewPreset(RELIEF_OPTIONS.Hills, TERRAIN_TYPE_IDS.grassland, FEATURE_TYPE_IDS.none, CLIFF_REVIEW_EDGES),
  'edge-cliff-mountains': buildReviewPreset(RELIEF_OPTIONS.Mountains, TERRAIN_TYPE_IDS.tundra, FEATURE_TYPE_IDS.none, CLIFF_REVIEW_EDGES),
  'edge-mixed-river-cliffs': buildReviewPreset(RELIEF_OPTIONS.Hills, TERRAIN_TYPE_IDS.plains, FEATURE_TYPE_IDS.none, MIXED_EDGE_REVIEW_LINES),
  'edge-river-floodplains': buildReviewPreset(RELIEF_OPTIONS.Flat, TERRAIN_TYPE_IDS.desert, FEATURE_TYPE_IDS.floodplains, MIXED_RIVER_REVIEW_EDGES),
  'edge-river-woods': buildReviewPreset(RELIEF_OPTIONS.Hills, TERRAIN_TYPE_IDS.grassland, FEATURE_TYPE_IDS.woods, NORTH_RIVER_REVIEW_EDGE),
  'edge-river-rainforest': buildReviewPreset(RELIEF_OPTIONS.Hills, TERRAIN_TYPE_IDS.plains, FEATURE_TYPE_IDS.rainforest, NORTH_RIVER_REVIEW_EDGE),
  'visibility-visible-woods-hill': buildReviewPreset(RELIEF_OPTIONS.Hills, TERRAIN_TYPE_IDS.grassland, FEATURE_TYPE_IDS.woods, undefined, VISIBILITY_OPTIONS.Visible),
  'visibility-fog-woods-hill': buildReviewPreset(RELIEF_OPTIONS.Hills, TERRAIN_TYPE_IDS.grassland, FEATURE_TYPE_IDS.woods, undefined, VISIBILITY_OPTIONS.Fog),
  'visibility-unexplored-woods-hill': buildReviewPreset(RELIEF_OPTIONS.Hills, TERRAIN_TYPE_IDS.grassland, FEATURE_TYPE_IDS.woods, undefined, VISIBILITY_OPTIONS.Unexplored),
} satisfies Record<Exclude<GraphicPackPresetId, 'manual'>, GraphicPackPresetConfig>;

const CENTER_HEX_COORD = { q: 1, r: 1 } as const;
const INSPECTOR_HEX_COORDS = [
  CENTER_HEX_COORD,
  { q: 1, r: 0 },
  { q: 2, r: 0 },
  { q: 2, r: 1 },
  { q: 1, r: 2 },
  { q: 0, r: 2 },
  { q: 0, r: 1 },
] as const;

function resolveNeighborTerrain(baseTerrain: BaseTerrainType) {
  return isWaterTerrain(baseTerrain)
    ? 'plains'
    : 'ocean';
}

function resolveCenterElevation(baseTerrain: BaseTerrainType, relief: keyof typeof RELIEF_ELEVATION) {
  return isWaterTerrain(baseTerrain)
    ? 0.08
    : RELIEF_ELEVATION[relief] ?? RELIEF_ELEVATION.flat;
}

function resolveNeighborElevation(baseTerrain: BaseTerrainType) {
  return isWaterTerrain(baseTerrain)
    ? 0.08
    : 0.02;
}

const CAMERA_VIEW_OPTIONS = {
  Overhead: 'overhead',
  Oblique: 'oblique',
  'Relief Side': 'relief-side',
} as const;

type CameraViewId = (typeof CAMERA_VIEW_OPTIONS)[keyof typeof CAMERA_VIEW_OPTIONS];

const INSPECTOR_CAMERA_PRESETS: Record<CameraViewId, {
  readonly cameraPosition: [number, number, number];
  readonly cameraTarget: [number, number, number];
}> = {
  overhead: {
    cameraPosition: [1.5, 8.5, 2.599],
    cameraTarget: [1.5, 0.15, 2.598],
  },
  oblique: {
    cameraPosition: [1.5, 4.9, 7.1],
    cameraTarget: [1.5, 0.22, 2.35],
  },
  'relief-side': {
    cameraPosition: [-2.4, 3.2, 4.9],
    cameraTarget: [1.5, 0.45, 2.55],
  },
};

function resolveInitialPreset(): GraphicPackPresetId {
  if (typeof window === 'undefined') {
    return GRAPHIC_PACK_PRESET_OPTIONS.Manual;
  }

  const rawPreset = new URLSearchParams(window.location.search).get('tilePreset');
  return Object.values(GRAPHIC_PACK_PRESET_OPTIONS).includes(rawPreset as GraphicPackPresetId)
    ? rawPreset as GraphicPackPresetId
    : GRAPHIC_PACK_PRESET_OPTIONS.Manual;
}

function resolveInitialCameraView(): CameraViewId {
  if (typeof window === 'undefined') {
    return CAMERA_VIEW_OPTIONS.Overhead;
  }

  const rawView = new URLSearchParams(window.location.search).get('view');
  return Object.values(CAMERA_VIEW_OPTIONS).includes(rawView as CameraViewId)
    ? rawView as CameraViewId
    : CAMERA_VIEW_OPTIONS.Overhead;
}

function resolveInitialVisibility(): VisibilityOptionId {
  if (typeof window === 'undefined') {
    return VISIBILITY_OPTIONS.Visible;
  }

  const rawVisibility = new URLSearchParams(window.location.search).get('tileVisibility');
  return Object.values(VISIBILITY_OPTIONS).includes(rawVisibility as VisibilityOptionId)
    ? rawVisibility as VisibilityOptionId
    : VISIBILITY_OPTIONS.Visible;
}

const infoCardStyle = {
  position: 'absolute',
  left: 16,
  bottom: 16,
  zIndex: 15,
  width: 320,
  padding: 12,
  borderRadius: 12,
  background: 'rgba(9, 12, 15, 0.82)',
  color: '#f2efe3',
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  fontSize: 12,
  lineHeight: 1.5,
  border: '1px solid rgba(242, 239, 227, 0.12)',
  boxShadow: '0 18px 36px rgba(0, 0, 0, 0.24)',
  pointerEvents: 'none',
} as const;

const errorCardStyle = {
  position: 'absolute',
  top: 16,
  left: 16,
  zIndex: 16,
  maxWidth: 360,
  padding: '10px 12px',
  borderRadius: 12,
  background: 'rgba(90, 18, 18, 0.88)',
  color: '#ffe2dc',
  border: '1px solid rgba(255, 226, 220, 0.24)',
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  fontSize: 12,
  lineHeight: 1.4,
  pointerEvents: 'none',
} as const;

export function BiomeInspectorScenario() {
  const controls = useControls('Scenario Controls', {
    graphicPackPreset: {
      value: resolveInitialPreset(),
      options: GRAPHIC_PACK_PRESET_OPTIONS,
      label: 'graphics checklist preset',
    },
    cameraView: {
      value: resolveInitialCameraView(),
      options: CAMERA_VIEW_OPTIONS,
      label: 'camera view',
    },
    centerVisibility: {
      value: resolveInitialVisibility(),
      options: VISIBILITY_OPTIONS,
      label: 'center visibility',
    },
    relief: {
      value: RELIEF_OPTIONS.Flat,
      options: RELIEF_OPTIONS,
      label: 'relief',
    },
    terrainType: {
      value: TERRAIN_OPTIONS['Grassland (2)'],
      options: TERRAIN_OPTIONS,
      label: 'terrain',
    },
    featureType: {
      value: FEATURE_OPTIONS['None (0)'],
      options: FEATURE_OPTIONS,
      label: 'feature',
    },
    northLine: {
      value: EDGE_LINE_TYPE_OPTIONS.Flat,
      options: EDGE_LINE_TYPE_OPTIONS,
      label: 'north edge',
    },
    northEastLine: {
      value: EDGE_LINE_TYPE_OPTIONS.Flat,
      options: EDGE_LINE_TYPE_OPTIONS,
      label: 'north-east edge',
    },
    southEastLine: {
      value: EDGE_LINE_TYPE_OPTIONS.Flat,
      options: EDGE_LINE_TYPE_OPTIONS,
      label: 'south-east edge',
    },
    southLine: {
      value: EDGE_LINE_TYPE_OPTIONS.Flat,
      options: EDGE_LINE_TYPE_OPTIONS,
      label: 'south edge',
    },
    southWestLine: {
      value: EDGE_LINE_TYPE_OPTIONS.Flat,
      options: EDGE_LINE_TYPE_OPTIONS,
      label: 'south-west edge',
    },
    northWestLine: {
      value: EDGE_LINE_TYPE_OPTIONS.Flat,
      options: EDGE_LINE_TYPE_OPTIONS,
      label: 'north-west edge',
    },
  });

  const graphicPackPreset = controls.graphicPackPreset as GraphicPackPresetId;
  const presetConfig = graphicPackPreset === GRAPHIC_PACK_PRESET_OPTIONS.Manual
    ? null
    : GRAPHIC_PACK_PRESET_CONFIG[graphicPackPreset];
  const relief = (presetConfig?.relief ?? controls.relief) as keyof typeof RELIEF_ELEVATION;
  const terrainType = (presetConfig?.terrainType ?? controls.terrainType) as number;
  const baseTerrain = TERRAIN_ID_TO_TYPE[terrainType] ?? 'grassland';
  const elevation = resolveCenterElevation(baseTerrain, relief);
  const featureType = (presetConfig?.featureType ?? controls.featureType) as number;
  const cameraView = controls.cameraView as CameraViewId;
  const centerVisibility = (presetConfig?.visibility ?? controls.centerVisibility) as VisibilityOptionId;
  const centerVisibilityValue = VISIBILITY_TO_BUFFER_VALUE[centerVisibility];
  const manualVisibleLines = useMemo<Record<VisibleHexSide, EdgeLineType>>(
    () => ({
      N: controls.northLine as EdgeLineType,
      NE: controls.northEastLine as EdgeLineType,
      SE: controls.southEastLine as EdgeLineType,
      S: controls.southLine as EdgeLineType,
      SW: controls.southWestLine as EdgeLineType,
      NW: controls.northWestLine as EdgeLineType,
    }),
    [
      controls.northEastLine,
      controls.northLine,
      controls.northWestLine,
      controls.southEastLine,
      controls.southLine,
      controls.southWestLine,
    ],
  );
  const neighborTerrain = resolveNeighborTerrain(baseTerrain);
  const neighborElevation = resolveNeighborElevation(neighborTerrain);
  const feature = FEATURE_ID_TO_TYPE[featureType] ?? 'none';
  const selectedVisibleLines = useMemo<Record<VisibleHexSide, EdgeLineType>>(
    () => {
      if (!presetConfig?.visibleLines) {
        return manualVisibleLines;
      }

      return {
        N: EDGE_LINE_TYPE_OPTIONS.Flat,
        NE: EDGE_LINE_TYPE_OPTIONS.Flat,
        SE: EDGE_LINE_TYPE_OPTIONS.Flat,
        S: EDGE_LINE_TYPE_OPTIONS.Flat,
        SW: EDGE_LINE_TYPE_OPTIONS.Flat,
        NW: EDGE_LINE_TYPE_OPTIONS.Flat,
        ...presetConfig.visibleLines,
      };
    },
    [manualVisibleLines, presetConfig],
  );
  const {
    N: northLine,
    NE: northEastLine,
    SE: southEastLine,
    S: southLine,
    SW: southWestLine,
    NW: northWestLine,
  } = selectedVisibleLines;
  const visibleBorderOwners = useMemo(
    () =>
      Object.fromEntries(
        (Object.keys(selectedVisibleLines) as VisibleHexSide[]).map((side) => [
          side,
          resolveVisibleHexBorderOwner(CENTER_HEX_COORD, side),
        ]),
      ) as Record<VisibleHexSide, ReturnType<typeof resolveVisibleHexBorderOwner>>,
    [selectedVisibleLines],
  );
  const edgeAssignmentsByHex = useMemo(() => {
    const assignments = new Map<string, Partial<Record<OwnedHexEdge, EdgeLineType>>>();

    (Object.entries(selectedVisibleLines) as Array<[VisibleHexSide, EdgeLineType]>).forEach(([side, edgeType]) => {
      if (edgeType === 'flat') {
        return;
      }

      const resolution = visibleBorderOwners[side];
      const key = hexKey(resolution.owner);
      const existing = assignments.get(key) ?? {};
      existing[resolution.edge] = edgeType;
      assignments.set(key, existing);
    });

    return assignments;
  }, [selectedVisibleLines, visibleBorderOwners]);
  const centerOwnedEdges = useMemo(
    () => createHexEdges(edgeAssignmentsByHex.get(hexKey(CENTER_HEX_COORD)) ?? {}),
    [edgeAssignmentsByHex],
  );
  const centerHasAdjacentRiver = Object.values(selectedVisibleLines).includes('river');
  const validationEdges = useMemo(
    () => (
      centerHasAdjacentRiver && !Object.values(centerOwnedEdges).includes('river')
        ? createHexEdges({ ...centerOwnedEdges, E: 'river' })
        : centerOwnedEdges
    ),
    [centerHasAdjacentRiver, centerOwnedEdges],
  );
  const validation = useMemo(
    () =>
      validateTileSnapshot({
        baseTerrain,
        relief,
        feature,
        elevation,
        edges: validationEdges,
      }),
    [baseTerrain, elevation, feature, relief, validationEdges],
  );

  const candidateSceneData = useMemo(() => {
    const mapData = Object.fromEntries(
      INSPECTOR_HEX_COORDS.map((coord) => {
        const isCenter = coord.q === CENTER_HEX_COORD.q && coord.r === CENTER_HEX_COORD.r;

        return [
          hexKey(coord),
          createTileSnapshot(coord.q, coord.r, {
            baseTerrain: isCenter ? baseTerrain : neighborTerrain,
            relief: isCenter ? relief : undefined,
            feature: isCenter ? feature : 'none',
            visibility: isCenter ? centerVisibilityValue : TILE_VISIBILITY_FOG_OF_WAR,
            elevation: isCenter ? elevation : neighborElevation,
            edges: edgeAssignmentsByHex.get(hexKey(coord)),
          }),
        ];
      }),
    );

    return {
      width: 3,
      height: 3,
      mapData,
      units: [],
      edgeOverlay: {
        focusHexId: hexKey(CENTER_HEX_COORD),
        showCornerMarkers: true,
      },
    };
  }, [
    baseTerrain,
    centerVisibilityValue,
    edgeAssignmentsByHex,
    elevation,
    feature,
    neighborElevation,
    neighborTerrain,
    relief,
  ]);

  // Remember the most recent valid scene so an invalid edit keeps the last good
  // render. Tracked in state (updated during render, React's "adjust state while
  // rendering" pattern) rather than a ref read/written during render.
  const [lastValidScene, setLastValidScene] = useState(candidateSceneData);
  if (validation.isValid && lastValidScene !== candidateSceneData) {
    setLastValidScene(candidateSceneData);
  }
  const sceneData = validation.isValid ? candidateSceneData : lastValidScene;

  const renderedTile = sceneData.mapData['1,1'];
  const renderedTerrainId = TERRAIN_TYPE_IDS[renderedTile.baseTerrain];
  const renderedBuffer = generateMapBuffer(1, 1, { [renderedTile.hex_id]: renderedTile });
  const renderedFeatureId = renderedBuffer[TILE_BUFFER_OFFSETS.featureType];
  const renderedEdges = createHexEdges(renderedTile.edges);
  const renderedEdgeMask = encodeEdgeMask(renderedEdges);

  useLoadSandboxScene(sceneData, { log: false });
  useSandboxViewportPreset(INSPECTOR_CAMERA_PRESETS[cameraView]);

  return (
    <>
      {!validation.isValid ? (
        <div style={errorCardStyle}>ERROR: {validation.reason}</div>
      ) : null}
      <div style={infoCardStyle}>
        <div style={{ marginBottom: 6, fontWeight: 700 }}>Biome Inspector</div>
        <div>Graphics Checklist Preset: {graphicPackPreset}</div>
        <div>Camera View: {cameraView}</div>
        <div>Center Hex: (q: {CENTER_HEX_COORD.q}, r: {CENTER_HEX_COORD.r})</div>
        <div>
          Buffer: [1.0, 1.0, {renderedTerrainId.toFixed(1)}, {(renderedTile.elevation ?? 0).toFixed(2)}, {renderedFeatureId.toFixed(1)}, {(renderedTile.visibility ?? TILE_VISIBILITY_VISIBLE).toFixed(1)}, {renderedEdgeMask.toFixed(1)}, 0.0]
        </div>
        <div>Selected Relief: {relief}</div>
        <div>Selected Terrain: {TERRAIN_ID_TO_TYPE[terrainType] ?? 'grassland'}</div>
        <div>Neighbor Terrain: {neighborTerrain}</div>
        <div>Selected Feature: {FEATURE_ID_TO_TYPE[featureType] ?? 'none'}</div>
        <div>Center Visibility: {centerVisibility}</div>
        <div>Selected Visible Sides: N={northLine}, NE={northEastLine}, SE={southEastLine}</div>
        <div>Selected Visible Sides: S={southLine}, SW={southWestLine}, NW={northWestLine}</div>
        <div>Rendered Terrain: {renderedTile.baseTerrain}</div>
        <div>Rendered Relief: {resolveTileRelief(renderedTile)}</div>
        <div>Rendered Feature: {renderedTile.feature}</div>
        <div>Center Owned Edges: NE={renderedEdges.NE}, E={renderedEdges.E}, SE={renderedEdges.SE}</div>
        <div>Visible Owner Map: N=&gt;SE, NE=&gt;E, SE=&gt;NE</div>
        <div>Visible Owner Map: S=&gt;NW.SE, SW=&gt;W.E, NW=&gt;SW.NE</div>
        <div style={{ marginTop: 6, color: 'rgba(242, 239, 227, 0.72)' }}>
          Checklist presets lock the center tile to legal terrain, relief, feature, edge, and visibility combinations so low-poly graphics-pack coverage can be assessed one case at a time.
        </div>
        <div style={{ marginTop: 6, color: 'rgba(242, 239, 227, 0.72)' }}>
          Visible-side controls resolve ownership through shared math, and the strip overlay is rendered directly from the center hex’s canonical border segments. Red dots are optional corner markers only.
        </div>
      </div>
    </>
  );
}
