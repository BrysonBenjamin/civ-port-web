import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { color, dot, float, max, normalView, positionView, pow, sub } from 'three/tsl';
import { axialToWorld } from '@civ/math';
import { parseHexKey } from '@civ/logic';
import type { TerrainPalettePreset } from '@civ/assets';

interface UnitManagerProps {
  units: any[];
  worldScale: number;
  heightSampler?: (worldX: number, worldZ: number) => number;
  terrainPalette: TerrainPalettePreset;
}

function EngineUnit({
  unit,
  worldScale,
  heightSampler,
  terrainPalette,
}: {
  unit: any;
  worldScale: number;
  heightSampler?: (worldX: number, worldZ: number) => number;
  terrainPalette: TerrainPalettePreset;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const material = useMemo(() => {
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
  }, [terrainPalette]);

  const targetPos = useMemo(() => {
    const coord = unit.coord ?? parseHexKey(unit.position ?? "0,0");
    const [x, z] = axialToWorld(coord.q, coord.r, worldScale);
    const y = (heightSampler ? heightSampler(x, z) : 0) + 0.4;
    return new THREE.Vector3(x, y, z);
  }, [heightSampler, unit, worldScale]);

  useFrame(() => {
    if (!meshRef.current) return;
    meshRef.current.position.lerp(targetPos, 0.12);
  });

  return (
    <mesh ref={meshRef} position={targetPos} castShadow receiveShadow material={material}>
      <sphereGeometry args={[0.2, 16, 16]} />
    </mesh>
  );
}

export function UnitManager({ units, worldScale, heightSampler, terrainPalette }: UnitManagerProps) {
  if (!units || !units.length) return null;
  return (
    <group>
      {units.map((u) => (
        <EngineUnit
          key={u.unit_id}
          unit={u}
          worldScale={worldScale}
          heightSampler={heightSampler}
          terrainPalette={terrainPalette}
        />
      ))}
    </group>
  );
}
