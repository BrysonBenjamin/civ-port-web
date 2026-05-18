/**
 * @module InitialState
 * @description Default game start state factory for the headless logic package.
 */

import type { HexId, Tile } from "../types";
import { hexKey } from "../types";
import { BASE_YIELDS, FEATURE_YIELD_BONUS } from "../constants";
import { buildWorldgenAnalysis } from "../worldgen/analysis";
import { buildWorldgenSpawnAnalysis } from "../worldgen/spawn";
import {
  resolveWorldgenSettings,
  shapeLatitudeForClimate,
} from "../worldgen/settings";
import {
  cloneWorldgenMap,
  cloneWorldgenTileSamples,
  cloneWorldgenRiverPaths,
  createWorldgenDraftBuffers,
  materializeWorldgenTileSamples,
} from "../worldgen/draft";
import { deriveWorldgenSubstreamSeed } from "../worldgen/random";
import { WORLDGEN_SUBSTREAM } from "../worldgen/substreams";
import {
  runCliffPass as runHydrologyCliffPass,
  runFloodplainPass as runHydrologyFloodplainPass,
  runHydrologyPass as runHydrologyModulePass,
  runInlandLakePass as runHydrologyLakePass,
} from "../worldgen/hydrology";
import { validateTileSnapshot } from "../utils/terrainValidation";
import {
  clampUnit,
  createPerlinNoise2D,
  encodeFeatureType,
  encodeReliefType,
  encodeTerrainType,
  fractalNoise2D,
} from "@civ/math";
import {
  createHexEdges,
  hasRiverEdge,
  isWaterTerrain,
  type HexEdgeMap,
  type ReliefType,
  type TerrainFeature,
  type WorldgenSettings,
} from "@civ/types";
import {
  resolveWorldgenComposition,
  sampleResolvedWorldgenCompositionWeights,
} from "../worldgen/blend";
import type {
  GeneratedTileSample,
  ResolvedTileData,
  RiverGenerationResult,
} from "../worldgen/internalTypes";
import {
  getInBoundsNeighbours,
} from "../worldgen/mapHelpers";
import {
  combineYields,
  resolveGeneratedElevation,
  placeGeneratedResources,
} from "../worldgen/resources";
import { applyShallowCoastlines, applyCoastalMoisture } from "../worldgen/coastal";
import {
  sampleLandmassField,
} from "../worldgen/landmass";
import {
  COAST_HEIGHT_THRESHOLD,
  HILLS_SIGNAL_THRESHOLD,
  MOUNTAIN_SIGNAL_THRESHOLD,
  resolveBaseTerrain,
  resolveProvisionalRelief,
  resolveProvisionalFeature,
} from "../worldgen/terrain";
import type {
  GeneratedWorldSnapshot,
  WorldgenSynthesisResult,
  WorldgenStageName,
  WorldgenStageSnapshot,
  WorldgenCaptureRequest,
} from "../worldgen/types";

function generateTileSamples(
  width: number,
  height: number,
  options: Required<WorldgenSettings>,
): Record<HexId, GeneratedTileSample> {
  const draft = createWorldgenDraftBuffers(width, height, options);
  const reliefNoise = createPerlinNoise2D(
    deriveWorldgenSubstreamSeed(options.seed, WORLDGEN_SUBSTREAM.LANDMASS_RELIEF),
  );
  const moistureNoise = createPerlinNoise2D(
    deriveWorldgenSubstreamSeed(options.seed, WORLDGEN_SUBSTREAM.CLIMATE_MOISTURE),
  );
  const temperatureNoise = createPerlinNoise2D(
    deriveWorldgenSubstreamSeed(options.seed, WORLDGEN_SUBSTREAM.CLIMATE_TEMPERATURE),
  );
  const volcanicNoise = createPerlinNoise2D(
    deriveWorldgenSubstreamSeed(options.seed, WORLDGEN_SUBSTREAM.LANDMASS_VOLCANIC),
  );
  const ridgeNoise = createPerlinNoise2D(
    deriveWorldgenSubstreamSeed(options.seed, WORLDGEN_SUBSTREAM.LANDMASS_RIDGE),
  );

  const composition = resolveWorldgenComposition(width, height, options);

  for (let column = 0; column < width; column++) {
    for (let r = 0; r < height; r++) {
      const index = (r * width) + column;
      const nx = width <= 1 ? 0.5 : column / (width - 1);
      const ny = height <= 1 ? 0.5 : r / (height - 1);
      const weights = sampleResolvedWorldgenCompositionWeights(composition, nx, ny);
      let heightValue = 0;
      let tectonicPressure = 0;
      let dominantMapType = composition.zones[0]?.mapType ?? options.mapType;
      let dominantWeight = Number.NEGATIVE_INFINITY;

      for (let zoneIndex = 0; zoneIndex < composition.zones.length; zoneIndex++) {
        const zone = composition.zones[zoneIndex]!;
        const zoneWeight = weights[zoneIndex] ?? 0;
        if (zoneWeight > dominantWeight) {
          dominantWeight = zoneWeight;
          dominantMapType = zone.mapType;
        }

        const landmass = sampleLandmassField(
          column,
          r,
          width,
          height,
          zone.mapType,
          zone.macroNoise,
          zone.plates,
          options.mountainUpliftFalloff,
        );
        heightValue += landmass.heightValue * zoneWeight;
        tectonicPressure += landmass.tectonicPressure * zoneWeight;
      }

      const composedLandmass = { heightValue, tectonicPressure };
      const relief = fractalNoise2D(reliefNoise, column - 17.2, r + 9.8, {
        octaves: 4,
        frequency: 0.12,
        lacunarity: 2.15,
        gain: 0.56,
      });
      const ridgeField = fractalNoise2D(ridgeNoise, column + 31.4, r - 12.6, {
        octaves: 3,
        frequency: 0.09,
        lacunarity: 2.08,
        gain: 0.54,
      });
      const ridgeBand = clampUnit(1 - Math.abs((ridgeField * 2) - 1));
      const upliftBias = clampUnit(
        (composedLandmass.heightValue - COAST_HEIGHT_THRESHOLD) / (1 - COAST_HEIGHT_THRESHOLD),
      );
      const ridgeBoost = dominantMapType === "pangaea" ? 0.28 : 0.24;
      const pressureBoost = dominantMapType === "pangaea" ? 0.24 : 0.2;
      const tectonicBoost = Math.pow(composedLandmass.tectonicPressure, options.mountainUpliftFalloff);
      const mountainSignal = clampUnit(
        (relief * (1 + (tectonicBoost * 1.8)))
        + (tectonicBoost * pressureBoost)
        + (ridgeBand * ridgeBoost * upliftBias),
      );

      const latitude = shapeLatitudeForClimate(
        Math.abs(((r / Math.max(height - 1, 1)) - 0.5) * 2),
        options.equatorThickness,
      );
      const temperatureNoiseValue = fractalNoise2D(temperatureNoise, column + 2.4, r - 4.2, {
        octaves: 2,
        frequency: 0.11,
        lacunarity: 2,
        gain: 0.55,
      });
      const temperature = clampUnit(
        1 - latitude - (Math.max(0, mountainSignal - HILLS_SIGNAL_THRESHOLD) * 0.18)
        + ((temperatureNoiseValue - 0.5) * 0.18),
      );
      const moisture = fractalNoise2D(moistureNoise, column - 6.7, r + 15.1, {
        octaves: 4,
        frequency: 0.1,
        lacunarity: 2.05,
        gain: 0.58,
      });
      const volcanicSignal = fractalNoise2D(volcanicNoise, column + 18.2, r + 21.6, {
        octaves: 3,
        frequency: 0.16,
        lacunarity: 2.2,
        gain: 0.52,
      });
      const baseTerrain = resolveBaseTerrain(composedLandmass.heightValue, temperature, moisture);
      const provisionalRelief = resolveProvisionalRelief(
        baseTerrain,
        mountainSignal,
      );
      const provisionalFeature = resolveProvisionalFeature(
        baseTerrain,
        provisionalRelief,
        composedLandmass.tectonicPressure,
        volcanicSignal,
        temperature,
        moisture,
        options.rainforestDensity,
        options.tropicalRainforestBias,
      );

      draft.heightValue[index] = composedLandmass.heightValue;
      draft.mountainSignal[index] = mountainSignal;
      draft.tectonicPressure[index] = composedLandmass.tectonicPressure;
      draft.volcanicSignal[index] = volcanicSignal;
      draft.temperature[index] = temperature;
      draft.moisture[index] = moisture;
      draft.terrainType[index] = encodeTerrainType(baseTerrain);
      draft.reliefType[index] = encodeReliefType(provisionalRelief);
      draft.featureType[index] = encodeFeatureType(provisionalFeature);

    }
  }

  return redistributeUplands(materializeWorldgenTileSamples(draft), width, height, options);
}

function redistributeUplands(
  samples: Record<HexId, GeneratedTileSample>,
  width: number,
  height: number,
  options: Required<WorldgenSettings>,
): Record<HexId, GeneratedTileSample> {
  const adjusted: Record<HexId, GeneratedTileSample> = {};

  for (const sample of Object.values(samples)) {
    if (isWaterTerrain(sample.baseTerrain)) {
      adjusted[sample.hexId] = sample;
      continue;
    }

    const neighbors = getInBoundsNeighbours(sample.coord, width, height, options.isWrapped)
      .map((neighbor) => samples[hexKey(neighbor)])
      .filter((neighbor): neighbor is GeneratedTileSample => Boolean(neighbor));
    const mountainNeighbors = neighbors.filter(
      (neighbor) => neighbor.provisionalRelief === "mountains",
    );
    const hillNeighbors = neighbors.filter((neighbor) => neighbor.provisionalRelief === "hills");
    let provisionalRelief = sample.provisionalRelief;
    let provisionalFeature = sample.provisionalFeature;

    if (sample.provisionalRelief === "mountains") {
      const strongerMountainNeighbors = mountainNeighbors.filter((neighbor) => (
        neighbor.mountainSignal > sample.mountainSignal + 0.015
        || (
          Math.abs(neighbor.mountainSignal - sample.mountainSignal) <= 0.015
          && neighbor.hexId.localeCompare(sample.hexId) < 0
        )
      )).length;

      if (
        mountainNeighbors.length >= 3
        && strongerMountainNeighbors >= 2
        && sample.mountainSignal < MOUNTAIN_SIGNAL_THRESHOLD + 0.14
      ) {
        provisionalRelief = "hills";
        if (provisionalFeature === "volcano") {
          provisionalFeature = "none";
        }
      }
    } else if (
      sample.provisionalRelief === "flat"
      && mountainNeighbors.length >= 1
      && hillNeighbors.length >= 1
      && sample.mountainSignal > HILLS_SIGNAL_THRESHOLD - 0.05
      && sample.tectonicPressure > 0.28
    ) {
      provisionalRelief = "hills";
    }

    adjusted[sample.hexId] = {
      ...sample,
      provisionalRelief,
      provisionalFeature,
    };
  }

  return adjusted;
}

function resolveFinalFeature(
  sample: GeneratedTileSample,
  edges: HexEdgeMap,
  floodplainHexIds: ReadonlySet<HexId>,
): TerrainFeature {
  if (sample.baseTerrain === "ocean") {
    return sample.temperature < 0.12 ? "ice" : "none";
  }

  if (sample.baseTerrain === "coast") {
    if (sample.temperature < 0.14) return "ice";
    return (sample.temperature > 0.58 && sample.moisture > 0.62) ? "reef" : "none";
  }

  if (sample.baseTerrain === "lake") {
    return sample.temperature < 0.14 ? "ice" : "none";
  }

  if (sample.provisionalFeature === "volcano") {
    return "volcano";
  }

  if (floodplainHexIds.has(sample.hexId)) {
    return "floodplains";
  }

  const hasRiver = hasRiverEdge(edges);
  if (sample.baseTerrain === "desert" && sample.moisture > 0.55 && !hasRiver) {
    return "oasis";
  }

  if (sample.provisionalFeature === "geothermal_fissure") {
    return "geothermal_fissure";
  }

  return sample.provisionalFeature;
}

function resolveFinalRelief(
  sample: GeneratedTileSample,
): ReliefType {
  return sample.provisionalRelief;
}

interface WorldgenSynthesisDraft {
  readonly width: number;
  readonly height: number;
  readonly options: Required<WorldgenSettings>;
  readonly sampledTiles?: Record<HexId, GeneratedTileSample>;
  readonly riverGeneration?: RiverGenerationResult;
  readonly floodplainHexIds?: Set<HexId>;
  readonly map?: Record<HexId, Tile>;
}

function runSampleTilesPass(draft: WorldgenSynthesisDraft): WorldgenSynthesisDraft {
  return {
    ...draft,
    sampledTiles: generateTileSamples(draft.width, draft.height, draft.options),
  };
}

function runShallowCoastPass(draft: WorldgenSynthesisDraft): WorldgenSynthesisDraft {
  const sampledTiles = applyShallowCoastlines(
    draft.sampledTiles ?? {},
    draft.width,
    draft.height,
    draft.options.isWrapped,
  );

  return {
    ...draft,
    sampledTiles,
  };
}

function runCoastalMoisturePass(draft: WorldgenSynthesisDraft): WorldgenSynthesisDraft {
  const sampledTiles = applyCoastalMoisture(
    draft.sampledTiles ?? {},
    draft.width,
    draft.height,
    draft.options.isWrapped,
    draft.options.rainforestDensity,
    draft.options.tropicalRainforestBias,
  );

  return {
    ...draft,
    sampledTiles,
  };
}

function runMapResolutionPass(draft: WorldgenSynthesisDraft): WorldgenSynthesisDraft {
  if (!draft.sampledTiles || !draft.riverGeneration || !draft.floodplainHexIds) {
    return draft;
  }

  const resolvedDetailsByHex: Record<HexId, ResolvedTileData> = {};
  const provisionalMap = Object.values(draft.sampledTiles).reduce<Record<HexId, Tile>>((map, sample) => {
    const edges = draft.riverGeneration?.edgesByHex[sample.hexId] ?? createHexEdges();
    const relief = resolveFinalRelief(sample);
    const feature = resolveFinalFeature(sample, edges, draft.floodplainHexIds ?? new Set<HexId>());
    const elevation = resolveGeneratedElevation(sample, feature, relief);
    const validation = validateTileSnapshot({
      baseTerrain: sample.baseTerrain,
      relief,
      elevation,
      feature,
      edges,
    });
    const resolvedFeature = validation.isValid ? feature : "none";
    const resolvedElevation = validation.isValid
      ? elevation
      : resolveGeneratedElevation(sample, "none", relief);

    resolvedDetailsByHex[sample.hexId] = {
      sample,
      relief,
      feature: resolvedFeature,
      elevation: resolvedElevation,
      edges,
    };
    map[sample.hexId] = {
      hex_id: sample.hexId,
      coord: sample.coord,
      baseTerrain: sample.baseTerrain,
      relief,
      feature: resolvedFeature,
      elevation: resolvedElevation,
      edges,
      resource: null,
      yields: combineYields(
        BASE_YIELDS[sample.baseTerrain],
        FEATURE_YIELD_BONUS[resolvedFeature],
      ),
      ownerId: null,
      improvement: null,
      unitIds: [],
      cityId: null,
    };

    return map;
  }, {});

  const map = placeGeneratedResources(
    provisionalMap,
    resolvedDetailsByHex,
    draft.width,
    draft.height,
    draft.options.seed,
    draft.options.isWrapped,
  );

  return {
    ...draft,
    map,
  };
}

function captureWorldgenStage(
  capturedStages: WorldgenStageSnapshot[],
  captureRequest: WorldgenCaptureRequest,
  stage: WorldgenStageName,
  draft: WorldgenSynthesisDraft,
  worldgen: Required<WorldgenSettings>,
): void {
  if (!captureRequest.captureStages?.includes(stage)) {
    return;
  }

  capturedStages.push({
    stage,
    width: draft.width,
    height: draft.height,
    worldgen,
    sampledTiles: draft.sampledTiles ? cloneWorldgenTileSamples(draft.sampledTiles) : undefined,
    map: draft.map ? cloneWorldgenMap(draft.map) : undefined,
    riverPaths: draft.riverGeneration ? cloneWorldgenRiverPaths(draft.riverGeneration.paths) : undefined,
  });
}

export function generateWorldSynthesis(
  width: number,
  height: number,
  options: WorldgenSettings = {},
  capture: WorldgenCaptureRequest = {},
): WorldgenSynthesisResult {
  const resolvedOptions = resolveWorldgenSettings(options);
  const capturedStages: WorldgenStageSnapshot[] = [];
  let draft: WorldgenSynthesisDraft = {
    width,
    height,
    options: resolvedOptions,
  };

  draft = runSampleTilesPass(draft);
  draft = runHydrologyLakePass(draft);
  draft = runShallowCoastPass(draft);
  captureWorldgenStage(capturedStages, capture, "landmass", draft, resolvedOptions);
  draft = runCoastalMoisturePass(draft);
  captureWorldgenStage(capturedStages, capture, "climate", draft, resolvedOptions);
  draft = runHydrologyModulePass(draft);
  draft = runHydrologyCliffPass(draft);
  draft = runHydrologyFloodplainPass(draft);
  captureWorldgenStage(capturedStages, capture, "hydrology", draft, resolvedOptions);
  draft = runMapResolutionPass(draft);
  captureWorldgenStage(capturedStages, capture, "assembly", draft, resolvedOptions);

  return {
    width,
    height,
    worldgen: resolvedOptions,
    sampledTiles: draft.sampledTiles ?? {},
    map: draft.map ?? {},
    riverPaths: draft.riverGeneration?.paths ?? [],
    ...(capturedStages.length > 0 ? { stages: capturedStages } : {}),
  };
}

export function generateWorldSnapshot(
  width: number,
  height: number,
  options: WorldgenSettings = {},
  capture: WorldgenCaptureRequest = {},
): GeneratedWorldSnapshot {
  const synthesis = generateWorldSynthesis(width, height, options, capture);
  const analysis = buildWorldgenAnalysis(synthesis);
  const spawnAnalysis = buildWorldgenSpawnAnalysis(synthesis);

  return {
    width: synthesis.width,
    height: synthesis.height,
    worldgen: synthesis.worldgen,
    map: synthesis.map,
    debug: analysis.debug,
    summary: analysis.summary,
    riverPaths: synthesis.riverPaths,
    spawnScores: spawnAnalysis.spawnScores,
    spawnRecommendations: spawnAnalysis.spawnRecommendations,
    ...(synthesis.stages ? { stages: synthesis.stages } : {}),
  };
}

export function generateHexMap(
  width: number,
  height: number,
  options: WorldgenSettings = {},
): Record<HexId, Tile> {
  return generateWorldSynthesis(width, height, options).map;
}
