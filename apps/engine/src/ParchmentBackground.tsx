import { useEffect, useMemo } from 'react';
import * as THREE from 'three/webgpu';
import {
  add,
  color,
  div,
  float,
  length,
  mix,
  mul,
  mx_fractal_noise_float,
  positionWorld,
  smoothstep,
  sub,
  texture,
  vec2,
  vec3,
} from 'three/tsl';
import type { WorldBounds } from './constants';

export type ParchmentVariant = 'textured' | 'procedural';

interface ParchmentBackgroundProps {
  worldBounds?: WorldBounds | null;
  parchmentTexture?: THREE.Texture | null;
  noiseTexture?: THREE.Texture | null;
  variant?: ParchmentVariant;
}

function buildVignette(cx: number, cz: number, ww: number, wh: number) {
  const relX = div(sub(positionWorld.x, float(cx)), float(ww * 0.5));
  const relZ = div(sub(positionWorld.z, float(cz)), float(wh * 0.5));
  const ellDist = length(vec2(relX, relZ));
  const vignette = smoothstep(float(0.7), float(2.2), ellDist);
  const vignetteEdge = vec3(color(0x2d1a0a) as any);
  return { vignette, vignetteEdge };
}

function buildTexturedMaterial(
  parchTex: THREE.Texture | null,
  noiseTex: THREE.Texture | null,
  cx: number,
  cz: number,
  ww: number,
  wh: number,
): THREE.MeshBasicNodeMaterial {
  const mat = new THREE.MeshBasicNodeMaterial();
  mat.depthWrite = false;

  const { vignette, vignetteEdge } = buildVignette(cx, cz, ww, wh);

  const parchUV = div(positionWorld.xz, float(60.0));
  const rawColor = parchTex
    ? vec3(texture(parchTex, parchUV) as any)
    : vec3(float(0.78), float(0.68), float(0.50));

  const warmTint = vec3(color(0xd4b87a) as any);
  const parchColor = mix(rawColor, warmTint, float(0.12));

  const grainOffset = noiseTex
    ? mul(sub(texture(noiseTex, div(positionWorld.xz, float(8.0))).r, float(0.5)), float(0.08))
    : float(0.0);
  const surfaceColor = add(parchColor, vec3(grainOffset));

  mat.colorNode = mix(surfaceColor, vignetteEdge, vignette);
  return mat;
}

function buildProceduralMaterial(
  cx: number,
  cz: number,
  ww: number,
  wh: number,
): THREE.MeshBasicNodeMaterial {
  const mat = new THREE.MeshBasicNodeMaterial();
  mat.depthWrite = false;

  const { vignette, vignetteEdge } = buildVignette(cx, cz, ww, wh);

  // Three noise layers with distinct Y slices to avoid correlated sampling
  const fiberCoord = vec3(div(positionWorld.x, float(12.5)), float(1.0), div(positionWorld.z, float(12.5)));
  const stainCoord = vec3(div(positionWorld.x, float(40.0)), float(3.5), div(positionWorld.z, float(40.0)));
  const grainCoord = vec3(div(positionWorld.x, float(2.0)), float(7.2), div(positionWorld.z, float(2.0)));

  const fiberRaw = mx_fractal_noise_float(fiberCoord, 5, 2.1, 0.55, 1.0);
  const stainRaw = mx_fractal_noise_float(stainCoord, 3, 2.5, 0.65, 1.0);
  const grainRaw = mx_fractal_noise_float(grainCoord, 2, 2.0, 0.40, 1.0);

  // Remap [-1, 1] → [0, 1]
  const fiberN = mul(add(fiberRaw, float(1.0)), float(0.5));
  const stainN = mul(add(stainRaw, float(1.0)), float(0.5));
  const grainN = mul(add(grainRaw, float(1.0)), float(0.5));

  const combined = add(
    add(mul(fiberN, float(0.45)), mul(stainN, float(0.40))),
    mul(grainN, float(0.15)),
  );

  const lightPaper = vec3(float(0.95), float(0.87), float(0.66));
  const midPaper   = vec3(float(0.80), float(0.67), float(0.42));
  const darkPaper  = vec3(float(0.52), float(0.37), float(0.18));

  const t01 = smoothstep(float(0.0), float(0.5), combined);
  const t12 = smoothstep(float(0.5), float(1.0), combined);
  const rampColor = mix(mix(lightPaper, midPaper, t01), darkPaper, t12);

  mat.colorNode = mix(rampColor, vignetteEdge, vignette);
  return mat;
}

export default function ParchmentBackground({
  worldBounds,
  parchmentTexture,
  noiseTexture,
  variant = 'textured',
}: ParchmentBackgroundProps) {
  const cx = worldBounds?.centerX ?? 0;
  const cz = worldBounds?.centerZ ?? 0;
  const ww = worldBounds?.worldWidth ?? 120;
  const wh = worldBounds?.worldHeight ?? 120;

  const material = useMemo(
    () =>
      variant === 'procedural'
        ? buildProceduralMaterial(cx, cz, ww, wh)
        : buildTexturedMaterial(parchmentTexture ?? null, noiseTexture ?? null, cx, cz, ww, wh),
    [variant, parchmentTexture, noiseTexture, cx, cz, ww, wh],
  );

  useEffect(() => () => { material.dispose(); }, [material]);

  // 8× the larger map dimension so the vignette fully clears the viewport
  const planeSize = Math.max(ww, wh) * 8;

  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[cx, -0.5, cz]}
      renderOrder={-1}
      frustumCulled={false}
    >
      <planeGeometry args={[planeSize, planeSize]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
}
