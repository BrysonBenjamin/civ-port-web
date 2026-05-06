import * as THREE from 'three';
import { axialToWorld } from '@civ/math';
import type { EngineTileSnapshot } from '@civ/protocol';
import { HexConstants } from '../constants';

export const TILE_TOP_Y = 0.25;
const HILL_ELEVATION_MIN = 0.45;
const MOUNTAIN_ELEVATION_MIN = 0.75;

type TilePlacementSnapshot = Pick<EngineTileSnapshot, 'coord' | 'feature' | 'elevation'>;

export function getTileSurfaceLift(tile: Pick<EngineTileSnapshot, 'feature' | 'elevation'>): number {
  const elevation = tile.elevation ?? 0;
  if (tile.feature === 'mountains' || tile.feature === 'volcano' || elevation >= MOUNTAIN_ELEVATION_MIN) {
    return elevation * 1.18;
  }
  if (tile.feature === 'hills' || elevation >= HILL_ELEVATION_MIN) {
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
