/**
 * @module InitialState
 * @description Default game start state factory for the headless logic package.
 */

import type { GameState, HexId, Player, Tile, Unit, UnitSlots, YieldModifier } from "../types";
import { hexKey, slotKey, UNIT_TEMPLATES } from "../types";
import { BASE_YIELDS, FEATURE_YIELD_BONUS } from "../constants";
import { runVisibilitySystem } from "../systems/visibilitySystem";
import { runWorldgenPipeline } from "../worldgen/pipeline";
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
import { createWorldgenSubstream, deriveWorldgenSubstreamSeed } from "../worldgen/random";
import {
  runCliffPass as runHydrologyCliffPass,
  runFloodplainPass as runHydrologyFloodplainPass,
  runHydrologyPass as runHydrologyModulePass,
  runInlandLakePass as runHydrologyLakePass,
} from "../worldgen/hydrology";
import { hexDistance } from "../utils/hexMath";
import { validateTileSnapshot } from "../utils/terrainValidation";
import {
  buildNearestCoastDistanceField,
  clampUnit,
  createPerlinNoise2D,
  encodeFeatureType,
  encodeTerrainType,
  findNearestCoast,
  fractalNoise2D,
  getEdgesFromVertex,
  getHexVertices,
  getOppositeVertexOnEdge,
  type HexVertex,
  type VertexEdgeReference,
  resolveSharedEdge,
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
  legacySettingsToZones,
  sampleZoneWeights,
} from "../worldgen/blend";
import type {
  GeneratedTileSample,
  ResolvedTileData,
  ResourcePlacementCandidate,
  SpawnCandidate,
  SpawnAssignment,
  RiverCandidate,
  RiverSourceVertexCandidate,
  RiverGenerationResult,
} from "../worldgen/internalTypes";
import {
  getWrapOptions,
  getColumnIndex,
  buildMapCoordinate,
  isInBounds,
  getInBoundsNeighbours,
  clampCount,
  countEdgeType,
  getNeighborTiles,
} from "../worldgen/mapHelpers";
import {
  BASE_TERRAIN_SPAWN_SCORE,
  selectSpawnAssignments,
} from "../worldgen/spawn";
import {
  combineYields,
  resolveGeneratedElevation,
  placeGeneratedResources,
} from "../worldgen/resources";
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
  SHALLOW_COAST_MARGIN,
  resolveBaseTerrain,
  resolveProvisionalFeature,
} from "../worldgen/terrain";
import type {
  GeneratedRiverPath,
  GeneratedRiverPathSegment,
  GeneratedWorldSnapshot,
  RiverTerminationType,
  WorldgenDebugTile,
  WorldgenSpawnRecommendation,
  WorldgenSummary,
  WorldgenSynthesisResult,
  WorldgenStageName,
  WorldgenStageSnapshot,
  WorldgenCaptureRequest,
  AuthoredWorldSnapshotInput,
} from "../worldgen/types";

const DEFAULT_MAP_SIZE = 48;
const DEFAULT_MAP_WIDTH = DEFAULT_MAP_SIZE;
const DEFAULT_MAP_HEIGHT = DEFAULT_MAP_SIZE;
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

function resolveMinimumRiverSourceInlandDistance(
  width: number,
  height: number,
  mapType: MapGenerationType,
): number {
  const smallMapBonus = Math.min(width, height) <= 12 ? 1 : 0;
  return Math.min(
    MIN_RIVER_SOURCE_INLAND_DISTANCE[mapType],
    Math.max(2, Math.floor(Math.min(width, height) / 6) - smallMapBonus),
  );
}

function resolveMinimumRiverEdgeCount(
  width: number,
  height: number,
  mapType: MapGenerationType,
): number {
  return Math.min(
    MIN_RIVER_EDGE_COUNT[mapType],
    Math.max(2, Math.floor(Math.min(width, height) / 6)),
  );
}

function resolveMinimumRiverSourceRainfallScore(
  width: number,
  height: number,
  mapType: MapGenerationType,
): number {
  const smallMapPenalty = Math.min(width, height) <= 12
    ? 0.08
    : (Math.min(width, height) <= 18 ? 0.04 : 0);
  return Math.max(
    0.56,
    MIN_RIVER_SOURCE_RAINFALL_SCORE[mapType] - smallMapPenalty,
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

function seedInlandLakes(
  samples: Record<HexId, GeneratedTileSample>,
  width: number,
  height: number,
  options: Required<WorldgenSettings>,
): void {
  const wrapOptions = getWrapOptions(width, options.isWrapped);
  const waterDistances = buildNearestCoastDistanceField(samples, wrapOptions);
  const lakeNoise = createPerlinNoise2D(deriveWorldgenSubstreamSeed(options.seed, "hydrology:lakes"));
  const minInlandDistance = resolveMinimumLakeInlandDistance(width, height, options.mapType);
  const maxLakeSeeds = clampCount(
    Math.round((width * height) / (options.mapType === "pangaea" ? 180 : 220)),
    1,
    options.mapType === "pangaea" ? 5 : 4,
  );
  const candidates = Object.values(samples)
    .map((sample) => {
      if (!isFlatlandSample(sample)) return null;
      const inlandDistance = findNearestCoast(sample.coord, waterDistances);
      if (inlandDistance < minInlandDistance) return null;

      const neighbors = getInBoundsNeighbours(sample.coord, width, height, options.isWrapped)
        .map((neighbor) => samples[hexKey(neighbor)])
        .filter((neighbor): neighbor is GeneratedTileSample => Boolean(neighbor));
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
      const threshold = options.mapType === "pangaea" ? 0.4 : 0.46;
      if (lakeSignal < threshold) return null;

      return {
        sample,
        basinScore: basinRelief + (inlandDistance * 0.04) + ((lakeSignal - threshold) * 0.35),
      };
    })
    .filter((candidate): candidate is { sample: GeneratedTileSample; basinScore: number } => Boolean(candidate))
    .sort((a, b) => b.basinScore - a.basinScore || a.sample.hexId.localeCompare(b.sample.hexId));

  const selected: GeneratedTileSample[] = [];
  const fallbackCandidates = Object.values(samples)
    .map((sample) => {
      if (!isFlatlandSample(sample)) return null;

      const inlandDistance = findNearestCoast(sample.coord, waterDistances);
      if (inlandDistance < minInlandDistance) return null;

      const neighbors = getInBoundsNeighbours(sample.coord, width, height, options.isWrapped)
        .map((neighbor) => samples[hexKey(neighbor)])
        .filter((neighbor): neighbor is GeneratedTileSample => Boolean(neighbor));
      if (neighbors.length < 4) return null;

      const surroundingAverageHeight = neighbors.reduce((sum, neighbor) => sum + neighbor.heightValue, 0) / neighbors.length;
      return {
        sample,
        score: ((surroundingAverageHeight - sample.heightValue) * 1.8) + (inlandDistance * 0.08) + (sample.moisture * 0.1),
      };
    })
    .filter((candidate): candidate is { sample: GeneratedTileSample; score: number } => Boolean(candidate))
    .sort((a, b) => b.score - a.score || a.sample.hexId.localeCompare(b.sample.hexId));

  for (const candidate of candidates) {
    if (selected.length >= maxLakeSeeds) break;
    if (selected.some((existing) => hexDistance(existing.coord, candidate.sample.coord, wrapOptions) < 3)) continue;

    selected.push(candidate.sample);
  }

  if (selected.length === 0) {
    const fallback = fallbackCandidates[0]?.sample;
    if (fallback) {
      selected.push(fallback);
    }
  }

  for (const sample of selected) {
    samples[sample.hexId] = {
      ...sample,
      baseTerrain: "lake",
      provisionalFeature: "none",
    };
  }
}

function applyShallowCoastlines(
  samples: Record<HexId, GeneratedTileSample>,
  width: number,
  height: number,
  isWrapped: boolean,
): Record<HexId, GeneratedTileSample> {
  const adjusted: Record<HexId, GeneratedTileSample> = {};

  for (const sample of Object.values(samples)) {
    if (sample.baseTerrain !== "ocean") {
      adjusted[sample.hexId] = sample;
      continue;
    }

    const neighbors = getInBoundsNeighbours(sample.coord, width, height, isWrapped)
      .map((neighbor) => samples[hexKey(neighbor)])
      .filter((neighbor): neighbor is GeneratedTileSample => Boolean(neighbor));
    const adjacentLandCount = neighbors.filter((neighbor) => !isWaterTerrain(neighbor.baseTerrain)).length;
    const adjacentCoastCount = neighbors.filter((neighbor) => neighbor.baseTerrain === "coast").length;
    const isShallowOcean = sample.heightValue >= OCEAN_HEIGHT_THRESHOLD - SHALLOW_COAST_MARGIN;
    const shouldBecomeCoast = adjacentLandCount > 0 && (
      isShallowOcean
      || (adjacentLandCount >= 2 && sample.heightValue >= OCEAN_HEIGHT_THRESHOLD - (SHALLOW_COAST_MARGIN * 1.35))
      || (adjacentCoastCount > 0 && sample.heightValue >= OCEAN_HEIGHT_THRESHOLD - (SHALLOW_COAST_MARGIN * 1.45))
    );

    if (!shouldBecomeCoast) {
      adjusted[sample.hexId] = sample;
      continue;
    }

    adjusted[sample.hexId] = {
      ...sample,
      baseTerrain: "coast",
      provisionalFeature: resolveProvisionalFeature(
        "coast",
        sample.mountainSignal,
        sample.tectonicPressure,
        sample.volcanicSignal,
        sample.temperature,
        sample.moisture,
        DEFAULT_WORLDGEN_SETTINGS.rainforestDensity,
      ),
    };
  }

  return adjusted;
}

function applyCoastalMoisture(
  samples: Record<HexId, GeneratedTileSample>,
  width: number,
  height: number,
  isWrapped: boolean,
  rainforestDensity: number,
): Record<HexId, GeneratedTileSample> {
  const adjusted: Record<HexId, GeneratedTileSample> = {};

  for (const sample of Object.values(samples)) {
    if (isWaterTerrain(sample.baseTerrain)) {
      adjusted[sample.hexId] = sample;
      continue;
    }

    const waterNeighbours = getInBoundsNeighbours(sample.coord, width, height, isWrapped)
      .reduce((count, neighbor) => {
        const neighborTile = samples[hexKey(neighbor)];
        return count + (neighborTile && isWaterTerrain(neighborTile.baseTerrain) ? 1 : 0);
      }, 0);
    const moisture = clampUnit(sample.moisture + (waterNeighbours * 0.08));
    const baseTerrain = resolveBaseTerrain(sample.heightValue, sample.temperature, moisture);
    const provisionalFeature = resolveProvisionalFeature(
      baseTerrain,
      sample.mountainSignal,
      sample.tectonicPressure,
      sample.volcanicSignal,
      sample.temperature,
      moisture,
      rainforestDensity,
    );

    adjusted[sample.hexId] = {
      ...sample,
      moisture,
      baseTerrain,
      provisionalFeature,
    };
  }

  return adjusted;
}

function getEdgeKey(edge: Pick<VertexEdgeReference, "ownerHexId" | "edge">): string {
  return `${edge.ownerHexId}:${edge.edge}`;
}

function getTouchingSamples(
  vertex: HexVertex,
  samples: Record<HexId, GeneratedTileSample>,
): GeneratedTileSample[] {
  const touching = new Map<HexId, GeneratedTileSample>();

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
  samples: Record<HexId, GeneratedTileSample>,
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
  samples: Record<HexId, GeneratedTileSample>,
): number {
  const touching = getTouchingSamples(vertex, samples);
  if (touching.length === 0) return Number.POSITIVE_INFINITY;

  const total = touching.reduce((sum, sample) => sum + sample.heightValue, 0);
  return total / touching.length;
}

function getVertexSourceRainfallScore(
  vertex: HexVertex,
  samples: Record<HexId, GeneratedTileSample>,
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
  samples: Record<HexId, GeneratedTileSample>,
): number {
  const touching = edge.adjacentHexIds
    .map((hexId) => samples[hexId])
    .filter((sample): sample is GeneratedTileSample => Boolean(sample));

  if (touching.length === 0) return 0;
  return touching.reduce((sum, sample) => sum + sample.heightValue, 0) / touching.length;
}

function vertexTouchesWater(
  vertex: HexVertex,
  samples: Record<HexId, GeneratedTileSample>,
): boolean {
  return getTouchingSamples(vertex, samples).some((sample) => isWaterTerrain(sample.baseTerrain));
}

function vertexIsOutlet(
  vertex: HexVertex,
  samples: Record<HexId, GeneratedTileSample>,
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
  samples: Record<HexId, GeneratedTileSample>,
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
  samples: Record<HexId, GeneratedTileSample>,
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

function isFlatlandSample(sample: GeneratedTileSample): boolean {
  return (
    !isWaterTerrain(sample.baseTerrain)
    && sample.provisionalFeature !== "hills"
    && sample.provisionalFeature !== "mountains"
    && sample.provisionalFeature !== "volcano"
    && resolveGeneratedElevation(sample, "none") <= 0.45
  );
}

function convertBasinTrapToLake(
  vertex: HexVertex,
  samples: Record<HexId, GeneratedTileSample>,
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

function buildRiverSourceVertices(
  samples: Record<HexId, GeneratedTileSample>,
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

  for (let column = 0; column < width; column++) {
    for (let r = 0; r < height; r++) {
      const vertices = Object.values(getHexVertices(buildMapCoordinate(column, r)));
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

function generateRiverEdges(
  samples: Record<HexId, GeneratedTileSample>,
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

    for (let step = 0; step < width * height * 2; step++) {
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

function applyCliffEdges(
  samples: Record<HexId, GeneratedTileSample>,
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
  samples: Record<HexId, GeneratedTileSample>,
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

function runInlandLakePass(draft: WorldgenSynthesisDraft): WorldgenSynthesisDraft {
  const sampledTiles = { ...(draft.sampledTiles ?? {}) };
  seedInlandLakes(sampledTiles, draft.width, draft.height, draft.options);
  return {
    ...draft,
    sampledTiles,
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

function runHydrologyPass(draft: WorldgenSynthesisDraft): WorldgenSynthesisDraft {
  const sampledTiles = { ...(draft.sampledTiles ?? {}) };
  const riverGeneration = generateRiverEdges(sampledTiles, draft.width, draft.height, draft.options);

  return {
    ...draft,
    sampledTiles,
    riverGeneration,
  };
}

function runCliffPass(draft: WorldgenSynthesisDraft): WorldgenSynthesisDraft {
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

function runFloodplainPass(draft: WorldgenSynthesisDraft): WorldgenSynthesisDraft {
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
