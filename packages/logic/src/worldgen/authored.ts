import type {
  HexId,
  Tile,
  WorldgenSettings,
} from "@civ/types";
import {
  clampUnit,
  resolveTileElevation,
} from "@civ/math";
import {
  hasRiverEdge,
  isHillRelief,
  isMountainRelief,
  isWaterTerrain,
  resolveTileRelief,
} from "@civ/types";
import { buildWorldgenAnalysis } from "./analysis";
import { buildWorldgenSpawnAnalysis } from "./spawn";
import {
  DEFAULT_WORLDGEN_SETTINGS,
  resolveWorldgenSettings,
  shapeLatitudeForClimate,
} from "./settings";
import {
  cloneWorldgenMap,
  cloneWorldgenRiverPaths,
  cloneWorldgenTileSamples,
} from "./draft";
import type {
  AuthoredWorldSnapshotInput,
  GeneratedWorldSnapshot,
  WorldgenStageName,
  WorldgenStageSnapshot,
  WorldgenSynthesisResult,
  WorldgenTileSample,
} from "./types";

const BASE_TEMPERATURE_BY_TERRAIN: Record<string, number> = {
  plains: 0.54,
  grassland: 0.58,
  tundra: 0.22,
  desert: 0.74,
  coast: 0.5,
  ocean: 0.46,
  lake: 0.44,
  snow: 0.08,
};

const BASE_MOISTURE_BY_TERRAIN: Record<string, number> = {
  plains: 0.46,
  grassland: 0.58,
  tundra: 0.32,
  desert: 0.14,
  coast: 0.72,
  ocean: 0.9,
  lake: 0.76,
  snow: 0.2,
};

const BASE_TECTONIC_BY_TERRAIN: Record<string, number> = {
  plains: 0.24,
  grassland: 0.22,
  tundra: 0.28,
  desert: 0.2,
  coast: 0.12,
  ocean: 0.1,
  lake: 0.14,
  snow: 0.24,
};

function deriveAuthoredWorldgenSample(
  tile: Tile,
  height: number,
  worldgen: Required<WorldgenSettings>,
): WorldgenTileSample {
  const relief = resolveTileRelief(tile);
  const feature = tile.feature === "hills" || tile.feature === "mountains"
    ? "none"
    : tile.feature;
  const elevation = resolveTileElevation(tile.baseTerrain, feature, tile.elevation, relief);
  const latitude = shapeLatitudeForClimate(
    Math.abs(((tile.coord.r / Math.max(height - 1, 1)) - 0.5) * 2),
    worldgen.equatorThickness,
  );
  const riverBonus = hasRiverEdge(tile.edges) ? 0.14 : 0;
  const temperatureBias = (
    tile.feature === "ice" ? -0.2 : 0
  ) + (
    tile.feature === "rainforest" ? 0.08 : 0
  ) + (
    tile.feature === "marsh" ? -0.04 : 0
  );
  const moistureBias = (
    tile.feature === "rainforest" ? 0.14 : 0
  ) + (
    tile.feature === "marsh" ? 0.12 : 0
  ) + (
    tile.feature === "floodplains" ? 0.18 : 0
  ) + (
    tile.feature === "oasis" ? 0.14 : 0
  );
  const baseTemperature = BASE_TEMPERATURE_BY_TERRAIN[tile.baseTerrain] ?? 0.5;
  const baseMoisture = BASE_MOISTURE_BY_TERRAIN[tile.baseTerrain] ?? 0.45;
  const tectonicPressure = BASE_TECTONIC_BY_TERRAIN[tile.baseTerrain] ?? 0.22;

  return {
    hexId: tile.hex_id,
    coord: tile.coord,
    heightValue: elevation,
    mountainSignal: clampUnit(
      (feature === "volcano" ? 0.98 : 0)
      + (isMountainRelief(tile) ? 0.92 : 0)
      + (isHillRelief(tile) ? 0.7 : 0)
      + (elevation * 0.5),
    ),
    tectonicPressure: clampUnit(
      tectonicPressure
      + (feature === "volcano" ? 0.5 : 0)
      + (isMountainRelief(tile) ? 0.24 : 0)
      + (isHillRelief(tile) ? 0.12 : 0),
    ),
    volcanicSignal: clampUnit(
      (feature === "volcano" ? 0.99 : 0)
      + (feature === "geothermal_fissure" ? 0.82 : 0)
      + (feature === "volcanic_soil" ? 0.58 : 0)
      + (isHillRelief(tile) ? 0.24 : 0),
    ),
    temperature: clampUnit(
      baseTemperature
      - (latitude * 0.24)
      + temperatureBias
      - (isMountainRelief(tile) ? 0.12 : 0)
      - (feature === "volcano" ? 0.08 : 0),
    ),
    moisture: clampUnit(
      baseMoisture
      + riverBonus
      + moistureBias
      + (feature === "woods" ? 0.06 : 0)
      - (isWaterTerrain(tile.baseTerrain) ? 0 : Math.max(0, (elevation - 0.55) * 0.12)),
    ),
    baseTerrain: tile.baseTerrain,
    provisionalRelief: relief,
    provisionalFeature: feature,
  };
}

export function buildAuthoredWorldgenSamples(
  map: Record<HexId, Tile>,
  _width: number,
  height: number,
  worldgen: Required<WorldgenSettings>,
): Record<HexId, WorldgenTileSample> {
  return Object.fromEntries(
    Object.entries(map).map(([hexId, tile]) => [
      hexId,
      deriveAuthoredWorldgenSample(tile, height, worldgen),
    ]),
  ) as Record<HexId, WorldgenTileSample>;
}

function buildAuthoredStageSnapshots(
  captureStages: readonly WorldgenStageName[] | undefined,
  snapshot: Pick<WorldgenSynthesisResult, "width" | "height" | "worldgen" | "sampledTiles" | "map" | "riverPaths">,
): readonly WorldgenStageSnapshot[] | undefined {
  if (!captureStages?.length) {
    return undefined;
  }

  if (!captureStages.includes("assembly")) {
    return undefined;
  }

  return [{
    stage: "assembly",
    width: snapshot.width,
    height: snapshot.height,
    worldgen: snapshot.worldgen,
    sampledTiles: cloneWorldgenTileSamples(snapshot.sampledTiles),
    map: cloneWorldgenMap(snapshot.map),
    riverPaths: cloneWorldgenRiverPaths(snapshot.riverPaths),
  }];
}

export function generateAuthoredWorldSnapshot(
  input: AuthoredWorldSnapshotInput,
): GeneratedWorldSnapshot {
  const width = input.width;
  const height = input.height;
  const worldgen = resolveWorldgenSettings({
    ...DEFAULT_WORLDGEN_SETTINGS,
    ...(input.worldgen ?? {}),
    mapSize: input.worldgen?.mapSize ?? Math.max(width, height),
  });
  const sampledTiles = input.sampledTiles
    ? cloneWorldgenTileSamples(input.sampledTiles)
    : buildAuthoredWorldgenSamples(input.map, width, height, worldgen);
  const synthesisBase = {
    width,
    height,
    worldgen,
    sampledTiles,
    map: cloneWorldgenMap(input.map),
    riverPaths: [],
  } satisfies Pick<WorldgenSynthesisResult, "width" | "height" | "worldgen" | "sampledTiles" | "map" | "riverPaths">;
  const stages = buildAuthoredStageSnapshots(input.captureStages, synthesisBase);
  const synthesis: WorldgenSynthesisResult = {
    ...synthesisBase,
    ...(stages ? { stages } : {}),
  };
  const analysis = buildWorldgenAnalysis(synthesis);
  const spawnAnalysis = buildWorldgenSpawnAnalysis(synthesis);

  return {
    ...synthesis,
    debug: analysis.debug,
    summary: analysis.summary,
    spawnScores: spawnAnalysis.spawnScores,
    spawnRecommendations: spawnAnalysis.spawnRecommendations,
  };
}

export const buildAuthoredWorldSnapshot = generateAuthoredWorldSnapshot;
