import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { axialToWorld } from '@civ/math';
import type { TerrainPalettePreset } from '@civ/assets';
import type { EngineTileSnapshot } from '@civ/protocol';
import { HexConstants } from './constants';
import type { ReliefPrimitiveStyle } from './environments/shared/renderProfiles';
import {
  applyWrappedWorldOffset,
  type WorldCurvatureSettings,
  type WrappedWorldBand,
} from './terrain/wrappedWorld';
import { isHillGradeTile, isMountainGradeTile } from './terrain/tilePlacement';

interface ReliefPrimitiveInstancedProps {
  readonly mapData: Record<string, EngineTileSnapshot>;
  readonly terrainPalette: TerrainPalettePreset;
  readonly style: ReliefPrimitiveStyle;
  readonly wrapBand?: WrappedWorldBand;
  readonly curvature?: WorldCurvatureSettings | null;
}

interface ReliefPrimitiveInstance {
  readonly position: THREE.Vector3;
  readonly rotation: number;
  readonly scale: THREE.Vector3;
}

interface ReliefPrimitiveBatches {
  readonly hillsVisible: ReliefPrimitiveInstance[];
  readonly hillsFog: ReliefPrimitiveInstance[];
  readonly mountainsVisible: ReliefPrimitiveInstance[];
  readonly mountainsFog: ReliefPrimitiveInstance[];
}

const DEFAULT_WRAP_BAND: WrappedWorldBand = { key: 'center', x: 0, z: 0 };
const HILL_TOKEN_Y = 0.34;
const MOUNTAIN_TOKEN_Y = 0.38;

function seededRand(seed: number): number {
  const value = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return value - Math.floor(value);
}

function resolveVisibilityBucket(tile: EngineTileSnapshot): 'visible' | 'fog' | 'hidden' {
  if (tile.visibility === 0) return 'hidden';
  if (tile.visibility === 1) return 'fog';
  return 'visible';
}

function buildInstance(
  tile: EngineTileSnapshot,
  style: ReliefPrimitiveStyle,
  wrapBand: WrappedWorldBand,
  curvature?: WorldCurvatureSettings | null,
): ReliefPrimitiveInstance {
  const [x, z] = axialToWorld(tile.coord.q, tile.coord.r, HexConstants.SIZE);
  const seed = (tile.coord.q + 101) * 193 + (tile.coord.r + 89) * 389;
  const rotation = seededRand(seed) * Math.PI * 2;
  const elevation = tile.elevation ?? 0;
  const mountain = isMountainGradeTile(tile);
  const y = style === 'lowPolyTokens'
    ? (mountain ? MOUNTAIN_TOKEN_Y : HILL_TOKEN_Y)
    : 0.3 + elevation * (mountain ? 0.5 : 0.26);
  const position = applyWrappedWorldOffset(new THREE.Vector3(x, y, z), wrapBand, curvature);

  if (style === 'lowPolyTokens') {
    return {
      position,
      rotation,
      scale: mountain
        ? new THREE.Vector3(0.82, 1.05, 0.82)
        : new THREE.Vector3(0.84, 0.36, 0.84),
    };
  }

  return {
    position,
    rotation,
    scale: mountain
      ? new THREE.Vector3(0.72, 1.22, 0.72)
      : new THREE.Vector3(0.72, 0.42, 0.72),
  };
}

function buildReliefPrimitiveBatches(
  mapData: Record<string, EngineTileSnapshot>,
  style: ReliefPrimitiveStyle,
  wrapBand: WrappedWorldBand,
  curvature?: WorldCurvatureSettings | null,
): ReliefPrimitiveBatches {
  const batches: ReliefPrimitiveBatches = {
    hillsVisible: [],
    hillsFog: [],
    mountainsVisible: [],
    mountainsFog: [],
  };

  for (const tile of Object.values(mapData)) {
    const bucket = resolveVisibilityBucket(tile);
    if (bucket === 'hidden') continue;

    const mountain = isMountainGradeTile(tile);
    const hill = !mountain && isHillGradeTile(tile);
    if (!mountain && !hill) continue;

    const instance = buildInstance(tile, style, wrapBand, curvature);
    if (mountain) {
      (bucket === 'visible' ? batches.mountainsVisible : batches.mountainsFog).push(instance);
    } else {
      (bucket === 'visible' ? batches.hillsVisible : batches.hillsFog).push(instance);
    }
  }

  return batches;
}

function applyTransforms(
  mesh: THREE.InstancedMesh | null,
  instances: readonly ReliefPrimitiveInstance[],
  dummy: THREE.Object3D,
): void {
  if (!mesh) return;

  instances.forEach((instance, index) => {
    dummy.position.copy(instance.position);
    dummy.rotation.set(0, instance.rotation, 0);
    dummy.scale.copy(instance.scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  });

  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
}

function buildMaterial(color: string, roughness: number, opacity = 1): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness: 0.02,
    flatShading: true,
    transparent: opacity < 1,
    opacity,
  });
  material.needsUpdate = true;
  return material;
}

export default function ReliefPrimitiveInstanced({
  mapData,
  terrainPalette,
  style,
  wrapBand = DEFAULT_WRAP_BAND,
  curvature,
}: ReliefPrimitiveInstancedProps) {
  const hillVisibleRef = useRef<THREE.InstancedMesh | null>(null);
  const hillFogRef = useRef<THREE.InstancedMesh | null>(null);
  const mountainVisibleRef = useRef<THREE.InstancedMesh | null>(null);
  const mountainFogRef = useRef<THREE.InstancedMesh | null>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const batches = useMemo(
    () => buildReliefPrimitiveBatches(mapData, style, wrapBand, curvature),
    [curvature, mapData, style, wrapBand],
  );
  const hillGeometry = useMemo(
    () => (
      style === 'lowPolyTokens'
        ? new THREE.CylinderGeometry(0.42, 0.5, 0.36, 6, 1)
        : new THREE.DodecahedronGeometry(0.46, 0)
    ),
    [style],
  );
  const mountainGeometry = useMemo(
    () => (
      style === 'lowPolyTokens'
        ? new THREE.ConeGeometry(0.46, 1.08, 5, 1)
        : new THREE.ConeGeometry(0.48, 1.24, 5, 2)
    ),
    [style],
  );
  const hillMaterial = useMemo(
    () => buildMaterial(
      style === 'lowPolyTokens' ? '#e6c76a' : terrainPalette.cliffBase,
      style === 'lowPolyTokens' ? 0.74 : 0.92,
    ),
    [style, terrainPalette],
  );
  const mountainMaterial = useMemo(
    () => buildMaterial(
      style === 'lowPolyTokens' ? '#f1f0df' : terrainPalette.feature.stone,
      style === 'lowPolyTokens' ? 0.68 : 0.96,
    ),
    [style, terrainPalette],
  );
  const hillFogMaterial = useMemo(
    () => buildMaterial('#76634b', 0.98, 0.78),
    [],
  );
  const mountainFogMaterial = useMemo(
    () => buildMaterial('#6c6258', 1.0, 0.82),
    [],
  );

  useLayoutEffect(() => {
    applyTransforms(hillVisibleRef.current, batches.hillsVisible, dummy);
    applyTransforms(hillFogRef.current, batches.hillsFog, dummy);
    applyTransforms(mountainVisibleRef.current, batches.mountainsVisible, dummy);
    applyTransforms(mountainFogRef.current, batches.mountainsFog, dummy);
  }, [batches, dummy]);

  if (
    batches.hillsVisible.length === 0 &&
    batches.hillsFog.length === 0 &&
    batches.mountainsVisible.length === 0 &&
    batches.mountainsFog.length === 0
  ) {
    return null;
  }

  return (
    <group>
      {batches.hillsVisible.length > 0 && (
        <instancedMesh
          ref={hillVisibleRef}
          args={[hillGeometry, hillMaterial, batches.hillsVisible.length]}
          castShadow={false}
          receiveShadow={false}
        />
      )}
      {batches.hillsFog.length > 0 && (
        <instancedMesh
          ref={hillFogRef}
          args={[hillGeometry, hillFogMaterial, batches.hillsFog.length]}
          castShadow={false}
          receiveShadow={false}
        />
      )}
      {batches.mountainsVisible.length > 0 && (
        <instancedMesh
          ref={mountainVisibleRef}
          args={[mountainGeometry, mountainMaterial, batches.mountainsVisible.length]}
          castShadow={false}
          receiveShadow={false}
        />
      )}
      {batches.mountainsFog.length > 0 && (
        <instancedMesh
          ref={mountainFogRef}
          args={[mountainGeometry, mountainFogMaterial, batches.mountainsFog.length]}
          castShadow={false}
          receiveShadow={false}
        />
      )}
    </group>
  );
}
