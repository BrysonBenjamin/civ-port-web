import { Component, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import type { EngineTileSnapshot } from '@civ/protocol';
import {
  type WorldCurvatureSettings,
  type WrappedWorldBand,
} from './terrain/wrappedWorld';
import type { TerrainSurfaceSampler } from './terrain/terrainSurfaceSampler';
import FeatureAssetInstanced, {
  type FeatureAssetDebugState,
} from './FeatureAssetInstanced';
import type { LowPolyPropShape } from './environments/shared/lowPolyTheme';
import {
  buildLowPolyBatches,
  DEFAULT_WRAP_BAND,
  type AssetBatch,
  type LowPolySceneAssetDebugEntry,
  type LowPolySceneDebugSnapshot,
  type PropBatch,
  type PropInstance,
} from './lowPolySceneBatches';

interface LowPolyScenePropsProps {
  readonly mapData: Record<string, EngineTileSnapshot>;
  readonly terrainSurfaceSampler?: TerrainSurfaceSampler;
  readonly wrapBand?: WrappedWorldBand;
  readonly curvature?: WorldCurvatureSettings | null;
  readonly renderDebug?: boolean;
  readonly onDebugSnapshotChange?: (snapshot: LowPolySceneDebugSnapshot) => void;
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

  // Reset the per-key asset debug state whenever the underlying batch set
  // changes. Done during render (React's "adjust state while rendering"
  // pattern) rather than in an effect to avoid a cascading extra commit.
  const assetBatchResetKey = `${baseDebugSnapshot.assetBatchCount}:${baseDebugSnapshot.assetInstanceCount}:${wrapBand.key}`;
  const [prevAssetBatchResetKey, setPrevAssetBatchResetKey] = useState(assetBatchResetKey);
  if (prevAssetBatchResetKey !== assetBatchResetKey) {
    setPrevAssetBatchResetKey(assetBatchResetKey);
    setAssetDebugStateByKey({});
  }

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
