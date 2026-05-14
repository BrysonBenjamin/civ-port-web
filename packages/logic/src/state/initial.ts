/**
 * @module InitialState
 * @description Default game start state factory for the headless logic package.
 */

import type { HexId, Tile } from "../types";
import { hexKey } from "../types";
import { BASE_YIELDS, FEATURE_YIELD_BONUS } from "../constants";
import { buildWorldgenAnalysis } from "../worldgen/analysis";
import {
  DEFAULT_WORLDGEN_SETTINGS,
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
  encodeTerrainType,
  fractalNoise2D,
} from "@civ/math";
import {
  createHexEdges,
  hasRiverEdge,
  isWaterTerrain,
  type BaseTerrainType,
  type HexCoordinate,
  type HexEdgeMap,
  type MapGenerationType,
  type TerrainFeature,
  type ResourceType,
  type WorldgenSettings,
  type WorldgenZone,
  type WorldgenZoneWeightDescriptor,
} from "@civ/types";
import {
  estimateZoneEffectiveArea,
  sampleZoneWeights,
} from "../worldgen/blend";
import type {
  GeneratedTileSample,
  ResolvedTileData,
  RiverGenerationResult,
} from "../worldgen/internalTypes";
import {
  getColumnIndex,
  getInBoundsNeighbours,
  countEdgeType,
} from "../worldgen/mapHelpers";
import {
  combineYields,
  resolveGeneratedElevation,
  placeGeneratedResources,
} from "../worldgen/resources";
import { applyShallowCoastlines, applyCoastalMoisture } from "../worldgen/coastal";
import {
  type Plate,
  buildContinentalPlates,
  deriveSecondaryEffectiveArea,
  resolveLandmassBlendWeight,
  sampleLandmassField,
} from "../worldgen/landmass";
import {
  OCEAN_HEIGHT_THRESHOLD,
  COAST_HEIGHT_THRESHOLD,
  HILLS_SIGNAL_THRESHOLD,
  MOUNTAIN_SIGNAL_THRESHOLD,
  resolveBaseTerrain,
  resolveProvisionalFeature,
} from "../worldgen/terrain";
import type {
  GeneratedRiverPath,
  GeneratedWorldSnapshot,
  WorldgenDebugTile,
  WorldgenSummary,
  WorldgenSynthesisResult,
  WorldgenStageName,
  WorldgenStageSnapshot,
  WorldgenCaptureRequest,
} from "../worldgen/types";

function countLandClusters(
  map: Record<HexId, Tile>,
  width: number,
  height: number,
  isWrapped: boolean,
): number {
  const unvisited = new Set(
    Object.values(map)
      .filter((tile) => !isWaterTerrain(tile.baseTerrain))
      .map((tile) => tile.hex_id),
  );
  let clusters = 0;

  while (unvisited.size > 0) {
    const [startHexId] = unvisited;
    const startTile = map[startHexId];
    if (!startTile) {
      unvisited.delete(startHexId);
      continue;
    }

    const queue: HexCoordinate[] = [startTile.coord];
    unvisited.delete(startHexId);
    clusters += 1;

    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const neighbor of getInBoundsNeighbours(current, width, height, isWrapped)) {
        const neighborHexId = hexKey(neighbor);
        if (!unvisited.has(neighborHexId)) continue;

        const neighborTile = map[neighborHexId];
        if (!neighborTile || isWaterTerrain(neighborTile.baseTerrain)) continue;
        unvisited.delete(neighborHexId);
        queue.push(neighbor);
      }
    }
  }

  return clusters;
}

function buildWorldgenSummary(
  map: Record<HexId, Tile>,
  debug: Record<HexId, WorldgenDebugTile>,
  riverPaths: readonly GeneratedRiverPath[],
  width: number,
  height: number,
  isWrapped: boolean,
): WorldgenSummary {
  const terrainCounts: Record<BaseTerrainType, number> = {
    plains: 0,
    grassland: 0,
    tundra: 0,
    desert: 0,
    coast: 0,
    ocean: 0,
    lake: 0,
    snow: 0,
  };
  const featureCounts: Partial<Record<TerrainFeature, number>> = {};
  const resourceCounts: Partial<Record<ResourceType, number>> = {};
  const tileCount = Object.keys(map).length;
  let landTiles = 0;
  let coastTiles = 0;
  let oceanTiles = 0;
  let lakeTiles = 0;
  let riverEdges = 0;
  let riverWaterTerminations = 0;
  let riverConfluenceTerminations = 0;
  let riverOutletTerminations = 0;
  let riverLakeTerminations = 0;
  let cliffEdges = 0;
  let centerTiles = 0;
  let centerLandTiles = 0;
  let edgeTiles = 0;
  let edgeWaterTiles = 0;
  let warmLandTiles = 0;
  let coldLandTiles = 0;
  let dryLandTiles = 0;
  let wetLandTiles = 0;
  let temperatureTotal = 0;
  let moistureTotal = 0;
  let tectonicTotal = 0;

  for (const tile of Object.values(map)) {
    const tileDebug = debug[tile.hex_id];
    terrainCounts[tile.baseTerrain] += 1;
    featureCounts[tile.feature] = (featureCounts[tile.feature] ?? 0) + 1;
    riverEdges += countEdgeType(createHexEdges(tile.edges), "river");
    cliffEdges += countEdgeType(createHexEdges(tile.edges), "cliff");

    if (tile.resource) {
      resourceCounts[tile.resource] = (resourceCounts[tile.resource] ?? 0) + 1;
    }

    const columnIndex = getColumnIndex(tile.coord);
    const isEdgeTile = (
      columnIndex <= 1
      || columnIndex >= width - 2
      || tile.coord.r <= 1
      || tile.coord.r >= height - 2
    );
    if (isEdgeTile) {
      edgeTiles += 1;
      if (isWaterTerrain(tile.baseTerrain)) edgeWaterTiles += 1;
    }

    const isCenterTile = (
      columnIndex >= Math.floor(width * 0.25)
      && columnIndex <= Math.ceil(width * 0.75)
      && tile.coord.r >= Math.floor(height * 0.25)
      && tile.coord.r <= Math.ceil(height * 0.75)
    );
    if (isCenterTile) {
      centerTiles += 1;
      if (!isWaterTerrain(tile.baseTerrain)) centerLandTiles += 1;
    }

    if (tile.baseTerrain === "coast") {
      coastTiles += 1;
      continue;
    }

    if (tile.baseTerrain === "ocean") {
      oceanTiles += 1;
      continue;
    }

    if (tile.baseTerrain === "lake") {
      lakeTiles += 1;
      continue;
    }

    landTiles += 1;
    if (tileDebug.temperature > 0.64) warmLandTiles += 1;
    if (tileDebug.temperature < 0.28) coldLandTiles += 1;
    if (tileDebug.moisture < 0.42) dryLandTiles += 1;
    if (tileDebug.moisture > 0.62) wetLandTiles += 1;
    temperatureTotal += tileDebug.temperature;
    moistureTotal += tileDebug.moisture;
    tectonicTotal += tileDebug.tectonicPressure;
  }

  const waterTiles = coastTiles + oceanTiles + lakeTiles;
  const landDenominator = Math.max(landTiles, 1);
  const totalRiverLength = riverPaths.reduce((sum, path) => sum + path.edgeCount, 0);

  for (const path of riverPaths) {
    if (path.termination === "water") riverWaterTerminations += 1;
    if (path.termination === "confluence") riverConfluenceTerminations += 1;
    if (path.termination === "outlet") riverOutletTerminations += 1;
    if (path.termination === "lake") riverLakeTerminations += 1;
  }

  return {
    tileCount,
    landTiles,
    waterTiles,
    landRatio: landTiles / Math.max(tileCount, 1),
    coastTiles,
    oceanTiles,
    lakeTiles,
    riverEdges,
    riverSources: riverPaths.length,
    averageRiverLength: totalRiverLength / Math.max(riverPaths.length, 1),
    riverWaterTerminations,
    riverConfluenceTerminations,
    riverOutletTerminations,
    riverLakeTerminations,
    cliffEdges,
    landClusters: countLandClusters(map, width, height, isWrapped),
    centerLandRatio: centerLandTiles / Math.max(centerTiles, 1),
    edgeWaterRatio: edgeWaterTiles / Math.max(edgeTiles, 1),
    warmLandTiles,
    coldLandTiles,
    dryLandTiles,
    wetLandTiles,
    averageTemperature: temperatureTotal / landDenominator,
    averageMoisture: moistureTotal / landDenominator,
    averageTectonicPressure: tectonicTotal / landDenominator,
    terrainCounts,
    featureCounts,
    resourceCounts,
  };
}

function generateTileSamples(
  width: number,
  height: number,
  options: Required<WorldgenSettings>,
): Record<HexId, GeneratedTileSample> {
  const draft = createWorldgenDraftBuffers(width, height, options);
  const reliefNoise = createPerlinNoise2D(deriveWorldgenSubstreamSeed(options.seed, "landmass:relief"));
  const moistureNoise = createPerlinNoise2D(deriveWorldgenSubstreamSeed(options.seed, "climate:moisture"));
  const temperatureNoise = createPerlinNoise2D(deriveWorldgenSubstreamSeed(options.seed, "climate:temperature"));
  const volcanicNoise = createPerlinNoise2D(deriveWorldgenSubstreamSeed(options.seed, "landmass:volcanic"));
  const ridgeNoise = createPerlinNoise2D(deriveWorldgenSubstreamSeed(options.seed, "landmass:ridge"));

  // --- Zone-based landmass blending (T-L112) ---
  // When options.zones is non-empty, use the zone system. Otherwise use the legacy
  // two-type blend path to preserve exact numeric output for all existing recipes.
  const useZonePath = options.zones.length > 0;

  interface ResolvedWorldgenZone {
    readonly mapType: MapGenerationType;
    readonly weight: WorldgenZoneWeightDescriptor;
    readonly macroNoise: ReturnType<typeof createPerlinNoise2D>;
    readonly plates: readonly Plate[];
  }

  let resolvedZones: readonly ResolvedWorldgenZone[] = [];

  if (useZonePath) {
    resolvedZones = options.zones.map((zone: WorldgenZone, index: number) => {
      const zoneSeed = deriveWorldgenSubstreamSeed(options.seed, `landmass:zone${index}`);
      const zoneNoise = createPerlinNoise2D(deriveWorldgenSubstreamSeed(zoneSeed, "landmass:macro"));
      const usesPlates = zone.mapType === "continents" || zone.mapType === "small-continents";
      const effectiveArea = estimateZoneEffectiveArea(zone.weight);
      const zonePlates = usesPlates
        ? buildContinentalPlates(zoneSeed, width, height, options.tectonicPlateDensity, zone.mapType, effectiveArea)
        : [];
      return { mapType: zone.mapType, weight: zone.weight, macroNoise: zoneNoise, plates: zonePlates };
    });
  }

  // Legacy path setup (unchanged from pre-T-L112 for backward compat)
  const macroNoise = useZonePath
    ? createPerlinNoise2D(deriveWorldgenSubstreamSeed(options.seed, "landmass:macro"))
    : createPerlinNoise2D(deriveWorldgenSubstreamSeed(options.seed, "landmass:macro"));
  const secondarySeed = deriveWorldgenSubstreamSeed(options.seed, "landmass:secondary");
  const secondaryMacroNoise = createPerlinNoise2D(deriveWorldgenSubstreamSeed(options.seed, "landmass:macro:secondary"));

  const legacyPrimaryNeedsPlates = options.mapType === "continents" || options.mapType === "small-continents";
  const plates = legacyPrimaryNeedsPlates
    ? buildContinentalPlates(options.seed, width, height, options.tectonicPlateDensity, options.mapType)
    : [];

  const legacySecondaryNeedsPlates = options.secondaryMapType === "continents" || options.secondaryMapType === "small-continents";
  const secondaryPlates = legacySecondaryNeedsPlates
    ? buildContinentalPlates(secondarySeed, width, height, options.tectonicPlateDensity, options.secondaryMapType, deriveSecondaryEffectiveArea(options))
    : [];

  for (let column = 0; column < width; column++) {
    for (let r = 0; r < height; r++) {
      const index = (r * width) + column;
      const coord = draft.coords[index]!;
      const hexId = hexKey(coord);

      let composedLandmass: { heightValue: number; tectonicPressure: number };

      if (useZonePath) {
        const nx = width <= 1 ? 0.5 : column / (width - 1);
        const ny = height <= 1 ? 0.5 : r / (height - 1);
        const weights = sampleZoneWeights(nx, ny, resolvedZones.map((z) => z.weight));
        let heightValue = 0;
        let tectonicPressure = 0;
        for (let zi = 0; zi < resolvedZones.length; zi++) {
          const zone = resolvedZones[zi]!;
          const lm = sampleLandmassField(
            column, r, width, height,
            zone.mapType, zone.macroNoise, zone.plates,
            options.mountainUpliftFalloff,
          );
          heightValue += lm.heightValue * weights[zi]!;
          tectonicPressure += lm.tectonicPressure * weights[zi]!;
        }
        composedLandmass = { heightValue, tectonicPressure };
      } else {
        const landmass = sampleLandmassField(
          column, r, width, height,
          options.mapType, macroNoise, plates,
          options.mountainUpliftFalloff,
        );
        const landmassBlendWeight = resolveLandmassBlendWeight(column, r, width, height, options);
        const secondaryLandmass = landmassBlendWeight > 0
          ? sampleLandmassField(
            column, r, width, height,
            options.secondaryMapType, secondaryMacroNoise, secondaryPlates,
            options.mountainUpliftFalloff,
          )
          : null;
        composedLandmass = secondaryLandmass
          ? {
            heightValue: (landmass.heightValue * (1 - landmassBlendWeight)) + (secondaryLandmass.heightValue * landmassBlendWeight),
            tectonicPressure: (landmass.tectonicPressure * (1 - landmassBlendWeight)) + (secondaryLandmass.tectonicPressure * landmassBlendWeight),
          }
          : landmass;
      }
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
      const primaryMapType = useZonePath ? (resolvedZones[0]?.mapType ?? options.mapType) : options.mapType;
      const ridgeBoost = primaryMapType === "pangaea" ? 0.28 : 0.24;
      const pressureBoost = primaryMapType === "pangaea" ? 0.24 : 0.2;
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
      const provisionalFeature = resolveProvisionalFeature(
        baseTerrain,
        mountainSignal,
        composedLandmass.tectonicPressure,
        volcanicSignal,
        temperature,
        moisture,
        options.rainforestDensity,
      );

      draft.heightValue[index] = composedLandmass.heightValue;
      draft.mountainSignal[index] = mountainSignal;
      draft.tectonicPressure[index] = composedLandmass.tectonicPressure;
      draft.volcanicSignal[index] = volcanicSignal;
      draft.temperature[index] = temperature;
      draft.moisture[index] = moisture;
      draft.terrainType[index] = encodeTerrainType(baseTerrain);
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
      (neighbor) => neighbor.provisionalFeature === "mountains" || neighbor.provisionalFeature === "volcano",
    );
    const hillNeighbors = neighbors.filter((neighbor) => neighbor.provisionalFeature === "hills");
    let provisionalFeature = sample.provisionalFeature;

    if (sample.provisionalFeature === "mountains") {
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
        provisionalFeature = "hills";
      }
    } else if (
      sample.provisionalFeature === "none"
      && mountainNeighbors.length >= 1
      && hillNeighbors.length >= 1
      && sample.mountainSignal > HILLS_SIGNAL_THRESHOLD - 0.05
      && sample.tectonicPressure > 0.28
    ) {
      provisionalFeature = "hills";
    }

    adjusted[sample.hexId] = {
      ...sample,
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

  if (sample.provisionalFeature === "mountains" || sample.provisionalFeature === "volcano") {
    return sample.provisionalFeature;
  }

  if (sample.provisionalFeature === "hills") {
    return "hills";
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

  if (sample.baseTerrain === "grassland" && sample.moisture > 0.82) {
    return "marsh";
  }

  if (sample.temperature > 0.58 && sample.moisture > 0.7) {
    return "rainforest";
  }

  if (sample.baseTerrain !== "desert" && sample.baseTerrain !== "snow" && sample.moisture > 0.46) {
    return "woods";
  }

  return "none";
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
    const feature = resolveFinalFeature(sample, edges, draft.floodplainHexIds ?? new Set<HexId>());
    const elevation = resolveGeneratedElevation(sample, feature);
    const validation = validateTileSnapshot({
      baseTerrain: sample.baseTerrain,
      elevation,
      feature,
      edges,
    });
    const resolvedFeature = validation.isValid ? feature : "none";
    const resolvedElevation = validation.isValid
      ? elevation
      : resolveGeneratedElevation(sample, "none");

    resolvedDetailsByHex[sample.hexId] = {
      sample,
      feature: resolvedFeature,
      elevation: resolvedElevation,
      edges,
    };
    map[sample.hexId] = {
      hex_id: sample.hexId,
      coord: sample.coord,
      baseTerrain: sample.baseTerrain,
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

  return {
    width: synthesis.width,
    height: synthesis.height,
    worldgen: synthesis.worldgen,
    map: synthesis.map,
    debug: analysis.debug,
    summary: analysis.summary,
    riverPaths: synthesis.riverPaths,
    spawnRecommendations: analysis.spawnRecommendations,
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
