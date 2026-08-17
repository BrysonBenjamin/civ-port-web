import {
  createHexEdges as _createHexEdges,
  getResourceCategory,
  isWaterTerrain,
  type ReliefType,
  type HexCoordinate,
  type HexId,
  type ResourceCategory,
  type ResourceType,
  type TerrainFeature,
  type Tile,
} from "@civ/types";
import type { YieldModifier } from "../types";
import { clampUnit } from "@civ/math";
import { createWorldgenSubstream } from "./random";
import { WORLDGEN_SUBSTREAM } from "./substreams";
import {
  OCEAN_HEIGHT_THRESHOLD,
  COAST_HEIGHT_THRESHOLD,
  HILLS_SIGNAL_THRESHOLD,
  MOUNTAIN_SIGNAL_THRESHOLD,
} from "./terrain";
import type { GeneratedTileSample, ResolvedTileData, ResourcePlacementCandidate } from "./internalTypes";
import {
  clampCount,
  getNeighborTiles,
  hasPlacedResourceWithinRadius,
} from "./mapHelpers";
import { hexKey } from "../types";

export const RESOURCE_TARGET_DENSITY: Record<ResourceCategory, number> = {
  bonus: 0.12,
  luxury: 0.06,
  strategic: 0.05,
};

export function combineYields(base: YieldModifier, bonus: YieldModifier): YieldModifier {
  return {
    food: base.food + bonus.food,
    production: base.production + bonus.production,
    gold: base.gold + bonus.gold,
    science: base.science + bonus.science,
    culture: base.culture + bonus.culture,
    faith: base.faith + bonus.faith,
  };
}

function pushResourceCandidate(
  candidates: ResourcePlacementCandidate[],
  coord: HexCoordinate,
  resource: ResourceType,
  score: number,
  minSpacing = 1,
): void {
  candidates.push({
    hexId: hexKey(coord),
    coord,
    resource,
    category: getResourceCategory(resource),
    score,
    minSpacing,
  });
}

export function buildResourcePlacementCandidates(
  tile: Tile,
  detail: ResolvedTileData,
): ResourcePlacementCandidate[] {
  const { sample, relief, feature } = detail;
  const candidates: ResourcePlacementCandidate[] = [];

  if (tile.baseTerrain === "coast") {
    pushResourceCandidate(candidates, tile.coord, "fish", 0.62 + (sample.moisture * 0.28));

    if (feature === "reef") {
      pushResourceCandidate(candidates, tile.coord, "crabs", 0.94 + (sample.moisture * 0.18));
      pushResourceCandidate(candidates, tile.coord, "pearls", 0.8 + (sample.temperature * 0.12), 2);
      if (sample.temperature > 0.5) {
        pushResourceCandidate(candidates, tile.coord, "turtles", 0.78 + (sample.temperature * 0.12), 2);
      }
    } else if (sample.temperature < 0.42) {
      pushResourceCandidate(candidates, tile.coord, "whales", 0.68 + ((0.42 - sample.temperature) * 0.28), 2);
    }

    return candidates;
  }

  if (isWaterTerrain(tile.baseTerrain)) {
    return candidates;
  }

  if (relief === "mountains") {
    return candidates;
  }

  if (relief === "hills") {
    pushResourceCandidate(candidates, tile.coord, "stone", 0.7 + (sample.mountainSignal * 0.12));
    pushResourceCandidate(candidates, tile.coord, "copper", 0.72 + ((1 - sample.moisture) * 0.14));
    pushResourceCandidate(candidates, tile.coord, "iron", 0.78 + (sample.tectonicPressure * 0.18), 2);

    if (sample.temperature < 0.36) {
      pushResourceCandidate(candidates, tile.coord, "silver", 0.74 + ((0.36 - sample.temperature) * 0.2), 2);
    }

    if (sample.moisture < 0.34) {
      pushResourceCandidate(candidates, tile.coord, "salt", 0.74 + ((0.34 - sample.moisture) * 0.18), 2);
      pushResourceCandidate(candidates, tile.coord, "niter", 0.76 + ((0.34 - sample.moisture) * 0.18), 2);
    } else if (sample.moisture > 0.58) {
      pushResourceCandidate(candidates, tile.coord, "coal", 0.74 + ((sample.moisture - 0.58) * 0.16), 2);
    }
  }

  if (feature === "woods") {
    pushResourceCandidate(candidates, tile.coord, "deer", 0.8 + ((1 - sample.temperature) * 0.12));

    if (sample.temperature < 0.36) {
      pushResourceCandidate(candidates, tile.coord, "furs", 0.86 + ((0.36 - sample.temperature) * 0.18), 2);
    } else {
      pushResourceCandidate(candidates, tile.coord, "truffles", 0.8 + (sample.moisture * 0.12), 2);
    }

    if (tile.baseTerrain === "grassland" && sample.moisture > 0.58) {
      pushResourceCandidate(candidates, tile.coord, "silk", 0.76 + (sample.moisture * 0.1), 2);
    }
  }

  if (feature === "rainforest") {
    pushResourceCandidate(candidates, tile.coord, "bananas", 0.96 + (sample.moisture * 0.16));
    pushResourceCandidate(candidates, tile.coord, "cocoa", 0.86 + (sample.temperature * 0.1), 2);
    pushResourceCandidate(candidates, tile.coord, "spices", 0.84 + (sample.temperature * 0.1), 2);
  }

  if (feature === "floodplains") {
    pushResourceCandidate(candidates, tile.coord, "rice", 0.94 + (sample.moisture * 0.16));
    pushResourceCandidate(candidates, tile.coord, "sugar", 0.8 + (sample.temperature * 0.12), 2);
    pushResourceCandidate(candidates, tile.coord, "cotton", 0.76 + (sample.temperature * 0.12), 2);
  }

  if (feature === "marsh") {
    pushResourceCandidate(candidates, tile.coord, "rice", 0.92 + (sample.moisture * 0.14));
    pushResourceCandidate(candidates, tile.coord, "sugar", 0.82 + (sample.temperature * 0.1), 2);
  }

  if (feature === "oasis") {
    pushResourceCandidate(candidates, tile.coord, "maize", 1.02);
    pushResourceCandidate(candidates, tile.coord, "incense", 0.88, 2);
    pushResourceCandidate(candidates, tile.coord, "citrus", 0.8, 2);
  }

  if (tile.baseTerrain === "desert") {
    pushResourceCandidate(candidates, tile.coord, "gypsum", 0.72 + ((1 - sample.moisture) * 0.14), 2);
    pushResourceCandidate(candidates, tile.coord, "salt", 0.76 + ((1 - sample.moisture) * 0.16), 2);
    pushResourceCandidate(candidates, tile.coord, "oil", 0.74 + ((1 - sample.moisture) * 0.18), 2);
  }

  if (tile.baseTerrain === "plains" || tile.baseTerrain === "grassland") {
    pushResourceCandidate(candidates, tile.coord, "wheat", 0.82 + (sample.moisture * 0.16));
    pushResourceCandidate(candidates, tile.coord, "cattle", 0.78 + ((1 - sample.moisture) * 0.1));
    pushResourceCandidate(candidates, tile.coord, "horses", 0.8 + ((1 - sample.moisture) * 0.12), 2);

    if (sample.moisture > 0.62) {
      pushResourceCandidate(candidates, tile.coord, "rice", 0.78 + (sample.moisture * 0.12));
      pushResourceCandidate(candidates, tile.coord, "tea", 0.76 + (sample.moisture * 0.1), 2);
    }

    if (sample.temperature > 0.56 && sample.moisture > 0.54) {
      pushResourceCandidate(candidates, tile.coord, "coffee", 0.76 + (sample.temperature * 0.1), 2);
      pushResourceCandidate(candidates, tile.coord, "tobacco", 0.74 + (sample.temperature * 0.08), 2);
    }

    if (sample.temperature > 0.54 && sample.moisture > 0.64 && feature === "none") {
      pushResourceCandidate(candidates, tile.coord, "cotton", 0.74 + (sample.moisture * 0.08), 2);
    }
  }

  if (tile.baseTerrain === "tundra" || tile.baseTerrain === "snow") {
    pushResourceCandidate(candidates, tile.coord, "deer", 0.8 + ((1 - sample.temperature) * 0.18));
    pushResourceCandidate(candidates, tile.coord, "furs", 0.88 + ((1 - sample.temperature) * 0.2), 2);
    pushResourceCandidate(candidates, tile.coord, "silver", 0.74 + ((1 - sample.temperature) * 0.14), 2);
  }

  return candidates;
}

export function resolveGeneratedElevation(
  sample: GeneratedTileSample,
  feature: TerrainFeature,
  relief: ReliefType = sample.provisionalRelief,
): number {
  if (sample.baseTerrain === "ocean") {
    return 0.02 + (sample.heightValue / OCEAN_HEIGHT_THRESHOLD) * 0.05;
  }

  if (sample.baseTerrain === "coast" || sample.baseTerrain === "lake") {
    const coastDepth = clampUnit(
      (sample.heightValue - OCEAN_HEIGHT_THRESHOLD)
      / (COAST_HEIGHT_THRESHOLD - OCEAN_HEIGHT_THRESHOLD),
    );
    return 0.08 + (coastDepth * 0.06);
  }

  if (feature === "volcano") {
    return 0.86 + (sample.volcanicSignal * 0.08);
  }

  if (relief === "mountains") {
    return 0.82 + (clampUnit((sample.mountainSignal - MOUNTAIN_SIGNAL_THRESHOLD) / 0.15) * 0.12);
  }

  if (relief === "hills") {
    return 0.52 + (clampUnit((sample.mountainSignal - HILLS_SIGNAL_THRESHOLD) / 0.2) * 0.16);
  }

  switch (feature) {
    case "hills":
      return 0.52 + (clampUnit((sample.mountainSignal - HILLS_SIGNAL_THRESHOLD) / 0.2) * 0.16);
    case "mountains":
      return 0.82 + (clampUnit((sample.mountainSignal - MOUNTAIN_SIGNAL_THRESHOLD) / 0.15) * 0.12);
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

export function placeGeneratedResources(
  map: Record<HexId, Tile>,
  detailsByHex: Record<HexId, ResolvedTileData>,
  width: number,
  height: number,
  seed: number,
  isWrapped: boolean,
): Record<HexId, Tile> {
  const placedMap = Object.fromEntries(
    Object.entries(map).map(([hexId, tile]) => [hexId, { ...tile }]),
  ) as Record<HexId, Tile>;
  const jitter = createWorldgenSubstream(seed, WORLDGEN_SUBSTREAM.HYDROLOGY_RESOURCES);
  const candidatesByCategory: Record<ResourceCategory, ResourcePlacementCandidate[]> = {
    bonus: [],
    luxury: [],
    strategic: [],
  };

  for (const tile of Object.values(placedMap)) {
    const detail = detailsByHex[tile.hex_id];
    if (!detail) continue;

    for (const candidate of buildResourcePlacementCandidates(tile, detail)) {
      candidatesByCategory[candidate.category].push({
        ...candidate,
        score: candidate.score + ((jitter() - 0.5) * 0.1),
      });
    }
  }

  const coastTiles = Object.values(placedMap).filter((tile) => tile.baseTerrain === "coast").length;
  const landTiles = Object.values(placedMap).filter((tile) => !isWaterTerrain(tile.baseTerrain)).length;
  const resourceTargets: Record<ResourceCategory, number> = {
    strategic: clampCount(
      Math.round(landTiles * RESOURCE_TARGET_DENSITY.strategic),
      2,
      Math.max(2, Math.floor(landTiles / 8)),
    ),
    luxury: clampCount(
      Math.round((landTiles * RESOURCE_TARGET_DENSITY.luxury) + (coastTiles * 0.04)),
      3,
      Math.max(3, Math.floor((landTiles + coastTiles) / 7)),
    ),
    bonus: clampCount(
      Math.round((landTiles * RESOURCE_TARGET_DENSITY.bonus) + (coastTiles * 0.12)),
      6,
      Math.max(6, Math.floor((landTiles + coastTiles) / 4)),
    ),
  };
  const placedResources: { coord: HexCoordinate; resource: ResourceType }[] = [];

  for (const category of ["strategic", "luxury", "bonus"] as const) {
    let placedCount = 0;
    const sortedCandidates = candidatesByCategory[category]
      .slice()
      .sort((a, b) => (
        b.score - a.score
        || a.hexId.localeCompare(b.hexId)
      ));

    for (const candidate of sortedCandidates) {
      if (placedCount >= resourceTargets[category]) break;

      const tile = placedMap[candidate.hexId];
      if (!tile || tile.resource) continue;

      const spacing = candidate.minSpacing + (category === "strategic" ? 1 : 0);
      if (hasPlacedResourceWithinRadius(placedResources, candidate.coord, spacing, width, isWrapped)) continue;
      if (hasPlacedResourceWithinRadius(placedResources, candidate.coord, spacing + 1, width, isWrapped, candidate.resource)) continue;

      const nearbyWaterCount = getNeighborTiles(placedMap, candidate.coord, width, height, isWrapped)
        .filter((neighbor) => isWaterTerrain(neighbor.baseTerrain))
        .length;
      if (category !== "bonus" && nearbyWaterCount >= 5 && candidate.resource !== "whales") continue;

      placedMap[candidate.hexId] = {
        ...tile,
        resource: candidate.resource,
      };
      placedResources.push({
        coord: candidate.coord,
        resource: candidate.resource,
      });
      placedCount += 1;
    }
  }

  return placedMap;
}
