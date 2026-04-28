import * as THREE from 'three/webgpu';
import {
  normalWorld,
  positionWorld,
  div,
  float,
  smoothstep,
  mix,
  texture,
  uniform,
} from 'three/tsl';

// Live-tweakable slope threshold uniforms.
// Mutate `.value` at runtime to update the GPU without a material rebuild.
//   edge0: normal.y below this → pure rock  (default ≈ cos 60° = 0.50)
//   edge1: normal.y above this → pure grass (default ≈ cos 41° = 0.75)
export interface SplatUniforms {
  edge0: { value: number };
  edge1: { value: number };
}

export interface SplatMaterialOptions {
  grassTexture: THREE.Texture;
  rockTexture: THREE.Texture;
  // Slope threshold range — surfaces steeper than edge0→edge1 become rock.
  edge0?: number;
  edge1?: number;
  // World-space size of one texture tile (world units).
  uvScale?: number;
}

/**
 * Creates a MeshStandardNodeMaterial that blends grassTexture / rockTexture
 * based on world-space surface slope.  The returned `uniforms` object exposes
 * the two smoothstep edge values for real-time UI tweaking (e.g. Leva):
 *
 *   uniforms.edge0.value = 0.55;  // tighten transition start
 *   uniforms.edge1.value = 0.78;  // tighten transition end
 */
export function createSplatMaterial({
  grassTexture,
  rockTexture,
  edge0 = 0.50,
  edge1 = 0.75,
  uvScale = 2.0,
}: SplatMaterialOptions): { material: THREE.MeshStandardNodeMaterial; uniforms: SplatUniforms } {
  const edge0Node = uniform(edge0);
  const edge1Node = uniform(edge1);

  // World-space XZ planar projection — tiles consistently across the entire
  // map regardless of per-instance UV seams on the cylinder geometry.
  const worldUV = div(positionWorld.xz, float(uvScale));

  const grassSample = texture(grassTexture, worldUV);
  const rockSample  = texture(rockTexture,  worldUV);

  // normalWorld.y  ≡  dot(normalWorld, vec3(0, 1, 0))
  //   1.0 → face-up (hex top cap)    → grass
  //   0.0 → vertical (hex side face) → rock
  const slopeMask = smoothstep(edge0Node, edge1Node, normalWorld.y);

  // mix(a, b, t): t=0 → a (rock on steep),  t=1 → b (grass on flat)
  const splatColor = mix(rockSample, grassSample, slopeMask);

  const mat = new THREE.MeshStandardNodeMaterial();
  mat.colorNode     = splatColor as any;
  mat.roughnessNode = float(0.88)  as any;
  mat.metalnessNode = float(0.02)  as any;

  return { material: mat, uniforms: { edge0: edge0Node, edge1: edge1Node } };
}
