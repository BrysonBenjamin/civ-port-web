import * as THREE from 'three';
import { axialToWorld } from '@civ/math';
import type { EngineTileSnapshot } from '@civ/protocol';
import { resolveTileRelief } from '@civ/types';
import { HexConstants } from '../constants';

export const TILE_TOP_Y = 0.25;
export const HILL_ELEVATION_MIN = 0.45;
export const MOUNTAIN_ELEVATION_MIN = 0.75;

type TilePlacementSnapshot = Pick<EngineTileSnapshot, 'coord' | 'relief' | 'feature' | 'elevation'>;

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

export function getTileSurfaceLift(tile: Pick<EngineTileSnapshot, 'relief' | 'feature' | 'elevation'>): number {
  const elevation = tile.elevation ?? 0;
  if (isMountainGradeTile(tile)) {
    return elevation * 1.18;
  }
  if (isHillGradeTile(tile)) {
    return elevation;
  }
  return 0;
}

export function getTileTopY(tile: Pick<EngineTileSnapshot, 'feature' | 'elevation'>): number {
  return TILE_TOP_Y + getTileSurfaceLift(tile);
}

export function getTileWorldAnchor(
  tile: TilePlacementSnapshot,
  verticalOffset = 0,
): THREE.Vector3 {
  const [x, z] = axialToWorld(tile.coord.q, tile.coord.r, HexConstants.SIZE);
  return new THREE.Vector3(x, getTileTopY(tile) + verticalOffset, z);
}
