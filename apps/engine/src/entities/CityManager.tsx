/**
 * @module CityManager
 * @description Renders placeholder city podiums for each founded city.
 *
 * Mirrors the `UnitManager` pattern:
 *   - one instanced mesh, one instance per city
 *   - terrain-aware Y via `sampleTerrainSurfaceY`
 *   - owner tinting via `instanceColor` (lowPolyFacets profile)
 *
 * v1 is a static placeholder: no selection ring, no name label, no animation.
 * Selection / inspection UI lives in the portal HTML layer.
 */

import * as THREE from 'three';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { color, float } from 'three/tsl';
import { axialToWorld } from '@civ/math';
import { parseHexKey } from '@civ/logic';
import type { EngineCitySnapshot } from '@civ/protocol';
import type { TerrainPalettePreset } from '@civ/assets';
import type { EngineRenderProfile } from '../environments/shared/types';
import {
  LOW_POLY_FACETS_THEME,
  isLowPolyFacetsProfile,
  resolveLowPolyCityCenterStyle,
} from '../environments/shared/lowPolyTheme';
import {
  sampleTerrainSurfaceY,
  type TerrainSurfaceSampler,
} from '../terrain/terrainSurfaceSampler';
import { getCityPodiumGeometry } from './cityGeometry';

interface CityManagerProps {
  cities: readonly EngineCitySnapshot[];
  worldScale: number;
  terrainSurfaceSampler?: TerrainSurfaceSampler;
  terrainPalette: TerrainPalettePreset;
  renderProfile?: EngineRenderProfile;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

function buildLowPolyCityMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: LOW_POLY_FACETS_THEME.cityCenter.baseColor,
    roughness: 0.92,
    metalness: 0.04,
    flatShading: true,
    vertexColors: true,   // enables per-instance accent tinting
  });
}

function buildDefaultCityMaterial(terrainPalette: TerrainPalettePreset): MeshStandardNodeMaterial {
  const mat = new MeshStandardNodeMaterial();
  mat.colorNode = color(terrainPalette.unitBase);
  mat.roughnessNode = float(0.6);
  mat.metalnessNode = float(0.08);
  return mat;
}

export function CityManager({
  cities,
  worldScale,
  terrainSurfaceSampler,
  terrainPalette,
  renderProfile = 'default',
  castShadow = true,
  receiveShadow = true,
}: CityManagerProps) {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const lowPolyCities = isLowPolyFacetsProfile(renderProfile);

  const podiumGeometry = useMemo(() => getCityPodiumGeometry(), []);
  const material = useMemo(
    () => (lowPolyCities ? buildLowPolyCityMaterial() : buildDefaultCityMaterial(terrainPalette)),
    [lowPolyCities, terrainPalette],
  );

  const instanceMatrix = useMemo(() => new THREE.Matrix4(), []);
  const identityRotation = useMemo(() => new THREE.Quaternion(), []);
  const instanceScale = useMemo(() => new THREE.Vector3(1, 1, 1), []);
  const scratchPosition = useMemo(() => new THREE.Vector3(), []);
  const scratchColor = useMemo(() => new THREE.Color(), []);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    cities.forEach((city, index) => {
      const coord = parseHexKey(city.position);
      const [x, z] = axialToWorld(coord.q, coord.r, worldScale);
      const y = sampleTerrainSurfaceY(terrainSurfaceSampler, x, z, 0);

      scratchPosition.set(x, y, z);
      // Slightly enlarge cities with higher population (cap at 1.6× for placeholders).
      const popScale = Math.min(1 + (city.population - 1) * 0.08, 1.6);
      instanceScale.set(popScale, popScale, popScale);
      instanceMatrix.compose(scratchPosition, identityRotation, instanceScale);
      mesh.setMatrixAt(index, instanceMatrix);

      if (lowPolyCities) {
        const style = resolveLowPolyCityCenterStyle(city.owner_id ?? null);
        scratchColor.set(style.accentColor);
        mesh.setColorAt(index, scratchColor);
      }
    });

    mesh.count = cities.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (lowPolyCities && mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }
    mesh.computeBoundingSphere();
  }, [
    cities,
    worldScale,
    terrainSurfaceSampler,
    lowPolyCities,
    instanceMatrix,
    identityRotation,
    instanceScale,
    scratchPosition,
    scratchColor,
  ]);

  if (cities.length === 0) return null;

  return (
    <instancedMesh
      key={`city-manager:${cities.length}`}
      ref={(mesh) => {
        meshRef.current = mesh;
        if (mesh) {
          mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        }
      }}
      args={[podiumGeometry, material, cities.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    />
  );
}
