import { useMemo, useRef } from 'react';
import * as THREE from 'three/webgpu';
import {
  storage,
  instanceIndex,
  color,
  mix,
  normalWorld,
  positionWorld,
  positionLocal,
  vec3,
  float,
  add,
  mul,
  select,
  equal,
  smoothstep,
} from 'three/tsl';
import type { TerrainPalettePreset } from '@civ/assets';
import { HEX_GEOMETRY_THETA_START, HEX_LAYOUT, TILE_BUFFER_STRIDE } from '@civ/math';
import { HexConstants } from './constants';
import { createSplatMaterial, type SplatUniforms } from './renderer/materials/SplatMaterial';
import type { TileGridDebugView } from './environments/shared/types';

interface TileGridProps {
  mapBuffer: Float32Array;
  count: number;
  terrainPalette: TerrainPalettePreset;
  debugView?: TileGridDebugView;
  showGrid?: boolean;
  grassTexture?: THREE.Texture;
  rockTexture?: THREE.Texture;
  // Called once after the splat material is built; use to wire edge uniforms to a debug UI.
  onSplatReady?: (uniforms: SplatUniforms) => void;
}

export default function TileGrid({
  mapBuffer,
  count,
  terrainPalette,
  debugView = 'terrain',
  showGrid = false,
  grassTexture,
  rockTexture,
  onSplatReady,
}: TileGridProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const bufferAttr = useMemo(() => {
    return new THREE.StorageInstancedBufferAttribute(mapBuffer, 3);
  }, [mapBuffer]);

  const materialNode = useMemo(() => {
    try {
      const tileChunkCount = count * (TILE_BUFFER_STRIDE / 3);
      // Each tile is packed as [q, r, terrainType] + [elevation, featureType, visibility].
      const tileData = storage(bufferAttr, 'vec3', tileChunkCount).element(add(instanceIndex, instanceIndex));
      const qNode = tileData.x;
      const rNode = tileData.y;
      const typeIdNode = tileData.z;

      const radius = float(HexConstants.SIZE);
      const sqrt3  = float(Math.sqrt(3));
      const px     = mul(radius, mul(float(1.5), qNode));
      const pzTerm = add(rNode, mul(qNode, float(0.5)));
      const pz     = mul(mul(radius, sqrt3), pzTerm);

      const finalPosition = add(positionLocal, vec3(px, float(0.0), pz));
      const normalDebugColor = mul(add(normalWorld, vec3(1.0)), float(0.5));
      const positionDebugColor = mul(add(positionWorld, vec3(4.0)), float(0.125));

      // ── Splat path: real grass/rock textures blended by slope ────────────
      if (grassTexture && rockTexture) {
        const { material: mat, uniforms } = createSplatMaterial({ grassTexture, rockTexture });
        mat.flatShading  = false;
        mat.wireframe    = showGrid;
        mat.positionNode = finalPosition;
        mat.aoNode       = float(1.0) as any;
        if (debugView === 'normalWorld') {
          mat.colorNode = normalDebugColor as any;
        } else if (debugView === 'positionWorld') {
          mat.colorNode = positionDebugColor as any;
        }
        if (onSplatReady) onSplatReady(uniforms);
        return mat;
      }

      // ── Palette fallback: per-biome solid colours ─────────────────────────
      const plainsColor   = color(terrainPalette.terrain.plains);
      const grasslandColor = color(terrainPalette.terrain.grassland);
      const tundraColor   = color(terrainPalette.terrain.tundra);
      const desertColor   = color(terrainPalette.terrain.desert);
      const coastColor    = color(terrainPalette.terrain.coast);
      const oceanColor    = color(terrainPalette.terrain.ocean);
      const snowColor     = color(terrainPalette.terrain.snow);

      const biomeColor = select(equal(typeIdNode, float(1.0)), plainsColor,
        select(equal(typeIdNode, float(2.0)), grasslandColor,
        select(equal(typeIdNode, float(3.0)), tundraColor,
        select(equal(typeIdNode, float(4.0)), desertColor,
        select(equal(typeIdNode, float(5.0)), oceanColor,
        select(equal(typeIdNode, float(6.0)), snowColor,
        select(equal(typeIdNode, float(7.0)), coastColor, oceanColor)))))));

      const isOcean  = equal(typeIdNode, float(5.0)) as any;
      const isCoast  = equal(typeIdNode, float(7.0)) as any;
      const isSnow   = equal(typeIdNode, float(6.0)) as any;
      const isTundra = equal(typeIdNode, float(3.0)) as any;

      const roughnessNode = select(isOcean, float(0.2),
        select(isCoast, float(0.28),
        select(isSnow, float(0.62),
        select(isTundra, float(0.72), float(0.9))))) as any;
      const metalnessNode = select(isOcean, float(0.35),
        select(isCoast, float(0.28), float(0.02))) as any;

      const cliffColor   = mix(color(terrainPalette.cliffShadow), color(terrainPalette.cliffBase),
                               smoothstep(float(-0.05), float(0.72), normalWorld.y));
      const terrainColor = mix(cliffColor, vec3(biomeColor as any),
                               smoothstep(float(0.72), float(0.97), normalWorld.y));
      const resolvedColorNode = debugView === 'normalWorld'
        ? normalDebugColor
        : debugView === 'positionWorld'
          ? positionDebugColor
          : terrainColor;

      const mat = new THREE.MeshStandardNodeMaterial();
      mat.flatShading    = false;
      mat.wireframe      = showGrid;
      mat.positionNode   = finalPosition;
      mat.colorNode      = resolvedColorNode as any;
      mat.roughnessNode  = roughnessNode;
      mat.metalnessNode  = metalnessNode;
      mat.aoNode         = float(1.0);

      return mat;
    } catch (e: any) {
      console.error('MATERIAL NODE CRASH:', e);
      document.body.innerHTML = `<h1 style="color:red;z-index:9999;position:absolute;">${e.message}<br/>${e.stack}</h1>`;
      return new THREE.MeshBasicMaterial({ color: 'red' });
    }
  }, [bufferAttr, count, debugView, grassTexture, rockTexture, showGrid, terrainPalette, onSplatReady]);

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
