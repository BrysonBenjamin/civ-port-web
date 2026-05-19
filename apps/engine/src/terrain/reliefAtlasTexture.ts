import {
  ClampToEdgeWrapping,
  DataTexture,
  LinearFilter,
  RGBAFormat,
} from 'three';

const RELIEF_ATLAS_SIZE = 64;

let cachedReliefAtlasTexture: DataTexture | null = null;

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = clamp01((value - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function ridge(value: number, width: number): number {
  return Math.max(0, 1 - Math.abs(value) / width);
}

function writeByte(data: Uint8Array, index: number, value: number): void {
  data[index] = Math.round(clamp01(value) * 255);
}

export function getReliefAtlasTexture(): DataTexture {
  if (cachedReliefAtlasTexture) {
    return cachedReliefAtlasTexture;
  }

  const data = new Uint8Array(RELIEF_ATLAS_SIZE * RELIEF_ATLAS_SIZE * 4);

  for (let y = 0; y < RELIEF_ATLAS_SIZE; y += 1) {
    for (let x = 0; x < RELIEF_ATLAS_SIZE; x += 1) {
      const u = x / (RELIEF_ATLAS_SIZE - 1);
      const v = y / (RELIEF_ATLAS_SIZE - 1);
      const px = u * 2 - 1;
      const pz = v * 2 - 1;
      const radial = Math.hypot(px, pz);
      const center = clamp01(1 - radial);
      const diagonalRidge = ridge(px * 0.82 + pz * 0.45, 0.34);
      const crossRidge = ridge(px * -0.32 + pz * 0.94, 0.26);
      const shoulder = smoothstep(0.02, 0.82, center);
      const peak = smoothstep(0.2, 0.96, center * 0.74 + diagonalRidge * 0.34 + crossRidge * 0.18);
      const shade = smoothstep(-0.85, 0.92, px * -0.56 + pz * 0.72);
      const index = (y * RELIEF_ATLAS_SIZE + x) * 4;

      writeByte(data, index, shoulder);
      writeByte(data, index + 1, peak);
      writeByte(data, index + 2, shade);
      writeByte(data, index + 3, radial < 1.05 ? 1 : 0);
    }
  }

  const texture = new DataTexture(data, RELIEF_ATLAS_SIZE, RELIEF_ATLAS_SIZE, RGBAFormat);
  texture.wrapS = ClampToEdgeWrapping;
  texture.wrapT = ClampToEdgeWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  cachedReliefAtlasTexture = texture;
  return texture;
}
