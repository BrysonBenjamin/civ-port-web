import {
  isHillRelief,
  isMountainRelief,
  isWaterTerrain,
  type BaseTerrainType,
  type HexCoordinate,
  type HexId,
  type Tile,
} from "@civ/types";
import { clampUnit } from "@civ/math";
import { hexDistance, hexNeighbours, type HexWrapOptions } from "../utils/hexMath";
import type { SpawnCandidate, SpawnAssignment } from "./internalTypes";
import {
  countEdgeType,
  getWrapOptions,
  isSpawnableTile,
} from "./mapHelpers";
import type {
  WorldgenSpawnAnalysisResult,
  WorldgenSpawnRecommendation,
  WorldgenSpawnScoreMap,
  WorldgenSynthesisResult,
  WorldgenTileSample,
} from "./types";

type SpawnClimateSample = Pick<WorldgenTileSample, "temperature" | "moisture">;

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
  sample: SpawnClimateSample,
  map: Record<HexId, Tile>,
  wrapOptions: HexWrapOptions | undefined,
): number {
  if (!isSpawnableTile(tile)) {
    return Number.NEGATIVE_INFINITY;
  }

  let visibleLandNeighborCount = 0;
  let nearbyResources = 0;
  let nearbyImpassable = 0;
  let nearbyWater = 0;

  for (const neighborHexId of hexNeighbours(tile.coord, wrapOptions)) {
    const neighbor = map[neighborHexId];
    if (!neighbor) continue;

    if (isWaterTerrain(neighbor.baseTerrain)) {
      nearbyWater += 1;
    } else {
      visibleLandNeighborCount += 1;
    }

    if (neighbor.resource !== null) {
      nearbyResources += 1;
    }

    if (isMountainRelief(neighbor)) {
      nearbyImpassable += 1;
    }
  }

  const riverBonus = countEdgeType(tile.edges, "river") * 0.35;
  const fertilityBand = clampUnit(1 - (Math.abs(sample.temperature - 0.54) * 1.7));
  const moistureBand = clampUnit(1 - (Math.abs(sample.moisture - 0.54) * 1.5));

  let score = BASE_TERRAIN_SPAWN_SCORE[tile.baseTerrain];
  score += visibleLandNeighborCount * 0.14;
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
  if (isHillRelief(tile)) score += 0.08;

  return score;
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

function buildRankedSpawnCandidates(
  map: Record<HexId, Tile>,
  spawnScores: WorldgenSpawnScoreMap,
): SpawnCandidate[] {
  const scoredCandidates = Object.values(map)
    .map((tile) => {
      const score = spawnScores[tile.hex_id];
      if (typeof score !== "number" || !Number.isFinite(score)) {
        return null;
      }

      return {
        hexId: tile.hex_id,
        coord: tile.coord,
        score,
      } satisfies SpawnCandidate;
    })
    .filter((candidate): candidate is SpawnCandidate => candidate !== null)
    .sort((a, b) => b.score - a.score || a.hexId.localeCompare(b.hexId));

  return scoredCandidates.length > 0
    ? scoredCandidates
    : buildFallbackSpawnCandidates(map);
}

export function buildWorldgenSpawnScores(
  map: Record<HexId, Tile>,
  sampledTiles: Record<HexId, SpawnClimateSample>,
  width: number,
  height: number,
  isWrapped: boolean,
): WorldgenSpawnScoreMap {
  const spawnScores: Record<HexId, number> = {};
  const wrapOptions = getWrapOptions(width, isWrapped);

  for (const hexId in map) {
    const tile = map[hexId]!;
    const sample = sampledTiles[tile.hex_id];
    if (!sample) {
      continue;
    }

    const score = scoreSpawnTile(tile, sample, map, wrapOptions);
    if (Number.isFinite(score)) {
      spawnScores[tile.hex_id] = score;
    }
  }

  return spawnScores;
}

export function buildWorldgenSpawnRecommendations(
  map: Record<HexId, Tile>,
  spawnScores: WorldgenSpawnScoreMap,
  limit = 6,
): readonly WorldgenSpawnRecommendation[] {
  const recommendations: WorldgenSpawnRecommendation[] = [];
  const compareRecommendations = (
    a: Pick<WorldgenSpawnRecommendation, "hexId" | "score">,
    b: Pick<WorldgenSpawnRecommendation, "hexId" | "score">,
  ) => b.score - a.score || a.hexId.localeCompare(b.hexId);

  for (const hexId in map) {
    const tile = map[hexId]!;
    const score = spawnScores[tile.hex_id];
    if (typeof score !== "number" || !Number.isFinite(score)) {
      continue;
    }

    const recommendation: WorldgenSpawnRecommendation = {
      hexId: tile.hex_id,
      coord: tile.coord,
      score,
    };

    let insertAt = recommendations.findIndex((entry) => compareRecommendations(recommendation, entry) < 0);
    if (insertAt === -1) {
      insertAt = recommendations.length;
    }

    recommendations.splice(insertAt, 0, recommendation);
    if (recommendations.length > limit) {
      recommendations.pop();
    }
  }

  return recommendations.length > 0
    ? recommendations
    : buildFallbackSpawnCandidates(map).slice(0, limit);
}

export function buildWorldgenSpawnAnalysis(
  synthesis: Pick<WorldgenSynthesisResult, "map" | "sampledTiles" | "width" | "height" | "worldgen">,
): WorldgenSpawnAnalysisResult {
  const spawnScores = buildWorldgenSpawnScores(
    synthesis.map,
    synthesis.sampledTiles,
    synthesis.width,
    synthesis.height,
    synthesis.worldgen.isWrapped,
  );

  return {
    spawnScores,
    spawnRecommendations: buildWorldgenSpawnRecommendations(synthesis.map, spawnScores),
  };
}

export function selectSpawnAssignments(
  map: Record<HexId, Tile>,
  spawnScores: WorldgenSpawnScoreMap,
  width: number,
  height: number,
  isWrapped: boolean,
): readonly [SpawnAssignment, SpawnAssignment] {
  const candidates = buildRankedSpawnCandidates(map, spawnScores);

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
