import * as THREE from 'three';
import { HEX_GEOMETRY_RADIAL_SEGMENTS, HEX_GEOMETRY_THETA_START } from '@civ/math';

import { HexConstants } from '../constants';

export interface HexPrismGeometryOptions {
  readonly radius: number;
  readonly height: number;
  readonly capRings: number;
  readonly capSlices: number;
}

export type HexPrismGeometryProfile = 'default' | 'production' | 'gameDemo' | 'lowPoly';

// Builds a flat-top hex prism with a subdivided top cap so vertex displacement
// can resolve sub-tile silhouettes (e.g. multi-peak hills). Interior cap rings
// are scaled copies of the exact hex outline, so every ring stays hex-shaped
// and the outermost ring matches neighbouring tiles to the existing layout.
export function buildHexPrismGeometry(options: HexPrismGeometryOptions): THREE.BufferGeometry {
  const { radius, height, capRings, capSlices } = options;
  if (capRings < 1) {
    throw new Error('capRings must be >= 1');
  }
  if (capSlices < HEX_GEOMETRY_RADIAL_SEGMENTS || capSlices % HEX_GEOMETRY_RADIAL_SEGMENTS !== 0) {
    throw new Error('capSlices must be a multiple of 6 and >= 6');
  }

  const halfHeight = height / 2;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  const cornerPositions: Array<readonly [number, number]> = [];
  for (let i = 0; i < HEX_GEOMETRY_RADIAL_SEGMENTS; i += 1) {
    const theta = (i / HEX_GEOMETRY_RADIAL_SEGMENTS) * Math.PI * 2 + HEX_GEOMETRY_THETA_START;
    cornerPositions.push([Math.sin(theta) * radius, Math.cos(theta) * radius] as const);
  }

  const subPerSide = capSlices / HEX_GEOMETRY_RADIAL_SEGMENTS;
  const outerRing: Array<readonly [number, number]> = [];
  for (let side = 0; side < HEX_GEOMETRY_RADIAL_SEGMENTS; side += 1) {
    const [x0, z0] = cornerPositions[side]!;
    const [x1, z1] = cornerPositions[(side + 1) % HEX_GEOMETRY_RADIAL_SEGMENTS]!;
    for (let s = 0; s < subPerSide; s += 1) {
      const t = s / subPerSide;
      outerRing.push([x0 + (x1 - x0) * t, z0 + (z1 - z0) * t] as const);
    }
  }

  const TOP_CAP_OFFSET = positions.length / 3;
  positions.push(0, halfHeight, 0);
  normals.push(0, 1, 0);
  for (let k = 1; k <= capRings; k += 1) {
    const scale = k / capRings;
    for (let j = 0; j < capSlices; j += 1) {
      const [x, z] = outerRing[j]!;
      positions.push(x * scale, halfHeight, z * scale);
      normals.push(0, 1, 0);
    }
  }

  for (let j = 0; j < capSlices; j += 1) {
    const center = TOP_CAP_OFFSET;
    const a = TOP_CAP_OFFSET + 1 + j;
    const b = TOP_CAP_OFFSET + 1 + ((j + 1) % capSlices);
    indices.push(center, a, b);
  }
  for (let k = 1; k < capRings; k += 1) {
    const innerBase = TOP_CAP_OFFSET + 1 + (k - 1) * capSlices;
    const outerBase = TOP_CAP_OFFSET + 1 + k * capSlices;
    for (let j = 0; j < capSlices; j += 1) {
      const jn = (j + 1) % capSlices;
      const innerA = innerBase + j;
      const innerB = innerBase + jn;
      const outerA = outerBase + j;
      const outerB = outerBase + jn;
      indices.push(innerA, outerA, outerB);
      indices.push(innerA, outerB, innerB);
    }
  }

  for (let side = 0; side < HEX_GEOMETRY_RADIAL_SEGMENTS; side += 1) {
    const [x0, z0] = cornerPositions[side]!;
    const [x1, z1] = cornerPositions[(side + 1) % HEX_GEOMETRY_RADIAL_SEGMENTS]!;
    const edgeX = x1 - x0;
    const edgeZ = z1 - z0;
    let nx = edgeZ;
    let nz = -edgeX;
    const midX = (x0 + x1) / 2;
    const midZ = (z0 + z1) / 2;
    if (nx * midX + nz * midZ < 0) {
      nx = -nx;
      nz = -nz;
    }
    const nLen = Math.hypot(nx, nz) || 1;
    nx /= nLen;
    nz /= nLen;

    // Subdivide each wall face to match the outermost cap ring density
    // (subPerSide quads per side), closing the sliver gaps that appear when
    // the cap's intermediate edge vertices overhang a single-quad side wall.
    for (let s = 0; s < subPerSide; s += 1) {
      const t0 = s / subPerSide;
      const t1 = (s + 1) / subPerSide;
      const xa = x0 + edgeX * t0;
      const za = z0 + edgeZ * t0;
      const xb = x0 + edgeX * t1;
      const zb = z0 + edgeZ * t1;
      const base = positions.length / 3;
      // TL, TR, BR, BL
      positions.push(xa, halfHeight, za);
      normals.push(nx, 0, nz);
      positions.push(xb, halfHeight, zb);
      normals.push(nx, 0, nz);
      positions.push(xb, -halfHeight, zb);
      normals.push(nx, 0, nz);
      positions.push(xa, -halfHeight, za);
      normals.push(nx, 0, nz);
      indices.push(base, base + 3, base + 2);
      indices.push(base, base + 2, base + 1);
    }
  }

  const BOTTOM_CAP_OFFSET = positions.length / 3;
  positions.push(0, -halfHeight, 0);
  normals.push(0, -1, 0);
  for (let i = 0; i < HEX_GEOMETRY_RADIAL_SEGMENTS; i += 1) {
    const [x, z] = cornerPositions[i]!;
    positions.push(x, -halfHeight, z);
    normals.push(0, -1, 0);
  }
  for (let i = 0; i < HEX_GEOMETRY_RADIAL_SEGMENTS; i += 1) {
    const center = BOTTOM_CAP_OFFSET;
    const a = BOTTOM_CAP_OFFSET + 1 + i;
    const b = BOTTOM_CAP_OFFSET + 1 + ((i + 1) % HEX_GEOMETRY_RADIAL_SEGMENTS);
    indices.push(center, b, a);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

// Default cap density used by TileGrid; tuned to resolve a 5-peak hill cluster
// even when peak centres fall between vertex rings (~289 cap verts).
export const HEX_PRISM_CAP_RINGS = 8;
export const HEX_PRISM_CAP_SLICES = 36;
export const PRODUCTION_HEX_PRISM_CAP_RINGS = 2;
export const PRODUCTION_HEX_PRISM_CAP_SLICES = 12;
export const GAME_DEMO_HEX_PRISM_CAP_RINGS = 3;
export const GAME_DEMO_HEX_PRISM_CAP_SLICES = 18;
export const LOW_POLY_HEX_PRISM_CAP_RINGS = 1;
export const LOW_POLY_HEX_PRISM_CAP_SLICES = 6;

const cachedTileGeometry = new Map<HexPrismGeometryProfile, THREE.BufferGeometry>();

export function getTileHexPrismGeometry(
  profile: HexPrismGeometryProfile = 'default',
): THREE.BufferGeometry {
  const cached = cachedTileGeometry.get(profile);
  if (cached) {
    return cached;
  }

  const capRings = profile === 'production'
    ? PRODUCTION_HEX_PRISM_CAP_RINGS
    : profile === 'gameDemo'
      ? GAME_DEMO_HEX_PRISM_CAP_RINGS
      : profile === 'lowPoly'
        ? LOW_POLY_HEX_PRISM_CAP_RINGS
        : HEX_PRISM_CAP_RINGS;
  const capSlices = profile === 'production'
    ? PRODUCTION_HEX_PRISM_CAP_SLICES
    : profile === 'gameDemo'
      ? GAME_DEMO_HEX_PRISM_CAP_SLICES
      : profile === 'lowPoly'
        ? LOW_POLY_HEX_PRISM_CAP_SLICES
        : HEX_PRISM_CAP_SLICES;

  const geometry = buildHexPrismGeometry({
    radius: HexConstants.SIZE,
    height: 0.5,
    capRings,
    capSlices,
  });
  cachedTileGeometry.set(profile, geometry);
  return geometry;
}
