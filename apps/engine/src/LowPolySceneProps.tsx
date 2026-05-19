import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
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

const DEFAULT_WRAP_BAND: WrappedWorldBand = { key: 'center', x: 0, z: 0 };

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
    case 'treeCluster':
      return new THREE.ConeGeometry(0.28, 0.9, 6, 1);
    case 'canopyStack':
      return new THREE.ConeGeometry(0.34, 1.08, 5, 2);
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

function buildPropInstances(
  tile: EngineTileSnapshot,
  style: LowPolyPropStyle,
  slot: 'feature' | 'resource' | 'improvement' | 'city',
  terrainSurfaceSampler: TerrainSurfaceSampler | undefined,
  wrapBand: WrappedWorldBand,
  curvature?: WorldCurvatureSettings | null,
): readonly PropInstance[] {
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
      scale: new THREE.Vector3(baseScale, baseScale, baseScale),
    };
  });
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

function buildLowPolyBatches(
  mapData: Record<string, EngineTileSnapshot>,
  terrainSurfaceSampler: TerrainSurfaceSampler | undefined,
  wrapBand: WrappedWorldBand,
  curvature?: WorldCurvatureSettings | null,
): PropBatch[] {
  const batches = new Map<string, PropBatch>();

  for (const tile of Object.values(mapData)) {
    if ((tile.visibility ?? 0) === 0) {
      continue;
    }

    const improvementType = resolveImprovementType(tile.improvement);
    const hasImprovement = improvementType !== null;
    const hasCity = tile.cityId !== null;

    if (hasCity) {
      pushBatchInstance(
        batches,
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
        batches,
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
        batches,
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

    if (featureStyle && !suppressFeature) {
      pushBatchInstance(
        batches,
        featureStyle,
        tile,
        'feature',
        terrainSurfaceSampler,
        wrapBand,
        curvature,
      );
    }
  }

  return Array.from(batches.values()).sort((left, right) => left.key.localeCompare(right.key));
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
      renderOrder={9}
    />
  );
}

export default function LowPolySceneProps({
  mapData,
  terrainSurfaceSampler,
  wrapBand = DEFAULT_WRAP_BAND,
  curvature,
}: LowPolyScenePropsProps) {
  const batches = useMemo(
    () => buildLowPolyBatches(mapData, terrainSurfaceSampler, wrapBand, curvature),
    [curvature, mapData, terrainSurfaceSampler, wrapBand],
  );

  if (batches.length === 0) {
    return null;
  }

  return (
    <group>
      {batches.map((batch) => (
        <BatchMesh key={batch.key} batch={batch} />
      ))}
    </group>
  );
}
