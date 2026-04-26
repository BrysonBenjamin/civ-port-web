import { useMemo, useRef } from 'react';
import * as THREE from 'three/webgpu';
import {
  storage,
  instanceIndex,
  color,
  mix,
  normalWorld,
  positionLocal,
  vec2,
  vec3,
  float,
  add,
  sub,
  mul,
  div,
  select,
  equal,
  texture,
  clamp,
  smoothstep,
  varying,
} from 'three/tsl';
import type { TerrainPalettePreset } from '@civ/assets';
import { HEX_GEOMETRY_THETA_START, HEX_LAYOUT } from '@civ/math';
import { HexConstants } from './constants';
import { TERRAIN_BAKE_RESOLUTION } from './renderer/compute/HeightmapCompute';

interface TileGridProps {
  mapBuffer: Float32Array;
  count: number;
  heightmapTexture?: any;
  terrainPalette: TerrainPalettePreset;
  showGrid?: boolean;
}

export default function TileGrid({
  mapBuffer,
  count,
  heightmapTexture,
  terrainPalette,
  showGrid = false,
}: TileGridProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const bufferAttr = useMemo(() => {
    return new THREE.StorageInstancedBufferAttribute(mapBuffer, 4);
  }, [mapBuffer]);

  const materialNode = useMemo(() => {
    try {
      const tileData = storage(bufferAttr, 'vec4', count).element(instanceIndex);
      const qNode = tileData.x;
      const rNode = tileData.y;
      const typeIdNode = tileData.z;

      const radius = float(HexConstants.SIZE);
      const sqrt3 = float(Math.sqrt(3));
      const px = mul(radius, mul(float(1.5), qNode));
      const pzTerm = add(rNode, mul(qNode, float(0.5)));
      const pz = mul(mul(radius, sqrt3), pzTerm);

      const texel = float(1.0 / TERRAIN_BAKE_RESOLUTION);
      const heightmapSize = float(TERRAIN_BAKE_RESOLUTION);
      const halfWidth = div(heightmapSize, float(2.0));
      const uRaw = div(add(qNode, halfWidth), heightmapSize);
      const vRaw = div(add(rNode, halfWidth), heightmapSize);
      const uv0 = vec2(
        clamp(uRaw, texel, sub(float(1.0), texel)),
        clamp(vRaw, texel, sub(float(1.0), texel)),
      );

      let heightVar: any = float(0.0);
      if (heightmapTexture) {
        heightVar = varying(texture(heightmapTexture, uv0).r, 'vHeight');
      }

      const heightDisplacement = mul(heightVar, float(HexConstants.ELEV_SCALE));
      const finalPosition = add(positionLocal, vec3(px, heightDisplacement, pz));

      const plainsColor = color(terrainPalette.terrain.plains);
      const grasslandColor = color(terrainPalette.terrain.grassland);
      const tundraColor = color(terrainPalette.terrain.tundra);
      const desertColor = color(terrainPalette.terrain.desert);
      const oceanColor = color(terrainPalette.terrain.ocean);
      const snowColor = color(terrainPalette.terrain.snow);

      const biomeColor = select(equal(typeIdNode, float(1.0)), plainsColor,
        select(equal(typeIdNode, float(2.0)), grasslandColor,
        select(equal(typeIdNode, float(3.0)), tundraColor,
        select(equal(typeIdNode, float(4.0)), desertColor,
        select(equal(typeIdNode, float(5.0)), oceanColor,
        select(equal(typeIdNode, float(6.0)), snowColor, oceanColor))))));

      const isOcean = equal(typeIdNode, float(5.0)) as any;
      const isSnow = equal(typeIdNode, float(6.0)) as any;
      const isTundra = equal(typeIdNode, float(3.0)) as any;

      const roughnessNode = select(isOcean, float(0.2),
        select(isSnow, float(0.62),
        select(isTundra, float(0.72), float(0.9)))) as any;
      const metalnessNode = select(isOcean, float(0.35), float(0.02)) as any;

      const mat = new THREE.MeshStandardNodeMaterial();
      mat.flatShading = false;
      mat.wireframe = showGrid;
      mat.positionNode = finalPosition;

      const cliffColor = mix(
        color(terrainPalette.cliffShadow),
        color(terrainPalette.cliffBase),
        smoothstep(float(-0.05), float(0.72), normalWorld.y),
      );
      const terrainColor = mix(cliffColor, vec3(biomeColor as any), smoothstep(float(0.72), float(0.97), normalWorld.y));

      mat.colorNode = terrainColor as any;
      mat.roughnessNode = roughnessNode as any;
      mat.metalnessNode = metalnessNode as any;
      mat.aoNode = float(1.0);

      return mat;
    } catch (e: any) {
      console.error("MATERIAL NODE CRASH:", e);
      document.body.innerHTML = `<h1 style="color:red;z-index:9999;position:absolute;">${e.message}<br/>${e.stack}</h1>`;
      return new THREE.MeshBasicMaterial({ color: 'red' });
    }
  }, [bufferAttr, count, heightmapTexture, showGrid, terrainPalette]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, materialNode, count]}
      castShadow
      receiveShadow
      userData={{ groundPicker: true }}
    >
      {/* Explicit flat-top hex prism to match the shared axial layout math. */}
      <cylinderGeometry
        args={[HexConstants.SIZE, HexConstants.SIZE, 0.5, 6, 1, false, HEX_GEOMETRY_THETA_START]}
        userData={{ hexLayout: HEX_LAYOUT }}
      />
    </instancedMesh>
  );
}
