import type {
  HexCoordinate,
  HexEdgeMap,
  HexId,
  MapGenerationType,
  WorldgenSettings,
} from "@civ/types";
import {
  buildNearestCoastDistanceField,
  clampUnit,
  findNearestCoast,
  getEdgesFromVertex,
  getHexVertices,
  getOppositeVertexOnEdge,
  resolveSharedEdge,
  type HexVertex,
  type VertexEdgeReference,
} from "@civ/math";
import { createHexEdges, hasRiverEdge, isWaterTerrain } from "@civ/types";
import { createPerlinNoise2D, fractalNoise2D } from "@civ/math";
import { hexDistance, hexNeighbours, parseHexKey, type HexWrapOptions } from "../utils/hexMath";
import { hexKey } from "../types";
import { createWorldgenSubstream, deriveWorldgenSubstreamSeed } from "./random";
import type {
  GeneratedRiverPath,
  GeneratedRiverPathSegment,
  RiverTerminationType,
  WorldgenTileSample,
} from "./types";

export interface HydrologyWorldgenDraft {
  readonly width: number;
  readonly height: number;
  readonly options: Required<WorldgenSettings>;
  readonly sampledTiles?: Record<HexId, WorldgenTileSample>;
  readonly riverGeneration?: RiverGenerationResult;
  readonly floodplainHexIds?: Set<HexId>;
}

export interface RiverGenerationResult {
  readonly edgesByHex: Record<HexId, HexEdgeMap>;
  readonly paths: readonly GeneratedRiverPath[];
}

const MIN_RIVER_SOURCE_SPACING: Record<MapGenerationType, number> = {
  pangaea: 3,
  continents: 3,
  archipelago: 2,
  "small-continents": 3,
};
const MIN_RIVER_SOURCE_INLAND_DISTANCE: Record<MapGenerationType, number> = {
  pangaea: 4,
  continents: 3,
  archipelago: 2,
  "small-continents": 3,
};
const MIN_RIVER_SOURCE_RAINFALL_SCORE: Record<MapGenerationType, number> = {
  pangaea: 0.66,
  continents: 0.62,
  archipelago: 0.62,
  "small-continents": 0.62,
};
const MIN_RIVER_EDGE_COUNT: Record<MapGenerationType, number> = {
  pangaea: 5,
  continents: 4,
  archipelago: 2,
  "small-continents": 3,
};
const MIN_LAKE_INLAND_DISTANCE: Record<MapGenerationType, number> = {
  pangaea: 4,
  continents: 3,
  archipelago: 2,
  "small-continents": 3,
};

function getRowQOffset(row: number): number {
  return Math.floor(row / 2);
}

function buildMapCoordinate(
  column: number,
  row: number,
): HexCoordinate {
  return { q: column - getRowQOffset(row), r: row };
}

function getWrapOptions(width: number, isWrapped: boolean): HexWrapOptions | undefined {
  return isWrapped ? { wrap: true, mapWidth: width } : undefined;
}

function clampCount(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function countEdgeType(edges: HexEdgeMap, edgeType: "river" | "cliff"): number {
  return Object.values(edges).reduce(
    (count, currentEdgeType) => count + (currentEdgeType === edgeType ? 1 : 0),
    0,
  );
}

function getInBoundsNeighbours(
  coord: HexCoordinate,
  width: number,
  height: number,
  isWrapped = false,
): HexCoordinate[] {
  return hexNeighbours(coord, getWrapOptions(width, isWrapped))
    .map(parseHexKey)
    .filter((neighbor) => neighbor.r >= 0 && neighbor.r < height);
}

function resolveMinimumRiverSourceInlandDistance(
  width: number,
  height: number,
  mapType: MapGenerationType,
): number {
  return Math.min(
    MIN_RIVER_SOURCE_INLAND_DISTANCE[mapType],
    Math.max(2, Math.floor(Math.min(width, height) / 6)),
  );
}

function resolveMinimumRiverEdgeCount(
  width: number,
  height: number,
  mapType: MapGenerationType,
): number {
  return Math.min(
    MIN_RIVER_EDGE_COUNT[mapType],
    Math.max(3, Math.floor(Math.min(width, height) / 6)),
  );
}

function resolveMinimumRiverSourceRainfallScore(
  width: number,
  height: number,
  mapType: MapGenerationType,
): number {
  return Math.max(
    0.56,
    MIN_RIVER_SOURCE_RAINFALL_SCORE[mapType]
      - (Math.min(width, height) <= 18 ? 0.04 : 0),
  );
}

function resolveMinimumLakeInlandDistance(
  width: number,
  height: number,
  mapType: MapGenerationType,
): number {
  return Math.min(
    MIN_LAKE_INLAND_DISTANCE[mapType],
    Math.max(2, Math.floor(Math.min(width, height) / 7)),
  );
}

function resolveGeneratedElevation(sample: WorldgenTileSample, feature: string): number {
  if (sample.baseTerrain === "ocean") {
    return 0.02 + (sample.heightValue / 0.36) * 0.05;
  }

  if (sample.baseTerrain === "coast" || sample.baseTerrain === "lake") {
    const coastDepth = clampUnit((sample.heightValue - 0.36) / (0.43 - 0.36));
    return 0.08 + (coastDepth * 0.06);
  }

  switch (feature) {
    case "hills":
      return 0.52 + (clampUnit((sample.mountainSignal - 0.65) / 0.2) * 0.16);
    case "mountains":
      return 0.82 + (clampUnit((sample.mountainSignal - 0.85) / 0.15) * 0.12);
    case "volcano":
      return 0.86 + (sample.volcanicSignal * 0.08);
    case "geothermal_fissure":
      return 0.56 + (sample.tectonicPressure * 0.12);
    case "floodplains":
    case "marsh":
    case "oasis":
    case "volcanic_soil":
      return 0.3 + (sample.heightValue * 0.08);
    default:
      return sample.baseTerrain === "snow"
        ? 0.36 + (sample.heightValue * 0.08)
        : 0.32 + (sample.heightValue * 0.12);
  }
}

function isFlatlandSample(sample: WorldgenTileSample): boolean {
  return (
    !isWaterTerrain(sample.baseTerrain)
    && sample.provisionalFeature !== "hills"
    && sample.provisionalFeature !== "mountains"
    && sample.provisionalFeature !== "volcano"
    && resolveGeneratedElevation(sample, "none") <= 0.45
  );
}

function getEdgeKey(edge: Pick<VertexEdgeReference, "ownerHexId" | "edge">): string {
  return `${edge.ownerHexId}:${edge.edge}`;
}

function getTouchingSamples(
  vertex: HexVertex,
  samples: Record<HexId, WorldgenTileSample>,
): WorldgenTileSample[] {
  const touching = new Map<HexId, WorldgenTileSample>();

  for (const edge of getEdgesFromVertex(vertex)) {
    for (const hexId of edge.adjacentHexIds) {
      const sample = samples[hexId];
      if (!sample) continue;
      touching.set(hexId, sample);
    }
  }

  return [...touching.values()];
}

function getVertexWaterDistance(
  vertex: HexVertex,
  samples: Record<HexId, WorldgenTileSample>,
  waterDistances: Record<HexId, number>,
): number {
  const touching = getTouchingSamples(vertex, samples);
  if (touching.length < 3) return 0;

  return touching.reduce((minDistance, sample) => (
    Math.min(minDistance, findNearestCoast(sample.coord, waterDistances))
  ), Number.POSITIVE_INFINITY);
}

function getVertexAverageHeight(
  vertex: HexVertex,
  samples: Record<HexId, WorldgenTileSample>,
): number {
  const touching = getTouchingSamples(vertex, samples);
  if (touching.length === 0) return Number.POSITIVE_INFINITY;

  const total = touching.reduce((sum, sample) => sum + sample.heightValue, 0);
  return total / touching.length;
}

function getVertexSourceRainfallScore(
  vertex: HexVertex,
  samples: Record<HexId, WorldgenTileSample>,
): number {
  const touching = getTouchingSamples(vertex, samples);
  if (touching.length === 0) return 0;

  const averageMoisture = touching.reduce((sum, sample) => sum + sample.moisture, 0) / touching.length;
  const averageHeight = touching.reduce((sum, sample) => sum + sample.heightValue, 0) / touching.length;
  const strongestMountainSignal = touching.reduce(
    (best, sample) => Math.max(best, sample.mountainSignal),
    Number.NEGATIVE_INFINITY,
  );
  const averageTectonicPressure = touching.reduce(
    (sum, sample) => sum + sample.tectonicPressure,
    0,
  ) / touching.length;
  const orographicLift = Math.max(0, averageHeight - 0.38) + Math.max(0, strongestMountainSignal - 0.58);

  return averageMoisture + (orographicLift * 0.42) + (averageTectonicPressure * 0.08);
}

function getEdgeAverageHeight(
  edge: VertexEdgeReference,
  samples: Record<HexId, WorldgenTileSample>,
): number {
  const touching = edge.adjacentHexIds
    .map((hexId) => samples[hexId])
    .filter((sample): sample is WorldgenTileSample => Boolean(sample));

  if (touching.length === 0) return 0;
  return touching.reduce((sum, sample) => sum + sample.heightValue, 0) / touching.length;
}

function vertexTouchesWater(
  vertex: HexVertex,
  samples: Record<HexId, WorldgenTileSample>,
): boolean {
  return getTouchingSamples(vertex, samples).some((sample) => isWaterTerrain(sample.baseTerrain));
}

function vertexIsOutlet(
  vertex: HexVertex,
  samples: Record<HexId, WorldgenTileSample>,
): boolean {
  return getTouchingSamples(vertex, samples).length < 3;
}

function vertexTouchesExistingRiver(
  vertex: HexVertex,
  edgesByHex: Record<HexId, HexEdgeMap>,
  localPathEdges: ReadonlySet<string>,
): boolean {
  return getEdgesFromVertex(vertex).some((edge) => {
    const edgeKey = getEdgeKey(edge);
    if (localPathEdges.has(edgeKey)) return false;
    return edgesByHex[edge.ownerHexId]?.[edge.edge] === "river";
  });
}

function getRiverTurnPenalty(
  previous: HexVertex | null,
  current: HexVertex,
  destination: HexVertex,
): number {
  if (!previous) return 0;

  const incomingX = current.x - previous.x;
  const incomingZ = current.z - previous.z;
  const outgoingX = destination.x - current.x;
  const outgoingZ = destination.z - current.z;
  const incomingMagnitude = Math.hypot(incomingX, incomingZ);
  const outgoingMagnitude = Math.hypot(outgoingX, outgoingZ);
  if (incomingMagnitude === 0 || outgoingMagnitude === 0) return 0;

  const directionDot = (
    (incomingX * outgoingX) + (incomingZ * outgoingZ)
  ) / (incomingMagnitude * outgoingMagnitude);

  if (directionDot <= -0.92) return 2.35;
  if (directionDot <= -0.45) return 0.88;
  if (directionDot <= 0.2) return 0.24;
  return 0;
}

function resolveRiverTerminationType(
  vertex: HexVertex,
  samples: Record<HexId, WorldgenTileSample>,
  edgesByHex: Record<HexId, HexEdgeMap>,
  localPathEdges: ReadonlySet<string>,
): RiverTerminationType | null {
  if (vertexTouchesWater(vertex, samples)) return "water";
  if (vertexTouchesExistingRiver(vertex, edgesByHex, localPathEdges)) return "confluence";
  if (vertexIsOutlet(vertex, samples)) return "outlet";
  return null;
}

function getRepresentativeHexIdForVertex(
  vertex: HexVertex,
  samples: Record<HexId, WorldgenTileSample>,
  termination: RiverTerminationType,
): HexId | null {
  const touching = getTouchingSamples(vertex, samples);
  if (touching.length === 0) return null;

  const sorted = [...touching].sort((a, b) => (
    a.heightValue - b.heightValue
    || a.hexId.localeCompare(b.hexId)
  ));

  if (termination === "water" || termination === "lake") {
    return (
      sorted.find((sample) => isWaterTerrain(sample.baseTerrain))?.hexId
      ?? sorted[0]?.hexId
      ?? null
    );
  }

  return sorted[0]?.hexId ?? null;
}

function convertBasinTrapToLake(
  vertex: HexVertex,
  samples: Record<HexId, WorldgenTileSample>,
): boolean {
  const candidate = getTouchingSamples(vertex, samples)
    .filter(isFlatlandSample)
    .sort((a, b) => (
      a.heightValue - b.heightValue
      || a.hexId.localeCompare(b.hexId)
    ))[0];

  if (!candidate) return false;

  samples[candidate.hexId] = {
    ...candidate,
    baseTerrain: "lake",
    provisionalFeature: "none",
  };

  return true;
}

interface RiverSourceVertexCandidate {
  readonly vertex: HexVertex;
  readonly anchor: WorldgenTileSample;
  readonly inlandDistance: number;
  readonly rainfallScore: number;
  readonly sourceScore: number;
}

interface RiverCandidate {
  readonly edge: VertexEdgeReference;
  readonly destination: HexVertex;
  readonly edgeElevation: number;
  readonly currentWaterDistance: number;
  readonly destinationWaterDistance: number;
  readonly uphillDelta: number;
  readonly turnPenalty: number;
  readonly confluenceBonus: number;
  readonly outletBonus: number;
  readonly score: number;
}

function buildRiverSourceVertices(
  samples: Record<HexId, WorldgenTileSample>,
  width: number,
  height: number,
  options: Required<WorldgenSettings>,
  waterDistances: Record<HexId, number>,
): RiverSourceVertexCandidate[] {
  const uniqueVertices = new Map<string, HexVertex>();
  const minimumSourceInlandDistance = resolveMinimumRiverSourceInlandDistance(
    width,
    height,
    options.mapType,
  );
  const minimumRainfallScore = resolveMinimumRiverSourceRainfallScore(
    width,
    height,
    options.mapType,
  );

  for (let column = 0; column < width; column += 1) {
    for (let row = 0; row < height; row += 1) {
      const vertices = Object.values(getHexVertices(buildMapCoordinate(column, row)));
      for (const vertex of vertices) {
        uniqueVertices.set(vertex.id, vertex);
      }
    }
  }

  const candidates = [...uniqueVertices.values()]
    .map((vertex) => {
      const touching = getTouchingSamples(vertex, samples);
      if (touching.length < 3) return null;
      if (touching.some((sample) => isWaterTerrain(sample.baseTerrain))) return null;
      const anchor = touching.sort((a, b) => b.heightValue - a.heightValue || a.hexId.localeCompare(b.hexId))[0]!;
      const inlandDistance = findNearestCoast(anchor.coord, waterDistances);
      if (inlandDistance < minimumSourceInlandDistance) return null;
      const rainfallScore = getVertexSourceRainfallScore(vertex, samples);
      if (rainfallScore < minimumRainfallScore) return null;
      if (!touching.some((sample) => (
        sample.provisionalFeature === "mountains"
        || sample.provisionalFeature === "hills"
        || sample.mountainSignal > 0.58
        || sample.tectonicPressure > 0.52
        || sample.heightValue > 0.62
      ))) {
        return null;
      }

      const sourceScore = touching.reduce((best, sample) => Math.max(
        best,
        sample.heightValue + sample.mountainSignal + (sample.tectonicPressure * 0.35),
      ), Number.NEGATIVE_INFINITY);

      return {
        vertex,
        anchor,
        inlandDistance,
        rainfallScore,
        sourceScore: sourceScore + (inlandDistance * 0.18) + (rainfallScore * 0.95),
      };
    })
    .filter((candidate): candidate is RiverSourceVertexCandidate => Boolean(candidate))
    .sort((a, b) => b.sourceScore - a.sourceScore || a.anchor.hexId.localeCompare(b.anchor.hexId));

  const baseSourceTarget = Math.max(2, Math.floor((width * height) / 28));
  const maxSources = clampCount(
    Math.round(baseSourceTarget * Math.max(0.2, options.riverDensity)),
    1,
    Math.max(2, Math.floor((width * height) / 10)),
  );
  const selected: RiverSourceVertexCandidate[] = [];
  const sourceAnchors: HexCoordinate[] = [];
  const wrapOptions = getWrapOptions(width, options.isWrapped);
  const minSourceSpacing = Math.max(
    2,
    MIN_RIVER_SOURCE_SPACING[options.mapType]
      + (options.riverDensity < 0.75 ? 1 : 0)
      - (options.riverDensity > 1.35 ? 1 : 0),
  );

  for (const candidate of candidates) {
    if (selected.length >= maxSources) break;
    if (sourceAnchors.some((anchor) => hexDistance(anchor, candidate.anchor.coord, wrapOptions) < minSourceSpacing)) continue;

    selected.push(candidate);
    sourceAnchors.push(candidate.anchor.coord);
  }

  return selected;
}

function seedInlandLakes(
  samples: Record<HexId, WorldgenTileSample>,
  width: number,
  height: number,
  options: Required<WorldgenSettings>,
): void {
  const wrapOptions = getWrapOptions(width, options.isWrapped);
  const waterDistances = buildNearestCoastDistanceField(samples, wrapOptions);
  const lakeNoise = createPerlinNoise2D(deriveWorldgenSubstreamSeed(options.seed, "hydrology:lakes"));
  const lakeShapeNoise = createPerlinNoise2D(deriveWorldgenSubstreamSeed(options.seed, "hydrology:lakes:shape"));
  const minInlandDistance = resolveMinimumLakeInlandDistance(width, height, options.mapType);
  const minimumLakeSpacing = options.inlandLakeDensity >= 1.35 ? 2 : 3;
  const baseLakeCap = options.mapType === "pangaea" ? 5 : 4;
  const maxLakeSeeds = clampCount(
    Math.round(((width * height) / (options.mapType === "pangaea" ? 180 : 220)) * options.inlandLakeDensity),
    1,
    Math.max(baseLakeCap, Math.ceil(baseLakeCap * options.inlandLakeDensity)),
  );
  const candidates = Object.values(samples)
    .map((sample) => {
      if (!isFlatlandSample(sample)) return null;
      const inlandDistance = findNearestCoast(sample.coord, waterDistances);
      if (inlandDistance < minInlandDistance) return null;

      const neighbors = getInBoundsNeighbours(sample.coord, width, height, options.isWrapped)
        .map((neighbor) => samples[hexKey(neighbor)])
        .filter((neighbor): neighbor is WorldgenTileSample => Boolean(neighbor));
      if (neighbors.length < 4) return null;

      const higherNeighbors = neighbors.filter((neighbor) => neighbor.heightValue >= sample.heightValue + 0.006).length;
      if (higherNeighbors < 3) return null;

      const surroundingAverageHeight = neighbors.reduce((sum, neighbor) => sum + neighbor.heightValue, 0) / neighbors.length;
      const basinRelief = surroundingAverageHeight - sample.heightValue;
      if (basinRelief < 0.008) return null;

      const lakeSignal = fractalNoise2D(lakeNoise, sample.coord.q + 9.4, sample.coord.r - 13.8, {
        octaves: 2,
        frequency: 0.14,
        lacunarity: 2.1,
        gain: 0.58,
      });
      const threshold = (options.mapType === "pangaea" ? 0.4 : 0.46)
        - ((options.inlandLakeDensity - 1) * 0.08)
        - (options.inlandLakeVariation * 0.03);
      if (lakeSignal < threshold) return null;

      return {
        sample,
        basinScore: basinRelief + (inlandDistance * 0.04) + ((lakeSignal - threshold) * 0.35),
      };
    })
    .filter((candidate): candidate is { sample: WorldgenTileSample; basinScore: number } => Boolean(candidate))
    .sort((a, b) => b.basinScore - a.basinScore || a.sample.hexId.localeCompare(b.sample.hexId));

  const selected: WorldgenTileSample[] = [];
  const fallbackCandidates = Object.values(samples)
    .map((sample) => {
      if (!isFlatlandSample(sample)) return null;

      const inlandDistance = findNearestCoast(sample.coord, waterDistances);
      if (inlandDistance < minInlandDistance) return null;

      const neighbors = getInBoundsNeighbours(sample.coord, width, height, options.isWrapped)
        .map((neighbor) => samples[hexKey(neighbor)])
        .filter((neighbor): neighbor is WorldgenTileSample => Boolean(neighbor));
      if (neighbors.length < 4) return null;

      const surroundingAverageHeight = neighbors.reduce((sum, neighbor) => sum + neighbor.heightValue, 0) / neighbors.length;
      return {
        sample,
        score: ((surroundingAverageHeight - sample.heightValue) * 1.8) + (inlandDistance * 0.08) + (sample.moisture * 0.1),
      };
    })
    .filter((candidate): candidate is { sample: WorldgenTileSample; score: number } => Boolean(candidate))
    .sort((a, b) => b.score - a.score || a.sample.hexId.localeCompare(b.sample.hexId));

  for (const candidate of candidates) {
    if (selected.length >= maxLakeSeeds) break;
    if (selected.some((existing) => hexDistance(existing.coord, candidate.sample.coord, wrapOptions) < minimumLakeSpacing)) continue;

    selected.push(candidate.sample);
  }

  if (selected.length === 0) {
    const fallback = fallbackCandidates[0]?.sample;
    if (fallback) {
      selected.push(fallback);
    }
  }

  const claimedHexIds = new Set<HexId>();

  for (const sample of selected) {
    const expansionRadius = options.inlandLakeVariation >= 1.1 ? 2 : 1;
    const expansionBudget = clampCount(
      Math.floor(
        options.inlandLakeVariation
        + (
          fractalNoise2D(lakeShapeNoise, sample.coord.q - 5.6, sample.coord.r + 8.2, {
            octaves: 2,
            frequency: 0.22,
            lacunarity: 2.05,
            gain: 0.56,
          }) * options.inlandLakeVariation * 2.2
        ),
      ),
      0,
      options.inlandLakeVariation >= 1.1 ? 3 : 2,
    );
    const lakeHexIds = [sample.hexId];

    if (expansionBudget > 0) {
      const nearby = Object.values(samples)
        .filter((candidate) => {
          if (candidate.hexId === sample.hexId || claimedHexIds.has(candidate.hexId)) return false;
          if (!isFlatlandSample(candidate)) return false;
          if (findNearestCoast(candidate.coord, waterDistances) < Math.max(2, minInlandDistance - 1)) return false;
          const distance = hexDistance(sample.coord, candidate.coord, wrapOptions);
          if (distance > expansionRadius) return false;
          if (candidate.heightValue > sample.heightValue + 0.016) return false;
          return true;
        })
        .map((candidate) => {
          const shapeSignal = fractalNoise2D(lakeShapeNoise, candidate.coord.q + 14.1, candidate.coord.r - 3.7, {
            octaves: 2,
            frequency: 0.24,
            lacunarity: 2.1,
            gain: 0.58,
          });
          const distancePenalty = hexDistance(sample.coord, candidate.coord, wrapOptions) * 0.12;
          return {
            hexId: candidate.hexId,
            score: ((sample.heightValue - candidate.heightValue) * 10)
              + (candidate.moisture * 0.16)
              + (shapeSignal * 0.24)
              - distancePenalty,
          };
        })
        .sort((a, b) => b.score - a.score || a.hexId.localeCompare(b.hexId))
        .slice(0, expansionBudget)
        .map((candidate) => candidate.hexId);

      lakeHexIds.push(...nearby);
    }

    for (const lakeHexId of lakeHexIds) {
      const lakeSample = samples[lakeHexId];
      if (!lakeSample) continue;
      claimedHexIds.add(lakeHexId);
      samples[lakeHexId] = {
        ...lakeSample,
        baseTerrain: "lake",
        provisionalFeature: "none",
      };
    }
  }
}

export function runInlandLakePass(
  draft: HydrologyWorldgenDraft,
): HydrologyWorldgenDraft {
  const sampledTiles = { ...(draft.sampledTiles ?? {}) };
  seedInlandLakes(sampledTiles, draft.width, draft.height, draft.options);
  return {
    ...draft,
    sampledTiles,
  };
}

function setSharedEdgeType(
  edgesByHex: Record<HexId, HexEdgeMap>,
  from: HexCoordinate,
  to: HexCoordinate,
  edgeType: "river" | "cliff",
): void {
  const sharedEdge = resolveSharedEdge(from, to);
  if (!sharedEdge) return;

  const ownerHexId = hexKey(sharedEdge.owner);
  const ownerEdges = edgesByHex[ownerHexId] ?? createHexEdges();
  edgesByHex[ownerHexId] = {
    ...ownerEdges,
    [sharedEdge.edge]: edgeType,
  };
}

export function applyCliffEdges(
  samples: Record<HexId, WorldgenTileSample>,
  edgesByHex: Record<HexId, HexEdgeMap>,
  width: number,
  height: number,
  isWrapped: boolean,
): void {
  for (const sample of Object.values(samples)) {
    for (const neighbor of getInBoundsNeighbours(sample.coord, width, height, isWrapped)) {
      if (neighbor.q < sample.coord.q || neighbor.r < sample.coord.r - 1) continue;

      const neighborTile = samples[hexKey(neighbor)];
      if (!neighborTile) continue;
      if (isWaterTerrain(sample.baseTerrain) || isWaterTerrain(neighborTile.baseTerrain)) continue;

      const elevationDelta = Math.abs(sample.heightValue - neighborTile.heightValue);
      const reliefGap = Math.abs(sample.mountainSignal - neighborTile.mountainSignal);
      if (elevationDelta < 0.18 && reliefGap < 0.22) continue;

      const sharedEdge = resolveSharedEdge(sample.coord, neighbor);
      if (!sharedEdge) continue;

      const ownerHexId = hexKey(sharedEdge.owner);
      const existing = edgesByHex[ownerHexId]?.[sharedEdge.edge];
      if (existing === "river") continue;

      setSharedEdgeType(edgesByHex, sample.coord, neighbor, "cliff");
    }
  }
}

function resolveFloodplainHexes(
  samples: Record<HexId, WorldgenTileSample>,
  edgesByHex: Record<HexId, HexEdgeMap>,
  riverPaths: readonly GeneratedRiverPath[],
  width: number,
  height: number,
  seed: number,
  isWrapped: boolean,
): Set<HexId> {
  const floodplainNoise = createPerlinNoise2D(deriveWorldgenSubstreamSeed(seed, "hydrology:floodplains"));
  const riverProgressByHex = new Map<HexId, number>();
  const riverTerminationByHex = new Map<HexId, RiverTerminationType>();
  const riverSourceHexes = new Set<HexId>();
  const recordRiverProgress = (hexId: HexId, progress: number): void => {
    const existing = riverProgressByHex.get(hexId);
    if (existing === undefined || progress > existing) {
      riverProgressByHex.set(hexId, progress);
    }
  };

  for (const path of riverPaths) {
    recordRiverProgress(path.sourceHexId, 0);
    riverSourceHexes.add(path.sourceHexId);
    riverTerminationByHex.set(path.terminationHexId, path.termination);

    const progressDenominator = Math.max(1, path.segments.length - 1);
    for (const segment of path.segments) {
      const progress = path.segments.length <= 1 ? 1 : segment.stepIndex / progressDenominator;
      recordRiverProgress(segment.edge.ownerHexId, progress);
    }

    recordRiverProgress(path.terminationHexId, 1);
  }

  const eligible = Object.values(samples)
    .map((sample) => {
      const edges = edgesByHex[sample.hexId] ?? createHexEdges();
      if (
        hasRiverEdge(edges)
        && ["desert", "plains", "grassland"].includes(sample.baseTerrain)
        && isFlatlandSample(sample)
        && riverProgressByHex.has(sample.hexId)
      ) {
        return {
          hexId: sample.hexId,
          flowProgress: riverSourceHexes.has(sample.hexId) ? 0 : (riverProgressByHex.get(sample.hexId) ?? 0),
        };
      }

      return null;
    })
    .filter((candidate): candidate is { hexId: HexId; flowProgress: number } => Boolean(candidate))
    .filter((candidate) => candidate.flowProgress >= 0.18);
  const initial = new Set<HexId>();

  for (const { hexId, flowProgress } of eligible) {
    const sample = samples[hexId]!;
    const noise = fractalNoise2D(floodplainNoise, sample.coord.q + 4.8, sample.coord.r - 7.1, {
      octaves: 2,
      frequency: 0.18,
      lacunarity: 2.05,
      gain: 0.62,
    });
    const downstreamBias = flowProgress >= 0.25
      ? (flowProgress - 0.25) * 0.22
      : -(0.25 - flowProgress) * 0.14;
    const terminationBonus = riverTerminationByHex.get(hexId) === "confluence" ? 0.06 : 0;
    const sinkBonus = riverTerminationByHex.get(hexId) === "lake" ? 0.05 : 0;
    const sourcePenalty = flowProgress <= 0.12 ? 0.1 : 0;
    const threshold = sample.baseTerrain === "desert" ? 0.35 : 0.43;
    if (noise + downstreamBias + terminationBonus + sinkBonus - sourcePenalty >= threshold) {
      initial.add(hexId);
    }
  }

  const smoothed = new Set(initial);

  for (const { hexId } of eligible) {
    const sample = samples[hexId]!;
    const selectedNeighbors = getInBoundsNeighbours(sample.coord, width, height, isWrapped)
      .map((neighbor) => hexKey(neighbor))
      .filter((neighborHexId) => initial.has(neighborHexId))
      .length;

    if (initial.has(hexId)) {
      if (selectedNeighbors === 0) {
        smoothed.delete(hexId);
      }
      continue;
    }

    if (selectedNeighbors >= 1) {
      smoothed.add(hexId);
    }
  }

  return smoothed;
}

function generateRiverEdges(
  samples: Record<HexId, WorldgenTileSample>,
  width: number,
  height: number,
  options: Required<WorldgenSettings>,
): RiverGenerationResult {
  const edgesByHex: Record<HexId, HexEdgeMap> = {};
  const paths: GeneratedRiverPath[] = [];
  const rand = createWorldgenSubstream(options.seed, "hydrology:river");
  const wrapOptions = getWrapOptions(width, options.isWrapped);
  let waterDistances = buildNearestCoastDistanceField(samples, wrapOptions);
  const minimumRiverEdges = resolveMinimumRiverEdgeCount(width, height, options.mapType);
  const sources = buildRiverSourceVertices(
    samples,
    width,
    height,
    options,
    waterDistances,
  );

  for (const source of sources) {
    if (vertexTouchesWater(source.vertex, samples)) continue;

    const localPathEdges = new Set<string>();
    const localPathSequence: GeneratedRiverPathSegment[] = [];
    const visitedVertices = new Set<string>([source.vertex.id]);
    let previousVertex: HexVertex | null = null;
    let cursor = source.vertex;
    let reachedTermination = false;
    let terminationType: RiverTerminationType | null = null;
    let terminationHexId: HexId | null = null;

    for (let step = 0; step < width * height * 2; step += 1) {
      const earlyTermination = resolveRiverTerminationType(cursor, samples, edgesByHex, localPathEdges);
      if (earlyTermination) {
        terminationType = earlyTermination;
        terminationHexId = getRepresentativeHexIdForVertex(cursor, samples, earlyTermination);
        reachedTermination = true;
        break;
      }

      const currentWaterDistance = getVertexWaterDistance(cursor, samples, waterDistances);
      const currentHeight = getVertexAverageHeight(cursor, samples);
      const candidates = getEdgesFromVertex(cursor)
        .filter((edge) => edge.ownerHexId in samples)
        .map((edge): RiverCandidate => {
          const destination = getOppositeVertexOnEdge(edge, cursor);
          const edgeElevation = getEdgeAverageHeight(edge, samples);
          const destinationWaterDistance = getVertexWaterDistance(destination, samples, waterDistances);
          const uphillDelta = edgeElevation - currentHeight;
          const turnPenalty = getRiverTurnPenalty(previousVertex, cursor, destination);
          const confluenceBonus = vertexTouchesExistingRiver(destination, edgesByHex, localPathEdges) ? -0.95 : 0;
          const outletBonus = vertexIsOutlet(destination, samples) ? -0.75 : 0;
          const distancePenalty = destinationWaterDistance - currentWaterDistance;
          const uphillPenalty = uphillDelta > 0 ? uphillDelta * 5.5 : uphillDelta * 0.65;
          const wanderBias = (rand() - 0.5) * 0.04;

          return {
            edge,
            destination,
            edgeElevation,
            currentWaterDistance,
            destinationWaterDistance,
            uphillDelta,
            turnPenalty,
            confluenceBonus,
            outletBonus,
            score: edgeElevation + (distancePenalty * 0.85) + uphillPenalty + turnPenalty + confluenceBonus + outletBonus + wanderBias,
          };
        })
        .filter((candidate) => (
          !localPathEdges.has(getEdgeKey(candidate.edge))
          && !visitedVertices.has(candidate.destination.id)
        ))
        .sort((a, b) => a.score - b.score);

      const next = candidates[0];
      if (!next) break;

      const canDescend = candidates.some((candidate) => (
        candidate.edgeElevation <= currentHeight
        || candidate.destinationWaterDistance < currentWaterDistance
      ));
      const flatlandTrap = getTouchingSamples(cursor, samples).every((sample) => (
        isFlatlandSample(sample) || isWaterTerrain(sample.baseTerrain)
      ));

      if (
        !canDescend
        || (
          flatlandTrap
          && next.uphillDelta > 0.025
          && next.destinationWaterDistance >= currentWaterDistance
        )
      ) {
        if (!convertBasinTrapToLake(cursor, samples)) {
          break;
        }
        waterDistances = buildNearestCoastDistanceField(samples, wrapOptions);
        terminationType = "lake";
        terminationHexId = getRepresentativeHexIdForVertex(cursor, samples, "lake");
        reachedTermination = true;
        break;
      }

      const edgeKey = getEdgeKey(next.edge);
      localPathEdges.add(edgeKey);
      localPathSequence.push({
        edge: next.edge,
        fromVertexId: cursor.id,
        toVertexId: next.destination.id,
        stepIndex: localPathSequence.length,
      });
      previousVertex = cursor;
      cursor = next.destination;

      if (visitedVertices.has(cursor.id)) {
        break;
      }

      visitedVertices.add(cursor.id);

      const lateTermination = resolveRiverTerminationType(cursor, samples, edgesByHex, localPathEdges);
      if (lateTermination) {
        terminationType = lateTermination;
        terminationHexId = getRepresentativeHexIdForVertex(cursor, samples, lateTermination);
        reachedTermination = true;
        break;
      }
    }

    if (!reachedTermination) {
      continue;
    }

    if (localPathSequence.length < minimumRiverEdges || !terminationType || !terminationHexId) {
      continue;
    }

    for (const segment of localPathSequence) {
      const ownerEdges = edgesByHex[segment.edge.ownerHexId] ?? createHexEdges();
      edgesByHex[segment.edge.ownerHexId] = {
        ...ownerEdges,
        [segment.edge.edge]: "river",
      };
    }

    paths.push({
      sourceHexId: source.anchor.hexId,
      sourceVertexId: source.vertex.id,
      sourceRainfallScore: source.rainfallScore,
      edgeCount: localPathSequence.length,
      termination: terminationType,
      terminationHexId,
      segments: [...localPathSequence],
    });
  }

  return {
    edgesByHex,
    paths,
  };
}

export function runHydrologyPass(
  draft: HydrologyWorldgenDraft,
): HydrologyWorldgenDraft {
  const sampledTiles = { ...(draft.sampledTiles ?? {}) };
  const riverGeneration = generateRiverEdges(sampledTiles, draft.width, draft.height, draft.options);

  return {
    ...draft,
    sampledTiles,
    riverGeneration,
  };
}

export function runCliffPass(
  draft: HydrologyWorldgenDraft,
): HydrologyWorldgenDraft {
  if (!draft.riverGeneration || !draft.sampledTiles) {
    return draft;
  }

  applyCliffEdges(
    draft.sampledTiles,
    draft.riverGeneration.edgesByHex,
    draft.width,
    draft.height,
    draft.options.isWrapped,
  );

  return draft;
}

export function runFloodplainPass(
  draft: HydrologyWorldgenDraft,
): HydrologyWorldgenDraft {
  if (!draft.sampledTiles || !draft.riverGeneration) {
    return draft;
  }

  return {
    ...draft,
    floodplainHexIds: resolveFloodplainHexes(
      draft.sampledTiles,
      draft.riverGeneration.edgesByHex,
      draft.riverGeneration.paths,
      draft.width,
      draft.height,
      draft.options.seed,
      draft.options.isWrapped,
    ),
  };
}
