import * as THREE from 'three';
import { axialToWorld } from '@civ/math';
import type { EngineTileSnapshot } from '@civ/protocol';
import { HexConstants } from '../constants';
import {
  TILE_TOP_Y,
  isHillGradeTile,
  isMountainGradeTile,
} from './reliefProfiles';

export {
  HILL_ELEVATION_MIN,
  MOUNTAIN_ELEVATION_MIN,
  isHillGradeTile,
  isMountainGradeTile,
} from './reliefProfiles';

type TilePlacementSnapshot = Pick<EngineTileSnapshot, 'coord' | 'relief' | 'feature' | 'elevation'>;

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
