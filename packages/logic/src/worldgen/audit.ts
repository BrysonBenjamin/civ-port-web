import type { HexCoordinate, HexId, Tile } from "@civ/types";
import { hexNeighbours, parseHexKey, type HexWrapOptions } from "../utils/hexMath";
import { selectSpawnAssignments } from "./spawn";
import type { GeneratedWorldSnapshot } from "./types";

export interface WorldgenAuditMetrics {
  readonly landRatio: number;
  readonly largestLandmassShare: number;
  readonly landClusterCount: number;
  readonly coastlineRatio: number;
  readonly riverSourceCount: number;
  readonly averageRiverLength: number;
  readonly lakeTileCount: number;
  readonly spawnRecommendationCount: number;
  readonly spawnAssignmentSupported: boolean;
}

function getWrapOptions(width: number, isWrapped: boolean): HexWrapOptions | undefined {
  return isWrapped ? { wrap: true, mapWidth: width } : undefined;
}

function isLandTile(tile: Tile): boolean {
  return tile.baseTerrain !== "coast" && tile.baseTerrain !== "ocean" && tile.baseTerrain !== "lake";
}

function buildLandClusterSizes(
  map: Record<HexId, Tile>,
  width: number,
  height: number,
  isWrapped: boolean,
): readonly number[] {
  const unvisited = new Set(
    Object.values(map)
      .filter((tile) => isLandTile(tile))
      .map((tile) => tile.hex_id),
  );
  const sizes: number[] = [];
  const wrapOptions = getWrapOptions(width, isWrapped);

  while (unvisited.size > 0) {
    const [startHexId] = unvisited;
    const startTile = map[startHexId];
    if (!startTile) {
      unvisited.delete(startHexId);
      continue;
    }

    const queue: HexCoordinate[] = [startTile.coord];
    unvisited.delete(startHexId);
    let size = 0;

    while (queue.length > 0) {
      const current = queue.shift()!;
      size += 1;

      for (const neighbor of hexNeighbours(current, wrapOptions).map(parseHexKey)) {
        if (neighbor.r < 0 || neighbor.r >= height) continue;
        const neighborHexId = `${neighbor.q},${neighbor.r}`;
        if (!unvisited.has(neighborHexId)) continue;

        const neighborTile = map[neighborHexId];
        if (!neighborTile || !isLandTile(neighborTile)) continue;
        unvisited.delete(neighborHexId);
        queue.push(neighbor);
      }
    }

    sizes.push(size);
  }

  return sizes.sort((left, right) => right - left);
}

export function buildWorldgenAuditMetrics(
  snapshot: GeneratedWorldSnapshot,
): WorldgenAuditMetrics {
  const clusterSizes = buildLandClusterSizes(
    snapshot.map,
    snapshot.width,
    snapshot.height,
    snapshot.worldgen.isWrapped,
  );
  const largestLandmassTiles = clusterSizes[0] ?? 0;
  let spawnAssignmentSupported = false;

  try {
    selectSpawnAssignments(
      snapshot.map,
      snapshot.spawnScores,
      snapshot.width,
      snapshot.height,
      snapshot.worldgen.isWrapped,
    );
    spawnAssignmentSupported = true;
  } catch {
    spawnAssignmentSupported = false;
  }

  return {
    landRatio: snapshot.summary.landRatio,
    largestLandmassShare: largestLandmassTiles / Math.max(snapshot.summary.landTiles, 1),
    landClusterCount: clusterSizes.length,
    coastlineRatio: snapshot.summary.coastTiles / Math.max(snapshot.summary.landTiles, 1),
    riverSourceCount: snapshot.summary.riverSources,
    averageRiverLength: snapshot.summary.averageRiverLength,
    lakeTileCount: snapshot.summary.lakeTiles,
    spawnRecommendationCount: snapshot.spawnRecommendations.length,
    spawnAssignmentSupported,
  };
}
