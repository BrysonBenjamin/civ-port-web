import { axialToWorld } from '@civ/math';
import type { EngineTileSnapshot } from '@civ/protocol';
import { HexConstants } from '../constants';
import { TILE_TOP_Y } from './reliefProfiles';
import type { TerrainSurfaceSample, TerrainSurfaceSampler } from './terrainSurfaceSampler';

export type TerrainAttachmentPlacementBias = 'high-pocket' | 'center' | 'flat' | 'any';
export type TerrainAttachmentSupportMode = 'center' | 'footprint-min' | 'footprint-average';

export interface TerrainAttachmentPlacementProfile {
  readonly instanceCount: number;
  readonly footprintRadius: number;
  readonly minScale: number;
  readonly maxScale: number;
  readonly baseLift: number;
  readonly placementBias: TerrainAttachmentPlacementBias;
  readonly supportMode?: TerrainAttachmentSupportMode;
  readonly supportRadius?: number;
  readonly candidateCount?: number;
  readonly searchRadius?: number;
}

export interface TerrainAttachmentPoint {
  readonly worldX: number;
  readonly worldY: number;
  readonly worldZ: number;
  readonly rotationY: number;
  readonly scale: number;
  readonly sample: TerrainSurfaceSample;
}

interface RankedCandidate {
  readonly worldX: number;
  readonly worldZ: number;
  readonly distance: number;
  readonly score: number;
  readonly sample: TerrainSurfaceSample;
}

const DEFAULT_SEARCH_RADIUS = HexConstants.SIZE * 0.72;
const DEFAULT_CANDIDATE_MULTIPLIER = 18;
const SUPPORT_SAMPLE_DIRECTIONS = [
  [1, 0],
  [0.5, 0.8660254037844386],
  [-0.5, 0.8660254037844386],
  [-1, 0],
  [-0.5, -0.8660254037844386],
  [0.5, -0.8660254037844386],
] as const;

export function resolveTerrainAttachmentPoints(
  tile: Pick<EngineTileSnapshot, 'hex_id' | 'coord'>,
  terrainSurfaceSampler: TerrainSurfaceSampler | undefined,
  placement: TerrainAttachmentPlacementProfile,
  seedSalt = 0,
): readonly TerrainAttachmentPoint[] {
  const [centerX, centerZ] = axialToWorld(tile.coord.q, tile.coord.r, HexConstants.SIZE);
  const fallbackSample = terrainSurfaceSampler?.sample(centerX, centerZ) ?? {
    y: TILE_TOP_Y,
    surfaceLift: 0,
    relief: 'flat',
    tileHexId: tile.hex_id,
  };

  if (!terrainSurfaceSampler) {
    return buildFallbackPoints(centerX, centerZ, fallbackSample, placement, seedSalt);
  }

  const searchRadius = placement.searchRadius ?? DEFAULT_SEARCH_RADIUS;
  const candidateCount = Math.max(
    placement.instanceCount * DEFAULT_CANDIDATE_MULTIPLIER,
    placement.candidateCount ?? placement.instanceCount * 12,
  );
  const rankedCandidates: RankedCandidate[] = [
    {
      worldX: centerX,
      worldZ: centerZ,
      distance: 0,
      score: scoreTerrainCandidate(
        placement.placementBias,
        fallbackSample.surfaceLift,
        0,
        0,
      ) + 0.01,
      sample: fallbackSample,
    },
  ];

  for (let index = 0; index < candidateCount; index += 1) {
    const angle = seededFloat(seedSalt + (index * 29) + 11) * Math.PI * 2;
    const radius = Math.sqrt(seededFloat(seedSalt + (index * 37) + 17)) * searchRadius;
    const worldX = centerX + (Math.cos(angle) * radius);
    const worldZ = centerZ + (Math.sin(angle) * radius);
    const sample = terrainSurfaceSampler.sample(worldX, worldZ);

    if (!sample || sample.tileHexId !== tile.hex_id) {
      continue;
    }

    const slope = estimateTerrainSlope(terrainSurfaceSampler, sample, worldX, worldZ);
    rankedCandidates.push({
      worldX,
      worldZ,
      distance: radius,
      score: scoreTerrainCandidate(
        placement.placementBias,
        sample.surfaceLift,
        slope,
        radius / searchRadius,
      ) + (seededFloat(seedSalt + (index * 41) + 23) * 0.04),
      sample,
    });
  }

  const selected: TerrainAttachmentPoint[] = [];
  const minDistance = Math.max(placement.footprintRadius * 1.68, 0.08);

  for (const candidate of rankedCandidates.sort((left, right) => right.score - left.score)) {
    if (selected.length >= placement.instanceCount) {
      break;
    }

    if (selected.some((existing) => {
      const dx = existing.worldX - candidate.worldX;
      const dz = existing.worldZ - candidate.worldZ;
      return Math.hypot(dx, dz) < minDistance;
    })) {
      continue;
    }

    const scale = lerp(
      placement.minScale,
      placement.maxScale,
      seededFloat(seedSalt + selected.length * 53 + 31),
    );
    const worldY = resolveAttachmentSupportY(
      terrainSurfaceSampler,
      candidate.sample,
      candidate.worldX,
      candidate.worldZ,
      placement,
      scale,
    );
    selected.push({
      worldX: candidate.worldX,
      worldY,
      worldZ: candidate.worldZ,
      rotationY: seededFloat(seedSalt + selected.length * 61 + 37) * Math.PI * 2,
      scale,
      sample: candidate.sample,
    });
  }

  if (selected.length === 0) {
    return buildFallbackPoints(centerX, centerZ, fallbackSample, placement, seedSalt);
  }

  return selected;
}

export function sampleTileSurfaceCenter(
  tile: Pick<EngineTileSnapshot, 'hex_id' | 'coord'>,
  terrainSurfaceSampler: TerrainSurfaceSampler | undefined,
): TerrainSurfaceSample {
  const [centerX, centerZ] = axialToWorld(tile.coord.q, tile.coord.r, HexConstants.SIZE);
  return terrainSurfaceSampler?.sample(centerX, centerZ) ?? {
    y: TILE_TOP_Y,
    surfaceLift: 0,
    relief: 'flat',
    tileHexId: tile.hex_id,
  };
}

function buildFallbackPoints(
  centerX: number,
  centerZ: number,
  sample: TerrainSurfaceSample,
  placement: TerrainAttachmentPlacementProfile,
  seedSalt: number,
): readonly TerrainAttachmentPoint[] {
  return Array.from({ length: placement.instanceCount }, (_, index) => ({
    worldX: centerX,
    worldY: sample.y + placement.baseLift,
    worldZ: centerZ,
    rotationY: seededFloat(seedSalt + index * 43 + 19) * Math.PI * 2,
    scale: lerp(
      placement.minScale,
      placement.maxScale,
      seededFloat(seedSalt + index * 59 + 23),
    ),
    sample,
  }));
}

function estimateTerrainSlope(
  sampler: TerrainSurfaceSampler,
  sample: TerrainSurfaceSample,
  worldX: number,
  worldZ: number,
): number {
  const delta = 0.08;
  const left = sampler.sample(worldX - delta, worldZ);
  const right = sampler.sample(worldX + delta, worldZ);
  const up = sampler.sample(worldX, worldZ - delta);
  const down = sampler.sample(worldX, worldZ + delta);
  const sampleY = sample.y;
  const dx = resolveSlopeNeighbor(sample, left, sampleY) - resolveSlopeNeighbor(sample, right, sampleY);
  const dz = resolveSlopeNeighbor(sample, up, sampleY) - resolveSlopeNeighbor(sample, down, sampleY);
  return Math.hypot(dx, dz);
}

function resolveSlopeNeighbor(
  sample: TerrainSurfaceSample,
  neighbor: TerrainSurfaceSample | null,
  fallbackY: number,
): number {
  if (!neighbor || neighbor.tileHexId !== sample.tileHexId) {
    return fallbackY;
  }

  return neighbor.y;
}

function resolveAttachmentSupportY(
  sampler: TerrainSurfaceSampler,
  sample: TerrainSurfaceSample,
  worldX: number,
  worldZ: number,
  placement: TerrainAttachmentPlacementProfile,
  scale: number,
): number {
  const supportMode = placement.supportMode ?? 'center';
  if (supportMode === 'center') {
    return sample.y + placement.baseLift;
  }

  const supportRadius = (placement.supportRadius ?? placement.footprintRadius) * Math.max(0.72, scale);
  const supportSamples = [sample.y];

  for (const [dx, dz] of SUPPORT_SAMPLE_DIRECTIONS) {
    const supportSample = sampler.sample(
      worldX + (dx * supportRadius),
      worldZ + (dz * supportRadius),
    );
    if (!supportSample || supportSample.tileHexId !== sample.tileHexId) {
      continue;
    }
    supportSamples.push(supportSample.y);
  }

  const contactY = supportMode === 'footprint-average'
    ? supportSamples.reduce((sum, value) => sum + value, 0) / supportSamples.length
    : Math.min(...supportSamples);

  return contactY + placement.baseLift;
}

function scoreTerrainCandidate(
  bias: TerrainAttachmentPlacementBias,
  surfaceLift: number,
  slope: number,
  normalizedDistance: number,
): number {
  switch (bias) {
    case 'high-pocket':
      return (surfaceLift * 3.2) - (slope * 1.15) - (normalizedDistance * 0.26);
    case 'center':
      return ((1 - normalizedDistance) * 2.1) - (slope * 0.85) + (surfaceLift * 0.24);
    case 'flat':
      return -(slope * 2.2) - (surfaceLift * 0.48) - (normalizedDistance * 0.28);
    case 'any':
      return (surfaceLift * 0.18) - (slope * 0.45) - (normalizedDistance * 0.08);
  }
}

function seededFloat(seed: number): number {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function lerp(left: number, right: number, t: number): number {
  return left + ((right - left) * t);
}
