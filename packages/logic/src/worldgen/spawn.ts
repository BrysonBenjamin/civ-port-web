import {
  createHexEdges,
  isWaterTerrain,
  type BaseTerrainType,
  type HexCoordinate,
  type HexId,
  type Tile,
} from "@civ/types";
import { clampUnit } from "@civ/math";
import { hexDistance } from "../utils/hexMath";
import type { WorldgenDebugTile } from "./types";
import type { SpawnCandidate, SpawnAssignment } from "./internalTypes";
import {
  getWrapOptions,
  countEdgeType,
  isSpawnableTile,
  getNeighborTiles,
} from "./mapHelpers";

export const BASE_TERRAIN_SPAWN_SCORE: Record<BaseTerrainType, number> = {
  plains: 1,
  grassland: 1.12,
  tundra: 0.62,
  desert: 0.52,
  coast: -1,
  ocean: -1,
  lake: -0.9,
  snow: 0.18,
};

function scoreSpawnTile(
  tile: Tile,
  sample: Pick<WorldgenDebugTile, "temperature" | "moisture">,
  map: Record<HexId, Tile>,
  width: number,
  height: number,
  isWrapped: boolean,
): number {
  if (!isSpawnableTile(tile)) {
    return Number.NEGATIVE_INFINITY;
  }

  const neighbors = getNeighborTiles(map, tile.coord, width, height, isWrapped);
  const visibleLandNeighbors = neighbors.filter((neighbor) => !isWaterTerrain(neighbor.baseTerrain));
  const nearbyResources = neighbors.filter((neighbor) => neighbor.resource !== null).length;
  const nearbyImpassable = neighbors.filter((neighbor) => (
    neighbor.feature === "mountains" || neighbor.feature === "volcano"
  )).length;
  const nearbyWater = neighbors.length - visibleLandNeighbors.length;
  const riverBonus = countEdgeType(createHexEdges(tile.edges), "river") * 0.35;
  const fertilityBand = clampUnit(1 - (Math.abs(sample.temperature - 0.54) * 1.7));
  const moistureBand = clampUnit(1 - (Math.abs(sample.moisture - 0.54) * 1.5));

  let score = BASE_TERRAIN_SPAWN_SCORE[tile.baseTerrain];
  score += visibleLandNeighbors.length * 0.14;
  score -= nearbyWater * 0.12;
  score -= nearbyImpassable * 0.14;
  score += nearbyResources * 0.12;
  score += riverBonus;
  score += fertilityBand * 0.38;
  score += moistureBand * 0.28;

  if (tile.resource) score += 0.55;
  if (tile.feature === "floodplains") score += 0.24;
  if (tile.feature === "woods" || tile.feature === "rainforest") score += 0.12;
  if (tile.feature === "marsh") score -= 0.08;
  if (tile.feature === "hills") score += 0.08;

  return score;
}

function buildSpawnCandidates(
  map: Record<HexId, Tile>,
  debug: Record<HexId, Pick<WorldgenDebugTile, "temperature" | "moisture">>,
  width: number,
  height: number,
  isWrapped: boolean,
): SpawnCandidate[] {
  return Object.values(map)
    .map((tile) => {
      const sample = debug[tile.hex_id];
      const score = sample
        ? scoreSpawnTile(tile, sample, map, width, height, isWrapped)
        : Number.NEGATIVE_INFINITY;

      return {
        hexId: tile.hex_id,
        coord: tile.coord,
        score,
      };
    })
    .filter((candidate) => Number.isFinite(candidate.score))
    .sort((a, b) => b.score - a.score || a.hexId.localeCompare(b.hexId));
}

function buildFallbackSpawnCandidates(
  map: Record<HexId, Tile>,
): SpawnCandidate[] {
  const tiles = Object.values(map);
  const fallbackTiles = tiles.filter((tile) => isSpawnableTile(tile));
  const sourceTiles = fallbackTiles.length > 0 ? fallbackTiles : tiles;

  return sourceTiles
    .map((tile) => ({
      hexId: tile.hex_id,
      coord: tile.coord,
      score: 0,
    }))
    .sort((a, b) => a.hexId.localeCompare(b.hexId));
}

export function selectSpawnAssignments(
  map: Record<HexId, Tile>,
  debug: Record<HexId, Pick<WorldgenDebugTile, "temperature" | "moisture">>,
  width: number,
  height: number,
  isWrapped: boolean,
): readonly [SpawnAssignment, SpawnAssignment] {
  const scoredCandidates = buildSpawnCandidates(map, debug, width, height, isWrapped);
  const candidates = scoredCandidates.length > 0
    ? scoredCandidates
    : buildFallbackSpawnCandidates(map);

  if (candidates.length === 0) {
    throw new Error("Cannot assign spawn positions because the world map is empty.");
  }

  const minPlayerDistance = Math.max(4, Math.floor(Math.min(width, height) * 0.45));
  const wrapOptions = getWrapOptions(width, isWrapped);
  const anchors = [
    { q: Math.max(1, Math.floor(width * 0.28)), r: Math.max(1, Math.floor(height * 0.3)) },
    { q: Math.max(1, Math.floor(width * 0.72)), r: Math.max(1, Math.floor(height * 0.7)) },
  ] as const;

  const choosePrimary = (
    anchor: HexCoordinate,
    blockedHexes: ReadonlySet<HexId>,
    otherPrimary: SpawnCandidate | null,
  ): SpawnCandidate => {
    const preferred = candidates
      .filter((candidate) => (
        !blockedHexes.has(candidate.hexId)
        && (!otherPrimary || hexDistance(candidate.coord, otherPrimary.coord, wrapOptions) >= minPlayerDistance)
      ))
      .sort((a, b) => (
        (b.score - (hexDistance(b.coord, anchor, wrapOptions) * 0.14))
        - (a.score - (hexDistance(a.coord, anchor, wrapOptions) * 0.14))
        || a.hexId.localeCompare(b.hexId)
      ));

    if (preferred[0]) {
      return preferred[0];
    }

    const fallback = candidates
      .filter((candidate) => !blockedHexes.has(candidate.hexId))
      .sort((a, b) => (
        (hexDistance(b.coord, otherPrimary?.coord ?? anchor, wrapOptions) + (b.score * 0.08))
        - (hexDistance(a.coord, otherPrimary?.coord ?? anchor, wrapOptions) + (a.score * 0.08))
        || a.hexId.localeCompare(b.hexId)
      ));

    return fallback[0] ?? candidates[0]!;
  };

  const chooseEscort = (
    primary: SpawnCandidate,
    blockedHexes: ReadonlySet<HexId>,
  ): SpawnCandidate => {
    const nearbyEscort = candidates
      .filter((candidate) => (
        candidate.hexId !== primary.hexId
        && !blockedHexes.has(candidate.hexId)
        && hexDistance(candidate.coord, primary.coord, wrapOptions) <= 2
      ))
      .sort((a, b) => b.score - a.score || a.hexId.localeCompare(b.hexId));

    return nearbyEscort[0] ?? primary;
  };

  const firstPrimary = choosePrimary(anchors[0], new Set<HexId>(), null);
  const secondPrimary = choosePrimary(
    anchors[1],
    new Set<HexId>([firstPrimary.hexId]),
    firstPrimary,
  );
  const firstEscort = chooseEscort(
    firstPrimary,
    new Set<HexId>([firstPrimary.hexId, secondPrimary.hexId]),
  );
  const secondEscort = chooseEscort(
    secondPrimary,
    new Set<HexId>([firstPrimary.hexId, firstEscort.hexId, secondPrimary.hexId]),
  );

  return [
    { primary: firstPrimary, escort: firstEscort },
    { primary: secondPrimary, escort: secondEscort },
  ];
}
