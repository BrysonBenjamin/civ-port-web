import * as THREE from 'three';
import { AssetManifest } from '@civ/assets';
import type { EngineTileSnapshot } from '@civ/protocol';
import type {
  ImprovementType,
  ResourceType,
  TerrainFeature,
} from '@civ/types';
import {
  applyWrappedWorldOffset,
  type WorldCurvatureSettings,
  type WrappedWorldBand,
} from './terrain/wrappedWorld';
import {
  resolveTerrainAttachmentPoints,
} from './terrain/terrainAttachmentPlacement';
import type { TerrainSurfaceSampler } from './terrain/terrainSurfaceSampler';
import type {
  FeatureInstanceTransform,
  FeatureMaterialRule,
} from './FeatureAssetInstanced';
import {
  resolveLowPolyCityCenterStyle,
  resolveLowPolyFeatureStyle,
  resolveLowPolyImprovementStyle,
  resolveLowPolyResourceStyle,
  resolveLowPolyVisibilityState,
  type LowPolyPropShape,
  type LowPolyPropStyle,
} from './environments/shared/lowPolyTheme';

export interface LowPolySceneAssetDebugEntry {
  readonly key: string;
  readonly assetPath: string;
  readonly instanceCount: number;
  readonly status: 'queued' | 'ready' | 'error';
  readonly renderableCount?: number;
  readonly errorMessage?: string;
}

export interface LowPolySceneDebugSnapshot {
  readonly wrapBandKey: string;
  readonly totalVisibleTiles: number;
  readonly woodsTiles: number;
  readonly rainforestTiles: number;
  readonly visibleTreeTiles: number;
  readonly fogTreeTiles: number;
  readonly suppressedTreeTiles: number;
  readonly propBatchCount: number;
  readonly propInstanceCount: number;
  readonly assetBatchCount: number;
  readonly assetInstanceCount: number;
  readonly assetBatches: readonly LowPolySceneAssetDebugEntry[];
}

export interface PropInstance {
  readonly position: THREE.Vector3;
  readonly rotationY: number;
  readonly scale: THREE.Vector3;
}

export interface PropBatch {
  readonly key: string;
  readonly shape: LowPolyPropShape;
  readonly color: string;
  readonly emissive: string;
  readonly opacity: number;
  readonly instances: PropInstance[];
}

export interface AssetBatch {
  readonly key: string;
  readonly assetPath: string;
  readonly targetHeight: number;
  readonly materialRules: readonly FeatureMaterialRule[];
  readonly instances: FeatureInstanceTransform[];
}

export interface LowPolySceneBatchSet {
  readonly propBatches: readonly PropBatch[];
  readonly assetBatches: readonly AssetBatch[];
  readonly debugSnapshot: LowPolySceneDebugSnapshot;
}

export const DEFAULT_WRAP_BAND: WrappedWorldBand = { key: 'center', x: 0, z: 0 };
const LOW_POLY_WOODS_TREE_HEIGHT = 0.58;
const LOW_POLY_RAINFOREST_TREE_HEIGHT = 0.68;

function sumInstanceCount<T extends { readonly instances: readonly unknown[] }>(batches: readonly T[]): number {
  return batches.reduce((total, batch) => total + batch.instances.length, 0);
}

function seededFloat(seed: number): number {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function resolveImprovementType(
  improvement: EngineTileSnapshot['improvement'],
): ImprovementType | null {
  if (!improvement) {
    return null;
  }

  return typeof improvement === 'string' ? improvement : improvement.type;
}

interface PositionedAttachmentInstance {
  readonly position: THREE.Vector3;
  readonly rotationY: number;
  readonly scale: number;
}

function buildAttachmentInstances(
  tile: EngineTileSnapshot,
  style: LowPolyPropStyle,
  slot: 'feature' | 'resource' | 'improvement' | 'city',
  terrainSurfaceSampler: TerrainSurfaceSampler | undefined,
  wrapBand: WrappedWorldBand,
  curvature?: WorldCurvatureSettings | null,
): readonly PositionedAttachmentInstance[] {
  const seed = (tile.coord.q + 37) * 211 + (tile.coord.r + 53) * 431 + slot.length * 17;
  const attachmentPoints = resolveTerrainAttachmentPoints(tile, terrainSurfaceSampler, style.placement, seed);

  return attachmentPoints.map((attachmentPoint, index) => {
    const baseScale = style.scale * attachmentPoint.scale;
    const position = applyWrappedWorldOffset(
      new THREE.Vector3(
        attachmentPoint.worldX,
        attachmentPoint.worldY + style.yOffset,
        attachmentPoint.worldZ,
      ),
      wrapBand,
      curvature,
    );

    return {
      position,
      rotationY: attachmentPoint.rotationY + (seededFloat(seed + index * 17 + 5) - 0.5) * 0.2,
      scale: baseScale,
    };
  });
}

function buildPropInstances(
  tile: EngineTileSnapshot,
  style: LowPolyPropStyle,
  slot: 'feature' | 'resource' | 'improvement' | 'city',
  terrainSurfaceSampler: TerrainSurfaceSampler | undefined,
  wrapBand: WrappedWorldBand,
  curvature?: WorldCurvatureSettings | null,
): readonly PropInstance[] {
  return buildAttachmentInstances(
    tile,
    style,
    slot,
    terrainSurfaceSampler,
    wrapBand,
    curvature,
  ).map((instance) => ({
    position: instance.position,
    rotationY: instance.rotationY,
    scale: new THREE.Vector3(instance.scale, instance.scale, instance.scale),
  }));
}

function buildAssetInstances(
  tile: EngineTileSnapshot,
  style: LowPolyPropStyle,
  slot: 'feature',
  terrainSurfaceSampler: TerrainSurfaceSampler | undefined,
  wrapBand: WrappedWorldBand,
  curvature?: WorldCurvatureSettings | null,
): readonly FeatureInstanceTransform[] {
  return buildAttachmentInstances(
    tile,
    style,
    slot,
    terrainSurfaceSampler,
    wrapBand,
    curvature,
  ).map((instance) => ({
    position: instance.position,
    rotation: instance.rotationY,
    scale: instance.scale,
  }));
}

function pushBatchInstance(
  batches: Map<string, PropBatch>,
  style: LowPolyPropStyle,
  tile: EngineTileSnapshot,
  slot: 'feature' | 'resource' | 'improvement' | 'city',
  terrainSurfaceSampler: TerrainSurfaceSampler | undefined,
  wrapBand: WrappedWorldBand,
  curvature?: WorldCurvatureSettings | null,
): void {
  const visibilityState = resolveLowPolyVisibilityState(tile.visibility);
  if (visibilityState === 'unexplored') {
    return;
  }

  const color = visibilityState === 'visible' ? style.baseColor : style.fogBaseColor;
  const emissive = visibilityState === 'visible' ? style.accentColor : style.fogAccentColor;
  const opacity = visibilityState === 'visible' ? 0.98 : 0.78;
  const key = `${slot}:${style.shape}:${color}:${emissive}:${opacity}`;
  const existing = batches.get(key);
  const instances = buildPropInstances(
    tile,
    style,
    slot,
    terrainSurfaceSampler,
    wrapBand,
    curvature,
  );

  if (existing) {
    existing.instances.push(...instances);
    return;
  }

  batches.set(key, {
    key,
    shape: style.shape,
    color,
    emissive,
    opacity,
    instances: [...instances],
  });
}

function buildTreeMaterialRules(
  feature: 'woods' | 'rainforest',
  style: LowPolyPropStyle,
  visibilityState: 'visible' | 'fog',
): readonly FeatureMaterialRule[] {
  const canopyColor = visibilityState === 'visible' ? style.baseColor : style.fogBaseColor;
  const canopyEmissive = visibilityState === 'visible' ? style.accentColor : style.fogAccentColor;
  const canopyEmissiveIntensity = visibilityState === 'visible' ? 0.08 : 0.03;
  const barkColor = visibilityState === 'visible'
    ? feature === 'woods'
      ? '#70563c'
      : '#7a5c40'
    : '#5f5045';
  const barkEmissive = visibilityState === 'visible'
    ? feature === 'woods'
      ? '#2f2419'
      : '#34281d'
    : '#2b241f';

  return [
    {
      color: canopyColor,
      emissive: canopyEmissive,
      emissiveIntensity: canopyEmissiveIntensity,
      roughness: 0.98,
      metalness: 0.0,
      flatShading: true,
    },
    {
      match: /trunk|bark|stem|wood|log/i,
      color: barkColor,
      emissive: barkEmissive,
      emissiveIntensity: visibilityState === 'visible' ? 0.02 : 0.01,
      roughness: 1.0,
      metalness: 0.0,
      flatShading: true,
    },
  ];
}

function pushTreeAssetBatch(
  batches: Map<string, AssetBatch>,
  feature: 'woods' | 'rainforest',
  style: LowPolyPropStyle,
  tile: EngineTileSnapshot,
  terrainSurfaceSampler: TerrainSurfaceSampler | undefined,
  wrapBand: WrappedWorldBand,
  curvature?: WorldCurvatureSettings | null,
): void {
  const visibilityState = resolveLowPolyVisibilityState(tile.visibility);
  if (visibilityState === 'unexplored') {
    return;
  }

  const assetPath = feature === 'woods'
    ? AssetManifest.models.features.WOODS
    : AssetManifest.models.features.RAINFOREST;
  const targetHeight = feature === 'woods'
    ? LOW_POLY_WOODS_TREE_HEIGHT
    : LOW_POLY_RAINFOREST_TREE_HEIGHT;
  const key = `${feature}:${visibilityState}`;
  const existing = batches.get(key);
  const instances = buildAssetInstances(
    tile,
    style,
    'feature',
    terrainSurfaceSampler,
    wrapBand,
    curvature,
  );

  if (instances.length === 0) {
    return;
  }

  if (existing) {
    existing.instances.push(...instances);
    return;
  }

  batches.set(key, {
    key,
    assetPath,
    targetHeight,
    materialRules: buildTreeMaterialRules(feature, style, visibilityState),
    instances: [...instances],
  });
}

export function buildLowPolyBatches(
  mapData: Record<string, EngineTileSnapshot>,
  terrainSurfaceSampler: TerrainSurfaceSampler | undefined,
  wrapBand: WrappedWorldBand,
  curvature?: WorldCurvatureSettings | null,
): LowPolySceneBatchSet {
  const propBatches = new Map<string, PropBatch>();
  const assetBatches = new Map<string, AssetBatch>();
  let totalVisibleTiles = 0;
  let woodsTiles = 0;
  let rainforestTiles = 0;
  let visibleTreeTiles = 0;
  let fogTreeTiles = 0;
  let suppressedTreeTiles = 0;

  for (const tile of Object.values(mapData)) {
    const visibilityState = resolveLowPolyVisibilityState(tile.visibility);
    if (visibilityState === 'unexplored') {
      continue;
    }
    totalVisibleTiles += 1;

    const improvementType = resolveImprovementType(tile.improvement);
    const hasImprovement = improvementType !== null;
    const hasCity = tile.cityId !== null;

    if (hasCity) {
      pushBatchInstance(
        propBatches,
        resolveLowPolyCityCenterStyle(tile.ownerId),
        tile,
        'city',
        terrainSurfaceSampler,
        wrapBand,
        curvature,
      );
    }

    if (tile.resource) {
      pushBatchInstance(
        propBatches,
        resolveLowPolyResourceStyle(tile.resource as ResourceType, tile.baseTerrain),
        tile,
        'resource',
        terrainSurfaceSampler,
        wrapBand,
        curvature,
      );
    }

    if (improvementType) {
      pushBatchInstance(
        propBatches,
        resolveLowPolyImprovementStyle(improvementType),
        tile,
        'improvement',
        terrainSurfaceSampler,
        wrapBand,
        curvature,
      );
    }

    const featureStyle = resolveLowPolyFeatureStyle(tile.feature as TerrainFeature);
    const suppressFeature =
      hasImprovement && tile.feature !== 'volcano' && tile.feature !== 'reef' && tile.feature !== 'ice';

    if (tile.feature === 'woods' || tile.feature === 'rainforest') {
      if (tile.feature === 'woods') {
        woodsTiles += 1;
      } else {
        rainforestTiles += 1;
      }

      if (visibilityState === 'visible') {
        visibleTreeTiles += 1;
      } else {
        fogTreeTiles += 1;
      }

      if (suppressFeature) {
        suppressedTreeTiles += 1;
      }
    }

    if (featureStyle && !suppressFeature) {
      if (tile.feature === 'woods' || tile.feature === 'rainforest') {
        pushTreeAssetBatch(
          assetBatches,
          tile.feature,
          featureStyle,
          tile,
          terrainSurfaceSampler,
          wrapBand,
          curvature,
        );
      } else {
        pushBatchInstance(
          propBatches,
          featureStyle,
          tile,
          'feature',
          terrainSurfaceSampler,
          wrapBand,
          curvature,
        );
      }
    }
  }

  const propBatchList = Array.from(propBatches.values()).sort((left, right) => left.key.localeCompare(right.key));
  const assetBatchList = Array.from(assetBatches.values()).sort((left, right) => left.key.localeCompare(right.key));
  const debugSnapshot: LowPolySceneDebugSnapshot = {
    wrapBandKey: wrapBand.key,
    totalVisibleTiles,
    woodsTiles,
    rainforestTiles,
    visibleTreeTiles,
    fogTreeTiles,
    suppressedTreeTiles,
    propBatchCount: propBatchList.length,
    propInstanceCount: sumInstanceCount(propBatchList),
    assetBatchCount: assetBatchList.length,
    assetInstanceCount: sumInstanceCount(assetBatchList),
    assetBatches: assetBatchList.map((batch) => ({
      key: batch.key,
      assetPath: batch.assetPath,
      instanceCount: batch.instances.length,
      status: 'queued',
    })),
  };

  return {
    propBatches: propBatchList,
    assetBatches: assetBatchList,
    debugSnapshot,
  };
}

export function buildLowPolySceneDebugSnapshot(
  mapData: Record<string, EngineTileSnapshot>,
  terrainSurfaceSampler: TerrainSurfaceSampler | undefined,
  wrapBand: WrappedWorldBand,
  curvature?: WorldCurvatureSettings | null,
): LowPolySceneDebugSnapshot {
  return buildLowPolyBatches(mapData, terrainSurfaceSampler, wrapBand, curvature).debugSnapshot;
}
