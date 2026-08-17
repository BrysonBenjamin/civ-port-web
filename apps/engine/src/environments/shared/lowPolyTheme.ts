import type {
  BaseTerrainType,
  ImprovementType,
  ResourceCategory,
  ResourceType,
  TerrainFeature,
  YieldModifier,
} from '@civ/types';
import {
  RESOURCE_CATEGORY_BY_TYPE,
  isWaterTerrain,
} from '@civ/types';
import type { EngineRenderProfile } from './types';
import type { TerrainAttachmentPlacementProfile } from '../../terrain/terrainAttachmentPlacement';

export type LowPolyVisibilityState = 'visible' | 'fog' | 'unexplored';
export type LowPolyPropShape =
  | 'treeCluster'
  | 'canopyStack'
  | 'wetPatch'
  | 'reefFan'
  | 'icePrism'
  | 'stoneSpire'
  | 'thermalSpire'
  | 'oasisPalm'
  | 'siltFan'
  | 'cropPatch'
  | 'herdToken'
  | 'oreSpire'
  | 'seaToken'
  | 'luxuryBloom'
  | 'farmPlot'
  | 'extractor'
  | 'maritime'
  | 'tradeHub'
  | 'campCluster'
  | 'energyPylon'
  | 'cityPodium';

export interface LowPolyPropStyle {
  readonly shape: LowPolyPropShape;
  readonly baseColor: string;
  readonly accentColor: string;
  readonly fogBaseColor: string;
  readonly fogAccentColor: string;
  readonly scale: number;
  readonly yOffset: number;
  readonly placement: TerrainAttachmentPlacementProfile;
}

type TerrainTone = Record<LowPolyVisibilityState, string>;

interface TerrainPalette {
  readonly plains: TerrainTone;
  readonly grassland: TerrainTone;
  readonly tundra: TerrainTone;
  readonly desert: TerrainTone;
  readonly coast: TerrainTone;
  readonly ocean: TerrainTone;
  readonly lake: TerrainTone;
  readonly snow: TerrainTone;
}

interface LowPolyYieldTone {
  readonly label: string;
  readonly fill: string;
  readonly stroke: string;
  readonly text: string;
}

const TERRAIN_TONES: TerrainPalette = {
  plains: {
    visible: '#b8bc62',
    fog: '#7f805f',
    unexplored: '#5d5549',
  },
  grassland: {
    visible: '#5f9d56',
    fog: '#66715f',
    unexplored: '#4f5249',
  },
  tundra: {
    visible: '#9fb7c4',
    fog: '#79838f',
    unexplored: '#55585f',
  },
  desert: {
    visible: '#d8b06f',
    fog: '#9a8667',
    unexplored: '#65584b',
  },
  coast: {
    visible: '#5aa6c2',
    fog: '#607780',
    unexplored: '#47505a',
  },
  ocean: {
    visible: '#34739f',
    fog: '#516772',
    unexplored: '#3e4654',
  },
  lake: {
    visible: '#6dc8cf',
    fog: '#688489',
    unexplored: '#49535a',
  },
  snow: {
    visible: '#edf2f5',
    fog: '#9aa5ac',
    unexplored: '#666a70',
  },
};

const RESOURCE_ACCENTS: Record<ResourceType, string> = {
  bananas: '#f0d44e',
  cattle: '#8a5b3f',
  copper: '#c67b4d',
  crabs: '#f18f5d',
  deer: '#7d6755',
  fish: '#7bd7ef',
  maize: '#f1b641',
  rice: '#f3e7c4',
  sheep: '#ede7da',
  stone: '#bfb5aa',
  wheat: '#e0c46f',
  horses: '#724a38',
  iron: '#8b949d',
  niter: '#dfe7f3',
  coal: '#3f3f46',
  oil: '#2d2926',
  aluminum: '#c9d0d8',
  uranium: '#9ff070',
  citrus: '#f4a743',
  cocoa: '#7d4a34',
  coffee: '#5d3d2d',
  cotton: '#f7f2e6',
  diamonds: '#8fd9ff',
  dyes: '#5f66dc',
  furs: '#8b6f5a',
  gypsum: '#e8ddd2',
  incense: '#d3b27c',
  ivory: '#eee1cc',
  jade: '#5db990',
  marble: '#e6e2df',
  mercury: '#b7c2d9',
  pearls: '#fbf4ea',
  salt: '#f7f3ed',
  silk: '#f1d2ed',
  silver: '#d4dbe6',
  spices: '#d55e2d',
  sugar: '#f7f0d6',
  tea: '#78a557',
  tobacco: '#81604b',
  truffles: '#6a4b37',
  turtles: '#67b79c',
  whales: '#6781a4',
  wine: '#7a2440',
};

const DEFAULT_PROP_PLACEMENT = createPlacementProfile({
  instanceCount: 1,
  placementBias: 'center',
  footprintRadius: 0.18,
  minScale: 0.96,
  maxScale: 1.04,
});

const IMPROVEMENT_STYLES: Record<ImprovementType, LowPolyPropStyle> = {
  farm: buildPropStyle('farmPlot', '#836247', '#daba67', 0.88, 0.06),
  mine: buildPropStyle('extractor', '#6c6a6d', '#d8c37a', 0.9, 0.1),
  quarry: buildPropStyle('extractor', '#8b8278', '#d6cec2', 0.92, 0.1),
  solar_array: buildPropStyle('energyPylon', '#2f4a66', '#7dd0ff', 0.98, 0.14),
  data_hub: buildPropStyle('tradeHub', '#3d455d', '#9ad4f5', 0.98, 0.14),
  trading_post: buildPropStyle('tradeHub', '#6e4f3d', '#e7bc7f', 0.92, 0.12),
  camp: buildPropStyle('campCluster', '#6b553c', '#c97f42', 0.88, 0.08),
  pasture: buildPropStyle('herdToken', '#6a5c46', '#f0d5b6', 0.88, 0.08),
  fishing_boats: buildPropStyle('maritime', '#4a6d88', '#eef6ff', 0.92, 0.1),
  plantation: buildPropStyle('farmPlot', '#5f6c3a', '#d38f55', 0.92, 0.08),
  lumber_mill: buildPropStyle('extractor', '#6d4d37', '#b58c59', 0.9, 0.12),
  oil_well: buildPropStyle('energyPylon', '#41362f', '#d9b469', 0.95, 0.14),
};

const FEATURE_STYLES: Record<Exclude<TerrainFeature, 'none' | 'mountains' | 'hills'>, LowPolyPropStyle> = {
  woods: buildPropStyle(
    'treeCluster',
    '#335e31',
    '#a5e06f',
    0.74,
    0.01,
    createPlacementProfile({
      instanceCount: 12,
      placementBias: 'any',
      footprintRadius: 0.1,
      supportMode: 'footprint-min',
      supportRadius: 0.07,
      minScale: 0.88,
      maxScale: 1.04,
      searchRadius: 0.82,
      candidateCount: 240,
    }),
  ),
  rainforest: buildPropStyle(
    'canopyStack',
    '#25663d',
    '#8cf0a0',
    0.82,
    0.01,
    createPlacementProfile({
      instanceCount: 12,
      placementBias: 'any',
      footprintRadius: 0.11,
      supportMode: 'footprint-min',
      supportRadius: 0.08,
      minScale: 0.9,
      maxScale: 1.06,
      searchRadius: 0.82,
      candidateCount: 240,
    }),
  ),
  marsh: buildPropStyle('wetPatch', '#60734a', '#a9bb7a', 0.88, 0.04),
  reef: buildPropStyle('reefFan', '#3f7d95', '#ffbf7b', 0.78, 0.05),
  geothermal_fissure: buildPropStyle('thermalSpire', '#56433a', '#f09045', 0.88, 0.1),
  floodplains: buildPropStyle('siltFan', '#b18f5e', '#7ea866', 0.94, 0.03),
  ice: buildPropStyle('icePrism', '#bcd7eb', '#f8fdff', 0.86, 0.05),
  oasis: buildPropStyle('oasisPalm', '#2c7351', '#68c3d7', 0.9, 0.08),
  volcano: buildPropStyle('stoneSpire', '#6c5750', '#f19852', 1.08, 0.18),
  volcanic_soil: buildPropStyle('wetPatch', '#6f483a', '#b56a4d', 0.9, 0.03),
};

const YIELD_TONES: Record<keyof YieldModifier, LowPolyYieldTone> = {
  food: { label: 'F', fill: '#6f9536', stroke: '#d7e6a3', text: '#fbfff5' },
  production: { label: 'P', fill: '#b86f2d', stroke: '#ffd09c', text: '#fff8eb' },
  gold: { label: 'G', fill: '#b99221', stroke: '#ffe49a', text: '#fffbea' },
  science: { label: 'S', fill: '#327b93', stroke: '#9fe3f2', text: '#f2ffff' },
  culture: { label: 'C', fill: '#74549b', stroke: '#d8c4f2', text: '#fff8ff' },
  faith: { label: 'F', fill: '#68717d', stroke: '#e5e9ef', text: '#ffffff' },
};

export const LOW_POLY_FACETS_THEME = {
  terrain: TERRAIN_TONES,
  fog: {
    outline: '#cbb59c',
    unexplored: '#5e564e',
  },
  relief: {
    hillShadeDark: '#547449',
    hillShadeLight: '#b9c86a',
    mountainShadeDark: '#5b636a',
    mountainShadeLight: '#d4d7d9',
  },
  featureSurface: {
    woods: {
      visible: '#7d9b4a',
      fog: '#707659',
    },
    rainforest: {
      visible: '#5a9a58',
      fog: '#62755b',
    },
  },
  cliff: {
    visible: '#7a6555',
    fog: '#635b54',
    emissive: '#362b22',
  },
  river: {
    visible: '#8fd9ff',
    fog: '#69899a',
    emissive: '#295468',
  },
  cityBorder: {
    glowLighten: 0.22,
    emissiveLighten: 0.08,
  },
  units: {
    neutral: '#d8d0c2',
    selectionFill: '#efe29b',
    selectionStroke: '#fff8da',
  },
  yields: YIELD_TONES,
  cityCenter: buildPropStyle('cityPodium', '#6d6057', '#d4b27b', 1.08, 0.12),
} as const;

export function buildPropStyle(
  shape: LowPolyPropShape,
  baseColor: string,
  accentColor: string,
  scale: number,
  yOffset: number,
  placement: TerrainAttachmentPlacementProfile = DEFAULT_PROP_PLACEMENT,
): LowPolyPropStyle {
  return {
    shape,
    baseColor,
    accentColor,
    fogBaseColor: blendHex(baseColor, '#4c4c4c', 0.36),
    fogAccentColor: blendHex(accentColor, '#c9b59c', 0.22),
    scale,
    yOffset,
    placement,
  };
}

export function isLowPolyFacetsProfile(
  renderProfile: EngineRenderProfile | null | undefined,
): renderProfile is 'lowPolyFacets' {
  return renderProfile === 'lowPolyFacets';
}

export function resolveLowPolyVisibilityState(
  visibility: number | undefined,
): LowPolyVisibilityState {
  if (visibility === 0) return 'unexplored';
  if (visibility === 1) return 'fog';
  return 'visible';
}

export function resolveLowPolyTerrainTone(
  terrain: BaseTerrainType,
  visibility: number | undefined,
): string {
  return LOW_POLY_FACETS_THEME.terrain[terrain][resolveLowPolyVisibilityState(visibility)];
}

export function resolveLowPolyFeatureStyle(
  feature: TerrainFeature,
): LowPolyPropStyle | null {
  if (feature === 'none' || feature === 'hills' || feature === 'mountains') {
    return null;
  }

  return FEATURE_STYLES[feature];
}

export function resolveLowPolyResourceStyle(
  resource: ResourceType,
  baseTerrain: BaseTerrainType,
): LowPolyPropStyle {
  const category = RESOURCE_CATEGORY_BY_TYPE[resource];
  const accentColor = RESOURCE_ACCENTS[resource];

  if (isWaterTerrain(baseTerrain)) {
    return buildPropStyle(
      'seaToken',
      category === 'luxury' ? '#4b6f87' : '#447f8f',
      accentColor,
      0.84,
      0.08,
    );
  }

  if (resource === 'cattle' || resource === 'sheep' || resource === 'horses' || resource === 'deer') {
    return buildPropStyle('herdToken', '#6d5b47', accentColor, 0.84, 0.08);
  }

  if (resource === 'bananas' || resource === 'maize' || resource === 'rice' || resource === 'wheat' || resource === 'citrus' || resource === 'cotton' || resource === 'tea' || resource === 'coffee' || resource === 'cocoa' || resource === 'spices' || resource === 'sugar' || resource === 'tobacco' || resource === 'wine' || resource === 'silk' || resource === 'dyes' || resource === 'truffles') {
    return buildPropStyle(
      category === 'luxury' ? 'luxuryBloom' : 'cropPatch',
      category === 'luxury' ? '#6f5d3e' : '#5f6d3c',
      accentColor,
      0.84,
      0.08,
    );
  }

  if (resource === 'pearls' || resource === 'whales' || resource === 'turtles' || resource === 'crabs' || resource === 'fish') {
    return buildPropStyle('seaToken', '#4c7086', accentColor, 0.86, 0.08);
  }

  const shape = category === 'luxury' ? 'luxuryBloom' : 'oreSpire';
  const baseColor = resolveResourceBaseColor(category);
  return buildPropStyle(shape, baseColor, accentColor, 0.88, 0.1);
}

export function resolveLowPolyImprovementStyle(
  improvement: ImprovementType,
): LowPolyPropStyle {
  return IMPROVEMENT_STYLES[improvement];
}

export function resolveLowPolyCityCenterStyle(ownerId: string | null): LowPolyPropStyle {
  return {
    ...LOW_POLY_FACETS_THEME.cityCenter,
    accentColor: ownerId ? resolveLowPolyOwnerColor(ownerId) : LOW_POLY_FACETS_THEME.cityCenter.accentColor,
    fogAccentColor: ownerId
      ? blendHex(resolveLowPolyOwnerColor(ownerId), '#c9b59c', 0.22)
      : LOW_POLY_FACETS_THEME.cityCenter.fogAccentColor,
  };
}

export function resolveLowPolyOwnerColor(ownerId: string): string {
  const palette = ['#6ea6f5', '#e16a55', '#ddb85b', '#6dbd83', '#bc7ee8', '#f09b5e'];
  let hash = 0;
  for (let index = 0; index < ownerId.length; index += 1) {
    hash = (hash * 31 + ownerId.charCodeAt(index)) | 0;
  }
  return palette[Math.abs(hash) % palette.length] ?? palette[0];
}

export function resolveLowPolyYieldTone(
  yieldKey: keyof YieldModifier,
): LowPolyYieldTone {
  return LOW_POLY_FACETS_THEME.yields[yieldKey];
}

export function resolveLowPolyEdgeColor(
  edgeType: 'river' | 'cliff',
  visibility: number | undefined,
): { color: string; emissive: string; opacity: number; depth: number } | null {
  const visibilityState = resolveLowPolyVisibilityState(visibility);
  if (visibilityState === 'unexplored') {
    return null;
  }

  if (edgeType === 'river') {
    return {
      color: visibilityState === 'visible'
        ? LOW_POLY_FACETS_THEME.river.visible
        : LOW_POLY_FACETS_THEME.river.fog,
      emissive: LOW_POLY_FACETS_THEME.river.emissive,
      opacity: visibilityState === 'visible' ? 0.92 : 0.72,
      depth: 0.1,
    };
  }

  return {
    color: visibilityState === 'visible'
      ? LOW_POLY_FACETS_THEME.cliff.visible
      : LOW_POLY_FACETS_THEME.cliff.fog,
    emissive: LOW_POLY_FACETS_THEME.cliff.emissive,
    opacity: visibilityState === 'visible' ? 0.9 : 0.74,
    depth: 0.16,
  };
}

export function lightenLowPolyCityBorder(color: string, amount: number): string {
  return blendHex(color, '#fff6d8', amount);
}

function resolveResourceBaseColor(category: ResourceCategory): string {
  switch (category) {
    case 'bonus':
      return '#6d7040';
    case 'strategic':
      return '#51575d';
    case 'luxury':
      return '#6f5346';
  }
}

function createPlacementProfile(
  overrides: Partial<TerrainAttachmentPlacementProfile> & Pick<TerrainAttachmentPlacementProfile, 'instanceCount' | 'placementBias'>,
): TerrainAttachmentPlacementProfile {
  return {
    instanceCount: overrides.instanceCount,
    footprintRadius: overrides.footprintRadius ?? 0.18,
    minScale: overrides.minScale ?? 0.96,
    maxScale: overrides.maxScale ?? 1.04,
    baseLift: overrides.baseLift ?? 0,
    placementBias: overrides.placementBias,
    supportMode: overrides.supportMode ?? 'center',
    supportRadius: overrides.supportRadius,
    candidateCount: overrides.candidateCount,
    searchRadius: overrides.searchRadius,
  };
}

function blendHex(a: string, b: string, t: number): string {
  const left = hexToRgb(a);
  const right = hexToRgb(b);
  const mixed = left.map((channel, index) =>
    Math.round(channel + (right[index]! - channel) * t),
  ) as [number, number, number];
  return `#${mixed.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

function hexToRgb(hex: string): [number, number, number] {
  const normalized = hex.replace('#', '');
  const expanded = normalized.length === 3
    ? normalized.split('').map((part) => `${part}${part}`).join('')
    : normalized;
  return [
    Number.parseInt(expanded.slice(0, 2), 16),
    Number.parseInt(expanded.slice(2, 4), 16),
    Number.parseInt(expanded.slice(4, 6), 16),
  ];
}
