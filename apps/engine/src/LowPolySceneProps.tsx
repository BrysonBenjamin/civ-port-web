import { Component, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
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
import FeatureAssetInstanced, {
  type FeatureAssetDebugState,
  type FeatureInstanceTransform,
  type FeatureMaterialRule,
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

interface LowPolyScenePropsProps {
  readonly mapData: Record<string, EngineTileSnapshot>;
  readonly terrainSurfaceSampler?: TerrainSurfaceSampler;
  readonly wrapBand?: WrappedWorldBand;
  readonly curvature?: WorldCurvatureSettings | null;
  readonly renderDebug?: boolean;
  readonly onDebugSnapshotChange?: (snapshot: LowPolySceneDebugSnapshot) => void;
}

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

interface PropInstance {
  readonly position: THREE.Vector3;
  readonly rotationY: number;
  readonly scale: THREE.Vector3;
}

interface PropBatch {
  readonly key: string;
  readonly shape: LowPolyPropShape;
  readonly color: string;
  readonly emissive: string;
  readonly opacity: number;
  readonly instances: PropInstance[];
}

interface AssetBatch {
  readonly key: string;
  readonly assetPath: string;
  readonly targetHeight: number;
  readonly materialRules: readonly FeatureMaterialRule[];
  readonly instances: FeatureInstanceTransform[];
}

interface LowPolySceneBatchSet {
  readonly propBatches: readonly PropBatch[];
  readonly assetBatches: readonly AssetBatch[];
  readonly debugSnapshot: LowPolySceneDebugSnapshot;
}

const DEFAULT_WRAP_BAND: WrappedWorldBand = { key: 'center', x: 0, z: 0 };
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

function createGeometry(shape: LowPolyPropShape): THREE.BufferGeometry {
  switch (shape) {
    case 'treeCluster': {
      const geometry = new THREE.ConeGeometry(0.34, 1.54, 6, 1);
      geometry.translate(0, 0.77, 0);
      return geometry;
    }
    case 'canopyStack': {
      const geometry = new THREE.ConeGeometry(0.44, 1.84, 5, 2);
      geometry.translate(0, 0.92, 0);
      return geometry;
    }
    case 'wetPatch':
      return new THREE.CylinderGeometry(0.34, 0.42, 0.12, 6, 1);
    case 'reefFan':
      return new THREE.OctahedronGeometry(0.3, 0);
    case 'icePrism':
      return new THREE.ConeGeometry(0.22, 0.72, 4, 1);
    case 'stoneSpire':
      return new THREE.ConeGeometry(0.32, 1.0, 5, 1);
    case 'thermalSpire':
      return new THREE.CylinderGeometry(0.14, 0.22, 0.78, 6, 1);
    case 'oasisPalm':
      return new THREE.ConeGeometry(0.26, 0.84, 5, 1);
    case 'siltFan':
      return new THREE.CylinderGeometry(0.36, 0.44, 0.1, 6, 1);
    case 'cropPatch':
      return new THREE.CylinderGeometry(0.3, 0.38, 0.18, 6, 1);
    case 'herdToken':
      return new THREE.DodecahedronGeometry(0.24, 0);
    case 'oreSpire':
      return new THREE.OctahedronGeometry(0.28, 0);
    case 'seaToken':
      return new THREE.IcosahedronGeometry(0.24, 0);
    case 'luxuryBloom':
      return new THREE.IcosahedronGeometry(0.3, 0);
    case 'farmPlot':
      return new THREE.CylinderGeometry(0.34, 0.42, 0.15, 6, 1);
    case 'extractor':
      return new THREE.CylinderGeometry(0.2, 0.28, 0.82, 5, 1);
    case 'maritime':
      return new THREE.ConeGeometry(0.26, 0.6, 3, 1);
    case 'tradeHub':
      return new THREE.CylinderGeometry(0.28, 0.34, 0.6, 6, 1);
    case 'campCluster':
      return new THREE.TetrahedronGeometry(0.34, 0);
    case 'energyPylon':
      return new THREE.ConeGeometry(0.2, 0.92, 4, 1);
    case 'cityPodium':
      return new THREE.CylinderGeometry(0.46, 0.58, 0.5, 6, 1);
  }
}

function buildMaterial(
  color: string,
  emissive: string,
  opacity: number,
): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity: opacity >= 0.9 ? 0.38 : 0.18,
    roughness: 0.92,
    metalness: 0.02,
    flatShading: true,
    transparent: opacity < 1,
    opacity,
  });
  material.needsUpdate = true;
  return material;
}

function applyInstanceTransforms(
  mesh: THREE.InstancedMesh | null,
  instances: readonly PropInstance[],
): void {
  if (!mesh) {
    return;
  }

  const dummy = new THREE.Object3D();
  instances.forEach((instance, index) => {
    dummy.position.copy(instance.position);
    dummy.rotation.set(0, instance.rotationY, 0);
    dummy.scale.copy(instance.scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  });

  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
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

function buildLowPolyBatches(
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

function BatchMesh({ batch }: { batch: PropBatch }) {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const geometry = useMemo(() => createGeometry(batch.shape), [batch.shape]);
  const material = useMemo(
    () => buildMaterial(batch.color, batch.emissive, batch.opacity),
    [batch.color, batch.emissive, batch.opacity],
  );

  useLayoutEffect(() => {
    applyInstanceTransforms(meshRef.current, batch.instances);
  }, [batch.instances]);

  if (batch.instances.length === 0) {
    return null;
  }

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, batch.instances.length]}
      castShadow={false}
      receiveShadow={false}
      frustumCulled={false}
      renderOrder={9}
    />
  );
}

function AssetBatchMesh({
  batch,
  onDebugStateChange,
}: {
  batch: AssetBatch;
  onDebugStateChange?: (state: FeatureAssetDebugState) => void;
}) {
  return (
    <FeatureAssetInstanced
      assetPath={batch.assetPath}
      instances={batch.instances}
      targetHeight={batch.targetHeight}
      materialRules={batch.materialRules}
      castShadow={false}
      receiveShadow={false}
      debugKey={batch.key}
      onDebugStateChange={onDebugStateChange}
    />
  );
}

interface AssetBatchErrorBoundaryProps {
  readonly resetKey: string;
  readonly onError: (message: string) => void;
  readonly children: ReactNode;
}

interface AssetBatchErrorBoundaryState {
  readonly hasError: boolean;
}

class AssetBatchErrorBoundary extends Component<
  AssetBatchErrorBoundaryProps,
  AssetBatchErrorBoundaryState
> {
  override state: AssetBatchErrorBoundaryState = {
    hasError: false,
  };

  static getDerivedStateFromError(): AssetBatchErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: unknown): void {
    this.props.onError(error instanceof Error ? error.message : String(error));
  }

  override componentDidUpdate(prevProps: AssetBatchErrorBoundaryProps): void {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  override render(): ReactNode {
    if (this.state.hasError) {
      return null;
    }

    return this.props.children;
  }
}

export default function LowPolySceneProps({
  mapData,
  terrainSurfaceSampler,
  wrapBand = DEFAULT_WRAP_BAND,
  curvature,
  renderDebug = false,
  onDebugSnapshotChange,
}: LowPolyScenePropsProps) {
  if (renderDebug) {
    console.warn('[RenderDebug][lowPolyScenePropsRender]', wrapBand.key);
  }
  const { propBatches, assetBatches, debugSnapshot: baseDebugSnapshot } = useMemo(
    () => buildLowPolyBatches(mapData, terrainSurfaceSampler, wrapBand, curvature),
    [curvature, mapData, terrainSurfaceSampler, wrapBand],
  );
  const [assetDebugStateByKey, setAssetDebugStateByKey] = useState<Record<string, LowPolySceneAssetDebugEntry>>({});

  useEffect(() => {
    setAssetDebugStateByKey({});
  }, [baseDebugSnapshot.assetBatchCount, baseDebugSnapshot.assetInstanceCount, wrapBand.key]);

  const handleAssetDebugStateChange = useCallback((state: FeatureAssetDebugState) => {
    if (!state.key) {
      return;
    }

    setAssetDebugStateByKey((current) => {
      const nextEntry: LowPolySceneAssetDebugEntry = {
        key: state.key!,
        assetPath: state.assetPath,
        instanceCount: state.instanceCount,
        status: state.status,
        renderableCount: state.renderableCount,
      };
      const previous = current[state.key!];
      if (
        previous
        && previous.status === nextEntry.status
        && previous.instanceCount === nextEntry.instanceCount
        && previous.renderableCount === nextEntry.renderableCount
        && previous.assetPath === nextEntry.assetPath
      ) {
        return current;
      }

      return {
        ...current,
        [state.key!]: nextEntry,
      };
    });
  }, []);

  const handleAssetDebugError = useCallback((batch: AssetBatch, message: string) => {
    setAssetDebugStateByKey((current) => ({
      ...current,
      [batch.key]: {
        key: batch.key,
        assetPath: batch.assetPath,
        instanceCount: batch.instances.length,
        status: 'error',
        errorMessage: message,
      },
    }));
  }, []);

  const debugSnapshot = useMemo<LowPolySceneDebugSnapshot>(() => {
    if (!renderDebug) {
      return baseDebugSnapshot;
    }

    return {
      ...baseDebugSnapshot,
      assetBatches: baseDebugSnapshot.assetBatches.map((batch) => assetDebugStateByKey[batch.key] ?? batch),
    };
  }, [assetDebugStateByKey, baseDebugSnapshot, renderDebug]);

  useEffect(() => {
    if (renderDebug) {
      console.warn('[RenderDebug][lowPolyScenePropsLocal]', JSON.stringify(debugSnapshot));
    }
  }, [debugSnapshot, renderDebug]);

  useEffect(() => {
    if (!renderDebug || !onDebugSnapshotChange) {
      return;
    }

    onDebugSnapshotChange(debugSnapshot);
  }, [debugSnapshot, onDebugSnapshotChange, renderDebug]);

  if (propBatches.length === 0 && assetBatches.length === 0) {
    return null;
  }

  return (
    <group>
      {propBatches.map((batch) => (
        <BatchMesh key={batch.key} batch={batch} />
      ))}
      <Suspense fallback={null}>
        {assetBatches.map((batch) => (
          <AssetBatchErrorBoundary
            key={batch.key}
            resetKey={`${batch.key}:${batch.instances.length}`}
            onError={(message) => handleAssetDebugError(batch, message)}
          >
            <AssetBatchMesh
              batch={batch}
              onDebugStateChange={renderDebug ? handleAssetDebugStateChange : undefined}
            />
          </AssetBatchErrorBoundary>
        ))}
      </Suspense>
    </group>
  );
}
