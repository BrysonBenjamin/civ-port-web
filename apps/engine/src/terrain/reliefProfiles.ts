import type { EngineTileSnapshot } from '@civ/protocol';
import { resolveTileRelief, type ReliefType } from '@civ/types';
import type { TileMaterialStrategy } from '../environments/shared/renderProfiles';
import { HexConstants } from '../constants';

export const TILE_TOP_Y = 0.25;
export const HILL_ELEVATION_MIN = 0.45;
export const MOUNTAIN_ELEVATION_MIN = 0.75;

interface FastTerrainReliefProfile {
  readonly hillMode: 'dome' | 'ridge' | 'facet' | 'atlasFallback';
  readonly mountainMode: 'peak' | 'ridge' | 'facet' | 'atlasFallback';
  readonly hillMaskStart: number;
  readonly hillMaskEnd: number;
  readonly hillRidgeBlend: number;
  readonly mountainMaskStart: number;
  readonly mountainMaskEnd: number;
  readonly mountainPeakScale: number;
  readonly mountainRidgeScale: number;
  readonly hillWallScale: number;
  readonly hillCapScale: number;
  readonly mountainWallScale: number;
  readonly mountainCapScale: number;
}

export const FAST_TERRAIN_RELIEF_PROFILES: Record<TileMaterialStrategy, FastTerrainReliefProfile> = {
  defaultRich: {
    hillMode: 'dome',
    mountainMode: 'peak',
    hillMaskStart: 0.12,
    hillMaskEnd: 0.92,
    hillRidgeBlend: 0,
    mountainMaskStart: 0.04,
    mountainMaskEnd: 0.72,
    mountainPeakScale: 1,
    mountainRidgeScale: 0,
    hillWallScale: 0.055,
    hillCapScale: 0.74,
    mountainWallScale: 0.14,
    mountainCapScale: 0.76,
  },
  production: {
    hillMode: 'dome',
    mountainMode: 'peak',
    hillMaskStart: 0.12,
    hillMaskEnd: 0.92,
    hillRidgeBlend: 0,
    mountainMaskStart: 0.04,
    mountainMaskEnd: 0.72,
    mountainPeakScale: 1,
    mountainRidgeScale: 0,
    hillWallScale: 0.055,
    hillCapScale: 0.74,
    mountainWallScale: 0.14,
    mountainCapScale: 0.76,
  },
  gameDemo: {
    hillMode: 'ridge',
    mountainMode: 'ridge',
    hillMaskStart: 0.18,
    hillMaskEnd: 0.96,
    hillRidgeBlend: 0.58,
    mountainMaskStart: 0.04,
    mountainMaskEnd: 0.72,
    mountainPeakScale: 1,
    mountainRidgeScale: 0.54,
    hillWallScale: 0.09,
    hillCapScale: 0.92,
    mountainWallScale: 0.18,
    mountainCapScale: 0.9,
  },
  reliefBakedAtlas: {
    hillMode: 'atlasFallback',
    mountainMode: 'atlasFallback',
    hillMaskStart: 0.12,
    hillMaskEnd: 0.88,
    hillRidgeBlend: 0,
    mountainMaskStart: 0.2,
    mountainMaskEnd: 0.94,
    mountainPeakScale: 1,
    mountainRidgeScale: 0,
    hillWallScale: 0.07,
    hillCapScale: 0.8,
    mountainWallScale: 0.13,
    mountainCapScale: 0.82,
  },
  reliefSplatLite: {
    hillMode: 'ridge',
    mountainMode: 'ridge',
    hillMaskStart: 0.2,
    hillMaskEnd: 0.92,
    hillRidgeBlend: 0.28,
    mountainMaskStart: 0,
    mountainMaskEnd: 0,
    mountainPeakScale: 0.84,
    mountainRidgeScale: 0.28,
    hillWallScale: 0.06,
    hillCapScale: 0.62,
    mountainWallScale: 0.11,
    mountainCapScale: 0.58,
  },
  reliefMeshStamps: {
    hillMode: 'dome',
    mountainMode: 'peak',
    hillMaskStart: 0.12,
    hillMaskEnd: 0.92,
    hillRidgeBlend: 0,
    mountainMaskStart: 0.04,
    mountainMaskEnd: 0.72,
    mountainPeakScale: 1,
    mountainRidgeScale: 0,
    hillWallScale: 0.025,
    hillCapScale: 0.18,
    mountainWallScale: 0.04,
    mountainCapScale: 0.24,
  },
  reliefImpostorRamp: {
    hillMode: 'dome',
    mountainMode: 'peak',
    hillMaskStart: 0.12,
    hillMaskEnd: 0.92,
    hillRidgeBlend: 0,
    mountainMaskStart: 0.04,
    mountainMaskEnd: 0.72,
    mountainPeakScale: 1,
    mountainRidgeScale: 0,
    hillWallScale: 0.04,
    hillCapScale: 0.34,
    mountainWallScale: 0.05,
    mountainCapScale: 0.28,
  },
  lowPolyFacets: {
    hillMode: 'facet',
    mountainMode: 'facet',
    hillMaskStart: 0.24,
    hillMaskEnd: 0.88,
    hillRidgeBlend: 0,
    mountainMaskStart: 0.12,
    mountainMaskEnd: 0.92,
    mountainPeakScale: 1,
    mountainRidgeScale: 0,
    hillWallScale: 0.08,
    hillCapScale: 0.62,
    mountainWallScale: 0.18,
    mountainCapScale: 1.08,
  },
  lowPolyTokens: {
    hillMode: 'dome',
    mountainMode: 'peak',
    hillMaskStart: 0.12,
    hillMaskEnd: 0.92,
    hillRidgeBlend: 0,
    mountainMaskStart: 0.04,
    mountainMaskEnd: 0.72,
    mountainPeakScale: 1,
    mountainRidgeScale: 0,
    hillWallScale: 0,
    hillCapScale: 0,
    mountainWallScale: 0,
    mountainCapScale: 0,
  },
};

export function isMountainGradeTile(
  tile: Pick<EngineTileSnapshot, 'relief' | 'feature' | 'elevation'>,
): boolean {
  const elevation = tile.elevation ?? 0;
  const relief = resolveTileRelief(tile);

  return relief === 'mountains'
    || tile.feature === 'volcano'
    || elevation >= MOUNTAIN_ELEVATION_MIN;
}

export function isHillGradeTile(
  tile: Pick<EngineTileSnapshot, 'relief' | 'feature' | 'elevation'>,
): boolean {
  if (isMountainGradeTile(tile)) {
    return false;
  }

  const elevation = tile.elevation ?? 0;
  return resolveTileRelief(tile) === 'hills' || elevation >= HILL_ELEVATION_MIN;
}

export function resolveTileGrade(
  tile: Pick<EngineTileSnapshot, 'relief' | 'feature' | 'elevation'>,
): ReliefType {
  if (isMountainGradeTile(tile)) {
    return 'mountains';
  }

  if (isHillGradeTile(tile)) {
    return 'hills';
  }

  return 'flat';
}

export function sampleFastTerrainSurfaceLift(
  materialStrategy: TileMaterialStrategy,
  tile: Pick<EngineTileSnapshot, 'relief' | 'feature' | 'elevation'>,
  localX: number,
  localZ: number,
  radius = HexConstants.SIZE,
): {
  readonly surfaceLift: number;
  readonly hillMask: number;
  readonly mountainMask: number;
} {
  const profile = FAST_TERRAIN_RELIEF_PROFILES[materialStrategy];
  const radialRatio = ((localX * localX) + (localZ * localZ)) / (radius * radius);
  const centerFalloff = Math.max(0, 1 - radialRatio);
  const hillDomeMask = smoothstep(0.12, 0.92, centerFalloff);
  const mountainPeakMask = centerFalloff * centerFalloff;
  const localXUnit = localX / radius;
  const localZUnit = localZ / radius;
  const ridgeAxisA = localXUnit + (localZUnit * 0.58);
  const ridgeAxisB = localXUnit - (localZUnit * 0.74);
  const ridgeMaskA = Math.max(0, 1 - (ridgeAxisA * ridgeAxisA));
  const ridgeMaskB = Math.max(0, 1 - (ridgeAxisB * ridgeAxisB));
  const reliefRidgeMask = Math.max(ridgeMaskA * 0.82, ridgeMaskB * 0.7);

  const resolvedHillMask = profile.hillMode === 'ridge'
    ? smoothstep(
      profile.hillMaskStart,
      profile.hillMaskEnd,
      mix(hillDomeMask, reliefRidgeMask, profile.hillRidgeBlend),
    )
    : smoothstep(profile.hillMaskStart, profile.hillMaskEnd, centerFalloff);

  const resolvedMountainMask = profile.mountainMode === 'ridge'
    ? Math.max(
      mountainPeakMask * smoothstep(profile.mountainMaskStart, profile.mountainMaskEnd, centerFalloff),
      reliefRidgeMask * centerFalloff * profile.mountainRidgeScale,
    )
    : profile.mountainMode === 'atlasFallback' || profile.mountainMode === 'facet'
      ? smoothstep(profile.mountainMaskStart, profile.mountainMaskEnd, centerFalloff)
      : mountainPeakMask * profile.mountainPeakScale;

  const elevation = tile.elevation ?? 0;
  const mountainGrade = isMountainGradeTile(tile);
  const hillGrade = isHillGradeTile(tile);
  const mountainScalar = mountainGrade ? elevation * 1.18 : 0;
  const hillScalar = hillGrade ? elevation : 0;
  const hillLift = hillScalar * (profile.hillWallScale + (resolvedHillMask * profile.hillCapScale));
  const mountainLift = mountainScalar * (profile.mountainWallScale + (resolvedMountainMask * profile.mountainCapScale));

  return {
    surfaceLift: hillLift + mountainLift,
    hillMask: resolvedHillMask,
    mountainMask: resolvedMountainMask,
  };
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = clamp01((value - edge0) / Math.max(0.00001, edge1 - edge0));
  return t * t * (3 - (2 * t));
}

function mix(left: number, right: number, t: number): number {
  return left + ((right - left) * t);
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}
