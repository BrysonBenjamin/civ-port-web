import {
  hexDistance,
  hexNeighbours,
  parseHexKey,
  type HexWrapOptions,
} from "../utils/hexMath";
import { hexKey } from "../types";
import {
  isMountainRelief,
  isWaterTerrain,
  type HexCoordinate,
  type HexEdgeMap,
  type ResourceType,
  type Tile,
  type HexId,
} from "@civ/types";

export function getWrapOptions(width: number, isWrapped: boolean): HexWrapOptions | undefined {
  return isWrapped ? { wrap: true, mapWidth: width } : undefined;
}

function getRowQOffset(row: number): number {
  return Math.floor(row / 2);
}

export function getColumnIndex(coord: HexCoordinate): number {
  return coord.q + getRowQOffset(coord.r);
}

export function buildMapCoordinate(column: number, row: number): HexCoordinate {
  return { q: column - getRowQOffset(row), r: row };
}

function getRowQBounds(row: number, width: number): { minQ: number; maxQ: number } {
  const offset = getRowQOffset(row);
  return {
    minQ: -offset,
    maxQ: (width - 1) - offset,
  };
}

export function isInBounds(
  coord: HexCoordinate,
  width: number,
  height: number,
  _isWrapped: boolean,
): boolean {
  if (coord.r < 0 || coord.r >= height) return false;
  const { minQ, maxQ } = getRowQBounds(coord.r, width);
  return coord.q >= minQ && coord.q <= maxQ;
}

export function getInBoundsNeighbours(
  coord: HexCoordinate,
  width: number,
  height: number,
  isWrapped = false,
): HexCoordinate[] {
  return hexNeighbours(coord, getWrapOptions(width, isWrapped))
    .map(parseHexKey)
    .filter((neighbor) => isInBounds(neighbor, width, height, isWrapped));
}

export function clampCount(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function countEdgeType(
  edges: Partial<HexEdgeMap> | null | undefined,
  edgeType: "river" | "cliff",
): number {
  const resolved = edges ?? {};
  let count = 0;
  if (resolved.NE === edgeType) count += 1;
  if (resolved.E === edgeType) count += 1;
  if (resolved.SE === edgeType) count += 1;
  return count;
}

export function isSpawnableTile(tile: Tile): boolean {
  return (
    !isWaterTerrain(tile.baseTerrain)
    && !isMountainRelief(tile)
  );
}

export function getNeighborTiles(
  map: Record<HexId, Tile>,
  coord: HexCoordinate,
  width: number,
  height: number,
  isWrapped = false,
): Tile[] {
  return getInBoundsNeighbours(coord, width, height, isWrapped)
    .map((neighbor) => map[hexKey(neighbor)])
    .filter((neighbor): neighbor is Tile => Boolean(neighbor));
}

export function hasPlacedResourceWithinRadius(
  placed: readonly { coord: HexCoordinate; resource: ResourceType }[],
  coord: HexCoordinate,
  radius: number,
  width: number,
  isWrapped: boolean,
  resource: ResourceType | null = null,
): boolean {
  const wrapOptions = getWrapOptions(width, isWrapped);
  return placed.some((entry) => (
    hexDistance(entry.coord, coord, wrapOptions) <= radius
    && (resource === null || entry.resource === resource)
  ));
}
