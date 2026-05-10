import * as THREE from 'three/webgpu';
import {
  normalWorld,
  positionWorld,
  div,
  float,
  select,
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

export interface TerrainTextureSet {
  plains: THREE.Texture;
  grassland: THREE.Texture;
  tundra: THREE.Texture;
  desert: THREE.Texture;
  coast: THREE.Texture;
  ocean: THREE.Texture;
  lake: THREE.Texture;
  snow: THREE.Texture;
  rock: THREE.Texture;
}

export interface SplatMaterialOptions {
  terrainTextures: TerrainTextureSet;
  terrainTypeNode: any;
  elevationNode: any;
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
  terrainTextures,
  terrainTypeNode,
  elevationNode,
  edge0 = 0.50,
  edge1 = 0.75,
  uvScale = 2.0,
}: SplatMaterialOptions): { material: THREE.MeshStandardNodeMaterial; uniforms: SplatUniforms } {
  const edge0Node = uniform(edge0);
  const edge1Node = uniform(edge1);

  // World-space XZ planar projection — tiles consistently across the entire
  // map regardless of per-instance UV seams on the cylinder geometry.
  const worldUV = div(positionWorld.xz, float(uvScale));
  const waterUV = div(positionWorld.xz, float(uvScale * 1.4));

  const plainsSample = texture(terrainTextures.plains, worldUV);
  const grasslandSample = texture(terrainTextures.grassland, worldUV);
  const tundraSample = texture(terrainTextures.tundra, worldUV);
  const desertSample = texture(terrainTextures.desert, worldUV);
  const snowSample = texture(terrainTextures.snow, worldUV);
  const coastSample = texture(terrainTextures.coast, waterUV);
  const oceanSample = texture(terrainTextures.ocean, waterUV);
  const lakeSample = texture(terrainTextures.lake, waterUV);
  const rockSample  = texture(terrainTextures.rock,  worldUV);

  // normalWorld.y  ≡  dot(normalWorld, vec3(0, 1, 0))
  //   1.0 → face-up (hex top cap)    → grass
  //   0.0 → vertical (hex side face) → rock
  const slopeMask = smoothstep(edge0Node, edge1Node, normalWorld.y);
  const isOcean = terrainTypeNode.equal(float(5.0));
  const isCoast = terrainTypeNode.equal(float(7.0));
  const isLake = terrainTypeNode.equal(float(8.0));
  const landSurface = select(
    terrainTypeNode.equal(float(1.0)),
    plainsSample,
    select(
      terrainTypeNode.equal(float(2.0)),
      grasslandSample,
      select(
        terrainTypeNode.equal(float(3.0)),
        tundraSample,
        select(
          terrainTypeNode.equal(float(4.0)),
          desertSample,
          snowSample,
        ),
      ),
    ),
  );
  const coastMask = smoothstep(float(0.025), float(0.09), elevationNode);
  const waterSurface = select(
    isLake,
    lakeSample,
    select(
    isCoast,
    coastSample,
    mix(oceanSample, coastSample, coastMask),
    ),
  );
  const splatColor = select(
    isLake,
    waterSurface,
    select(
    isCoast,
    waterSurface,
    select(
      isOcean,
      waterSurface,
      mix(rockSample, landSurface, slopeMask),
    ),
    ),
  );
  const roughnessNode = select(
    isLake,
    float(0.38),
    select(
    isCoast,
    float(0.32),
    select(
      isOcean,
      mix(float(0.18), float(0.32), coastMask),
      float(0.88),
    ),
    ),
  );
  const metalnessNode = select(
    isLake,
    float(0.14),
    select(
    isCoast,
    float(0.18),
    select(
      isOcean,
      mix(float(0.36), float(0.18), coastMask),
      float(0.02),
    ),
    ),
  );

  const mat = new THREE.MeshStandardNodeMaterial();
  mat.colorNode     = splatColor as any;
  mat.roughnessNode = roughnessNode as any;
  mat.metalnessNode = metalnessNode as any;

  return { material: mat, uniforms: { edge0: edge0Node, edge1: edge1Node } };
}
