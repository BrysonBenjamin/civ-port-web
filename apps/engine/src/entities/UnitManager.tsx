import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { color, dot, float, max, normalView, positionView, pow, sub } from 'three/tsl';
import { axialToWorld } from '@civ/math';
import { parseHexKey } from '@civ/logic';
import type { TerrainPalettePreset } from '@civ/assets';
import type { HexCoordinate, Unit } from '@civ/types';
import type { EngineRenderProfile } from '../environments/shared/types';
import {
  LOW_POLY_FACETS_THEME,
  isLowPolyFacetsProfile,
  resolveLowPolyOwnerColor,
} from '../environments/shared/lowPolyTheme';
import {
  sampleTerrainSurfaceY,
  type TerrainSurfaceSampler,
} from '../terrain/terrainSurfaceSampler';
import { resolveLowPolyUnitGeometry } from './unitGeometries';
import { extractFirstMesh, useEntityModel } from '../assets/useEntityModel';

const UNIT_GLB_TARGET_HEIGHT = 0.6;

interface UnitManagerProps {
  units: Unit[];
  worldScale: number;
  terrainSurfaceSampler?: TerrainSurfaceSampler;
  selectedUnitId?: string | null;
  terrainPalette: TerrainPalettePreset;
  renderProfile?: EngineRenderProfile;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

type EngineUnit = Unit & {
  readonly coord?: HexCoordinate;
};

interface UnitBucket {
  readonly typeId: string;
  readonly units: readonly EngineUnit[];
}

interface BucketLerpState {
  readonly unitIds: readonly string[];
  readonly positions: THREE.Vector3[];
  animating: boolean;
}

const UNIT_BUCKET_FALLBACK = 'UNIT';
const UNIT_LERP_ALPHA = 0.12;
const UNIT_HEIGHT_OFFSET = 0.4;
const UNIT_RADIUS = 0.2;
const UNIT_SEGMENTS = 16;
const SELECTION_RING_RADIUS = 0.38;
const SELECTION_RING_TUBE = 0.04;
const SELECTION_RING_LIFT = 0.05;
const UNIT_LERP_REST_EPSILON_SQ = 0.0004;

function buildUnitMaterial(terrainPalette: TerrainPalettePreset): MeshStandardNodeMaterial {
  const mat = new MeshStandardNodeMaterial();
  const viewDirection = positionView.normalize().negate();
  const fresnelTerm = max(float(0.0), dot(viewDirection, normalView));
  const rimIntensity = pow(sub(float(1.0), fresnelTerm), float(3.0));
  const rimColor = color(terrainPalette.unitRim).mul(rimIntensity).mul(float(0.45));

  mat.colorNode = color(terrainPalette.unitBase);
  mat.roughnessNode = float(0.5);
  mat.metalnessNode = float(0.1);
  mat.emissiveNode = rimColor;
  return mat;
}

function buildSelectionRingMaterial(terrainPalette: TerrainPalettePreset): MeshStandardNodeMaterial {
  const mat = new MeshStandardNodeMaterial();
  mat.colorNode = color(terrainPalette.unitRim);
  mat.emissiveNode = color(terrainPalette.unitRim).mul(float(1.25));
  mat.roughnessNode = float(0.35);
  mat.metalnessNode = float(0.12);
  return mat;
}

function buildLowPolyUnitMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: LOW_POLY_FACETS_THEME.units.neutral,
    roughness: 0.88,
    metalness: 0.04,
    flatShading: true,
    vertexColors: true,
  });
}

function buildLowPolySelectionMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: LOW_POLY_FACETS_THEME.units.selectionStroke,
    emissive: LOW_POLY_FACETS_THEME.units.selectionFill,
    emissiveIntensity: 0.42,
    roughness: 0.72,
    metalness: 0.02,
    flatShading: true,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.96,
  });
}

function resolveBucketId(unit: EngineUnit): string {
  return unit.type_id?.trim() || UNIT_BUCKET_FALLBACK;
}

function resolveUnitCoord(unit: EngineUnit): HexCoordinate {
  return unit.coord ?? parseHexKey(unit.position);
}

function resolveTargetPosition(
  target: THREE.Vector3,
  unit: EngineUnit,
  worldScale: number,
  terrainSurfaceSampler?: TerrainSurfaceSampler,
): THREE.Vector3 {
  const coord = resolveUnitCoord(unit);
  const [x, z] = axialToWorld(coord.q, coord.r, worldScale);
  const y = sampleTerrainSurfaceY(terrainSurfaceSampler, x, z, 0) + UNIT_HEIGHT_OFFSET;
  return target.set(x, y, z);
}

export function UnitManager({
  units,
  worldScale,
  terrainSurfaceSampler,
  selectedUnitId,
  terrainPalette,
  renderProfile = 'default',
  castShadow = true,
  receiveShadow = true,
}: UnitManagerProps) {
  const meshRefs = useRef<Record<string, THREE.InstancedMesh | null>>({});
  const bucketLerpStatesRef = useRef<Record<string, BucketLerpState>>({});
  const selectionRingRef = useRef<THREE.Mesh | null>(null);
  const selectedPositionRef = useRef<THREE.Vector3 | null>(null);
  const lowPolyUnits = isLowPolyFacetsProfile(renderProfile);

  const unitBuckets = useMemo<UnitBucket[]>(() => {
    const buckets = new Map<string, EngineUnit[]>();

    for (const unit of units as EngineUnit[]) {
      const typeId = resolveBucketId(unit);
      const bucket = buckets.get(typeId);
      if (bucket) {
        bucket.push(unit);
      } else {
        buckets.set(typeId, [unit]);
      }
    }

    return Array.from(buckets.entries())
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([typeId, groupedUnits]) => ({
        typeId,
        units: [...groupedUnits].sort((left, right) => left.unit_id.localeCompare(right.unit_id)),
      }));
  }, [units]);

  // Default-profile geometry: single sphere shared by every bucket. lowPoly
  // profile resolves per-type via `resolveLowPolyUnitGeometry` (see below).
  const defaultUnitGeometry = useMemo(
    () => new THREE.SphereGeometry(UNIT_RADIUS, UNIT_SEGMENTS, UNIT_SEGMENTS),
    [],
  );
  const selectionRingGeometry = useMemo(
    () => (
      lowPolyUnits
        ? new THREE.RingGeometry(SELECTION_RING_RADIUS - 0.12, SELECTION_RING_RADIUS + 0.03, 6)
        : new THREE.TorusGeometry(SELECTION_RING_RADIUS, SELECTION_RING_TUBE, 12, 48)
    ),
    [lowPolyUnits],
  );
  const unitMaterial = useMemo(
    () => (lowPolyUnits ? buildLowPolyUnitMaterial() : buildUnitMaterial(terrainPalette)),
    [lowPolyUnits, terrainPalette],
  );
  const selectionRingMaterial = useMemo(
    () => (lowPolyUnits ? buildLowPolySelectionMaterial() : buildSelectionRingMaterial(terrainPalette)),
    [lowPolyUnits, terrainPalette],
  );
  const instanceMatrix = useMemo(() => new THREE.Matrix4(), []);
  const identityRotation = useMemo(() => new THREE.Quaternion(), []);
  const scratchTargetPosition = useMemo(() => new THREE.Vector3(), []);
  const unitScale = useMemo(() => new THREE.Vector3(1, 1, 1), []);
  const scratchColor = useMemo(() => new THREE.Color(), []);

  useLayoutEffect(() => {
    const nextBucketStates: Record<string, BucketLerpState> = {};

    for (const bucket of unitBuckets) {
      const previousState = bucketLerpStatesRef.current[bucket.typeId];
      const previousPositionsByUnitId = new Map<string, THREE.Vector3>();
      let animating = false;

      if (previousState) {
        previousState.unitIds.forEach((unitId, index) => {
          const position = previousState.positions[index];
          if (position) {
            previousPositionsByUnitId.set(unitId, position);
          }
        });
      }

      const positions = bucket.units.map((unit) => {
        const previousPosition = previousPositionsByUnitId.get(unit.unit_id);
        const targetPosition = resolveTargetPosition(
          scratchTargetPosition,
          unit,
          worldScale,
          terrainSurfaceSampler,
        ).clone();
        const nextPosition = previousPosition ? previousPosition.clone() : targetPosition.clone();

        if (nextPosition.distanceToSquared(targetPosition) > UNIT_LERP_REST_EPSILON_SQ) {
          animating = true;
        }

        return nextPosition;
      });

      nextBucketStates[bucket.typeId] = {
        unitIds: bucket.units.map((unit) => unit.unit_id),
        positions,
        animating,
      };
    }

    bucketLerpStatesRef.current = nextBucketStates;

    for (const bucket of unitBuckets) {
      const mesh = meshRefs.current[bucket.typeId];
      const bucketState = bucketLerpStatesRef.current[bucket.typeId];
      if (!mesh || !bucketState) continue;

      bucketState.positions.forEach((position, index) => {
        instanceMatrix.compose(position, identityRotation, unitScale);
        mesh.setMatrixAt(index, instanceMatrix);
        if (lowPolyUnits) {
          scratchColor.set(resolveLowPolyOwnerColor(bucket.units[index]?.owner_id ?? 'neutral-owner'));
          mesh.setColorAt(index, scratchColor);
        }
      });

      mesh.count = bucket.units.length;
      mesh.instanceMatrix.needsUpdate = true;
      if (lowPolyUnits && mesh.instanceColor) {
        mesh.instanceColor.needsUpdate = true;
      }
      mesh.computeBoundingSphere();
    }
  }, [
    terrainSurfaceSampler,
    identityRotation,
    instanceMatrix,
    lowPolyUnits,
    scratchTargetPosition,
    scratchColor,
    unitBuckets,
    unitScale,
    worldScale,
  ]);

  useFrame(() => {
    selectedPositionRef.current = null;

    for (const bucket of unitBuckets) {
      const mesh = meshRefs.current[bucket.typeId];
      const bucketState = bucketLerpStatesRef.current[bucket.typeId];
      if (!mesh || !bucketState) continue;

      if (!bucketState.animating) {
        if (selectedUnitId) {
          const selectedIndex = bucketState.unitIds.indexOf(selectedUnitId);
          if (selectedIndex >= 0) {
            selectedPositionRef.current = bucketState.positions[selectedIndex] ?? null;
          }
        }
        continue;
      }

      let stillAnimating = false;
      let updatedMatrices = false;

      bucket.units.forEach((unit, index) => {
        const targetPosition = resolveTargetPosition(
          scratchTargetPosition,
          unit,
          worldScale,
          terrainSurfaceSampler,
        );
        const currentPosition = bucketState.positions[index] ?? targetPosition.clone();

        if (currentPosition.distanceToSquared(targetPosition) > UNIT_LERP_REST_EPSILON_SQ) {
          currentPosition.lerp(targetPosition, UNIT_LERP_ALPHA);
          updatedMatrices = true;
        } else {
          currentPosition.copy(targetPosition);
        }

        bucketState.positions[index] = currentPosition;

        if (currentPosition.distanceToSquared(targetPosition) > UNIT_LERP_REST_EPSILON_SQ) {
          stillAnimating = true;
        } else {
          currentPosition.copy(targetPosition);
        }

        if (selectedUnitId && unit.unit_id === selectedUnitId) {
          selectedPositionRef.current = currentPosition;
        }

        instanceMatrix.compose(currentPosition, identityRotation, unitScale);
        mesh.setMatrixAt(index, instanceMatrix);
      });

      bucketState.animating = stillAnimating;

      if (updatedMatrices) {
        mesh.instanceMatrix.needsUpdate = true;
      }
    }

    if (!selectionRingRef.current) {
      return;
    }

    const selectedPosition = selectedPositionRef.current as THREE.Vector3 | null;

    if (!selectedPosition) {
      selectionRingRef.current.visible = false;
      return;
    }

    selectionRingRef.current.visible = true;
    selectionRingRef.current.position.set(
      selectedPosition.x,
      selectedPosition.y - UNIT_HEIGHT_OFFSET + SELECTION_RING_LIFT,
      selectedPosition.z,
    );
  });

  if (unitBuckets.length === 0) return null;

  return (
    <group>
      <mesh
        ref={selectionRingRef}
        geometry={selectionRingGeometry}
        material={selectionRingMaterial}
        rotation={[Math.PI / 2, 0, 0]}
        visible={false}
        receiveShadow={false}
      />
      {unitBuckets.map((bucket) => {
        // lowPoly: per-type shape from resolveLowPolyUnitGeometry (settler =
        // hex prism, archer = cone, etc.). Default profile: single sphere.
        // GLB models override the fallback geometry when allowGlb is true.
        const fallbackGeometry = lowPolyUnits
          ? resolveLowPolyUnitGeometry(bucket.typeId)
          : defaultUnitGeometry;
        return (
          <UnitBucketMesh
            key={`${bucket.typeId}:${bucket.units.length}`}
            typeId={bucket.typeId}
            instanceCount={bucket.units.length}
            fallbackGeometry={fallbackGeometry}
            fallbackMaterial={unitMaterial}
            allowGlb={!lowPolyUnits}
            castShadow={castShadow}
            receiveShadow={receiveShadow}
            onMeshRef={(mesh) => {
              meshRefs.current[bucket.typeId] = mesh;
              if (mesh) {
                mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
              }
            }}
          />
        );
      })}
    </group>
  );
}

interface UnitBucketMeshProps {
  readonly typeId: string;
  readonly instanceCount: number;
  readonly fallbackGeometry: THREE.BufferGeometry;
  readonly fallbackMaterial: THREE.Material;
  readonly allowGlb: boolean;
  readonly castShadow: boolean;
  readonly receiveShadow: boolean;
  readonly onMeshRef: (mesh: THREE.InstancedMesh | null) => void;
}

function UnitBucketMesh({
  typeId,
  instanceCount,
  fallbackGeometry,
  fallbackMaterial,
  allowGlb,
  castShadow,
  receiveShadow,
  onMeshRef,
}: UnitBucketMeshProps) {
  const { scene } = useEntityModel('units', allowGlb ? typeId : '');
  const glbMesh = useMemo(
    () => (allowGlb ? extractFirstMesh(scene, UNIT_GLB_TARGET_HEIGHT) : null),
    [allowGlb, scene],
  );

  const geometry = glbMesh?.geometry ?? fallbackGeometry;
  const material = glbMesh
    ? Array.isArray(glbMesh.material)
      ? glbMesh.material[0] ?? fallbackMaterial
      : glbMesh.material
    : fallbackMaterial;

  return (
    <instancedMesh
      ref={onMeshRef}
      args={[geometry, material, instanceCount]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    />
  );
}
