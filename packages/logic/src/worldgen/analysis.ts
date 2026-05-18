import type {
  BaseTerrainType,
  HexCoordinate,
  HexEdgeMap,
  HexId,
  ReliefType,
  ResourceType,
  TerrainFeature,
  Tile,
} from "@civ/types";
import {
  buildNearestCoastDistanceField,
  findNearestCoast,
} from "@civ/math";
import { createHexEdges, hasRiverEdge, isHillRelief, isMountainRelief, resolveTileRelief } from "@civ/types";
import { hexNeighbours, parseHexKey, type HexWrapOptions } from "../utils/hexMath";
import { type GeneratedRiverPath, type RiverTerminationType, type WorldgenAnalysisResult, type WorldgenDebugTile, type WorldgenSynthesisResult, type WorldgenSummary } from "./types";
import { resolveBiomeClimateSignals } from "./terrain";

function getWrapOptions(width: number, isWrapped: boolean): HexWrapOptions | undefined {
  return isWrapped ? { wrap: true, mapWidth: width } : undefined;
}

function countEdgeType(edges: HexEdgeMap, edgeType: "river" | "cliff"): number {
  return Object.values(edges).reduce(
    (count, currentEdgeType) => count + (currentEdgeType === edgeType ? 1 : 0),
    0,
  );
}

function countLandClusters(
  map: Record<HexId, Tile>,
  width: number,
  isWrapped: boolean,
): number {
  const unvisited = new Set(
    Object.values(map)
      .filter((tile) => !(["coast", "ocean", "lake"] as const).includes(tile.baseTerrain as "coast" | "ocean" | "lake"))
      .map((tile) => tile.hex_id),
  );
  let clusters = 0;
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
    clusters += 1;

    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const neighbor of hexNeighbours(current, wrapOptions).map(parseHexKey)) {
        const neighborHexId = `${neighbor.q},${neighbor.r}`;
        if (!unvisited.has(neighborHexId)) continue;

        const neighborTile = map[neighborHexId];
        if (!neighborTile || (["coast", "ocean", "lake"] as const).includes(neighborTile.baseTerrain as "coast" | "ocean" | "lake")) continue;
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
  const reliefCounts: Partial<Record<ReliefType, number>> = {};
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
  let tropicalLandTiles = 0;
  let tropicalRainforestTiles = 0;
  let hillWoodsTiles = 0;
  let hillRainforestTiles = 0;
  let temperatureTotal = 0;
  let moistureTotal = 0;
  let tectonicTotal = 0;

  for (const tile of Object.values(map)) {
    const tileDebug = debug[tile.hex_id];
    terrainCounts[tile.baseTerrain] += 1;
    const relief = resolveTileRelief(tile);
    reliefCounts[relief] = (reliefCounts[relief] ?? 0) + 1;
    featureCounts[tile.feature] = (featureCounts[tile.feature] ?? 0) + 1;
    riverEdges += countEdgeType(createHexEdges(tile.edges), "river");
    cliffEdges += countEdgeType(createHexEdges(tile.edges), "cliff");

    if (tile.resource) {
      resourceCounts[tile.resource] = (resourceCounts[tile.resource] ?? 0) + 1;
    }

    const columnIndex = tile.coord.q + Math.floor(tile.coord.r / 2);
    const isEdgeTile = (
      columnIndex <= 1
      || columnIndex >= width - 2
      || tile.coord.r <= 1
      || tile.coord.r >= height - 2
    );
    if (isEdgeTile) {
      edgeTiles += 1;
      if (["coast", "ocean", "lake"].includes(tile.baseTerrain)) edgeWaterTiles += 1;
    }

    const isCenterTile = (
      columnIndex >= Math.floor(width * 0.25)
      && columnIndex <= Math.ceil(width * 0.75)
      && tile.coord.r >= Math.floor(height * 0.25)
      && tile.coord.r <= Math.ceil(height * 0.75)
    );
    if (isCenterTile) {
      centerTiles += 1;
      if (!["coast", "ocean", "lake"].includes(tile.baseTerrain)) centerLandTiles += 1;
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
    if (tileDebug.tropicalBiomeBias > 0) tropicalLandTiles += 1;
    if (tile.feature === "rainforest" && tileDebug.tropicalBiomeBias > 0) tropicalRainforestTiles += 1;
    if (relief === "hills" && tile.feature === "woods") hillWoodsTiles += 1;
    if (relief === "hills" && tile.feature === "rainforest") hillRainforestTiles += 1;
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
    landClusters: countLandClusters(map, width, isWrapped),
    centerLandRatio: centerLandTiles / Math.max(centerTiles, 1),
    edgeWaterRatio: edgeWaterTiles / Math.max(edgeTiles, 1),
    warmLandTiles,
    coldLandTiles,
    dryLandTiles,
    wetLandTiles,
    tropicalLandTiles,
    tropicalRainforestTiles,
    hillWoodsTiles,
    hillRainforestTiles,
    averageTemperature: temperatureTotal / landDenominator,
    averageMoisture: moistureTotal / landDenominator,
    averageTectonicPressure: tectonicTotal / landDenominator,
    terrainCounts,
    reliefCounts,
    featureCounts,
    resourceCounts,
  };
}

export function buildWorldgenAnalysis(
  synthesis: WorldgenSynthesisResult,
): WorldgenAnalysisResult {
  const wrapOptions = getWrapOptions(synthesis.width, synthesis.worldgen.isWrapped);
  const waterDistances = buildNearestCoastDistanceField(synthesis.sampledTiles, wrapOptions);
  const riverSourceDebug = new Map<HexId, { score: number; pathLength: number }>();
  const riverTerminationDebug = new Map<HexId, RiverTerminationType>();
  const riverFlowDebug = new Map<HexId, { progress: number; sourceHexId: HexId }>();
  const recordRiverFlowDebug = (hexId: HexId, progress: number, sourceHexId: HexId): void => {
    const existing = riverFlowDebug.get(hexId);
    if (
      !existing
      || progress > existing.progress
      || (progress === existing.progress && sourceHexId.localeCompare(existing.sourceHexId) < 0)
    ) {
      riverFlowDebug.set(hexId, { progress, sourceHexId });
    }
  };

  for (const path of synthesis.riverPaths) {
    riverSourceDebug.set(path.sourceHexId, {
      score: path.sourceRainfallScore,
      pathLength: path.edgeCount,
    });
    riverTerminationDebug.set(path.terminationHexId, path.termination);
    recordRiverFlowDebug(path.sourceHexId, 0, path.sourceHexId);
    recordRiverFlowDebug(path.terminationHexId, 1, path.sourceHexId);

    const progressDenominator = Math.max(1, path.segments.length - 1);
    for (const segment of path.segments) {
      const progress = path.segments.length <= 1 ? 1 : segment.stepIndex / progressDenominator;
      recordRiverFlowDebug(segment.edge.ownerHexId, progress, path.sourceHexId);
    }
  }

  const debug = Object.values(synthesis.map).reduce<Record<HexId, WorldgenDebugTile>>((debugMap, tile) => {
    const sample = synthesis.sampledTiles[tile.hex_id];
    const climateSignals = resolveBiomeClimateSignals(
      sample.temperature,
      sample.moisture,
      synthesis.worldgen.rainforestDensity,
      synthesis.worldgen.tropicalRainforestBias,
    );
    const riverSource = riverSourceDebug.get(tile.hex_id) ?? null;
    const riverFlow = riverFlowDebug.get(tile.hex_id) ?? null;
    const riverFlowProgress = riverSource
      ? 0
      : riverTerminationDebug.has(tile.hex_id)
        ? 1
        : riverFlow?.progress ?? null;

    debugMap[tile.hex_id] = {
      hexId: tile.hex_id,
      coord: tile.coord,
      baseTerrain: tile.baseTerrain,
      relief: resolveTileRelief(tile),
      feature: tile.feature,
      elevation: tile.elevation ?? 0,
      resource: tile.resource ?? null,
      tropicalBiomeBias: climateSignals.tropicalBiomeBias,
      tropicalRainforestBias: climateSignals.tropicalRainforestBias,
      rainforestClimateMatch: climateSignals.rainforestEligible,
      woodsClimateMatch: climateSignals.woodsEligible,
      heightValue: sample.heightValue,
      mountainSignal: sample.mountainSignal,
      tectonicPressure: sample.tectonicPressure,
      volcanicSignal: sample.volcanicSignal,
      temperature: sample.temperature,
      moisture: sample.moisture,
      hasRiver: hasRiverEdge(tile.edges),
      hasCliff: countEdgeType(createHexEdges(tile.edges), "cliff") > 0,
      riverSourceScore: riverSource?.score ?? null,
      riverPathLength: riverSource?.pathLength ?? null,
      riverFlowProgress,
      riverPathSourceHexId: riverSource
        ? tile.hex_id
        : riverFlow?.sourceHexId ?? null,
      riverTermination: riverTerminationDebug.get(tile.hex_id) ?? null,
      riverDistanceToWater: findNearestCoast(tile.coord, waterDistances),
    };
    return debugMap;
  }, {});

  return {
    debug,
    summary: buildWorldgenSummary(
      synthesis.map,
      debug,
      synthesis.riverPaths,
      synthesis.width,
      synthesis.height,
      synthesis.worldgen.isWrapped,
    ),
  };
}
