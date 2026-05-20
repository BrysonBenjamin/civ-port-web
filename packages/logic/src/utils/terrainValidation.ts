import { FEATURE_ID_TO_TYPE, TERRAIN_ID_TO_TYPE } from "@civ/math";
import {
  hasRiverEdge,
  isWaterTerrain,
  type BaseTerrainType,
  type HexEdgeMap,
  type ReliefType,
  type TerrainFeature,
  resolveReliefFromFeature,
} from "@civ/types";
import { canPlaceRainforestFeature, canPlaceWoodsFeature } from "./terrainFeatureLegality";

export interface TileConfigurationValidation {
  readonly isValid: boolean;
  readonly reason?: string;
}

interface TileValidationInput {
  readonly baseTerrain: BaseTerrainType;
  readonly elevation: number;
  readonly relief?: ReliefType;
  readonly feature: TerrainFeature;
  readonly edges?: Partial<HexEdgeMap> | null;
}

type OverlayTerrainFeature = Exclude<TerrainFeature, "hills" | "mountains">;

interface NormalizedTileValidationInput {
  readonly baseTerrain: BaseTerrainType;
  readonly elevation: number;
  readonly relief: ReliefType;
  readonly feature: OverlayTerrainFeature;
  readonly edges?: Partial<HexEdgeMap> | null;
}

const WATER_ELEVATION_MAX = 0.2;
const FLAT_ELEVATION_MAX = 0.45;
const HILL_ELEVATION_MIN = 0.45;
const MOUNTAIN_ELEVATION_MIN = 0.75;

function valid(): TileConfigurationValidation {
  return { isValid: true };
}

function invalid(reason: string): TileConfigurationValidation {
  return { isValid: false, reason };
}

function normalizeTileInput({
  baseTerrain,
  elevation,
  relief,
  feature,
  edges,
}: TileValidationInput): NormalizedTileValidationInput {
  return {
    baseTerrain,
    elevation,
    relief: relief ?? resolveReliefFromFeature(feature),
    feature: feature === "hills" || feature === "mountains" ? "none" : feature,
    edges,
  };
}

function validateTileInput({
  baseTerrain,
  elevation,
  feature,
  relief,
  edges,
}: TileValidationInput): TileConfigurationValidation {
  const normalized = normalizeTileInput({
    baseTerrain,
    elevation,
    feature,
    relief,
    edges,
  });

  ({
    baseTerrain,
    elevation,
    feature,
    relief,
    edges,
  } = normalized);

  if (!Number.isFinite(elevation) || elevation < 0 || elevation > 1) {
    return invalid("Elevation must stay within the 0.00 to 1.00 range.");
  }

  const isWater = isWaterTerrain(baseTerrain);
  const isMountainGrade = relief === "mountains" || elevation >= MOUNTAIN_ELEVATION_MIN;

  if (isWater && elevation > WATER_ELEVATION_MAX) {
    return invalid("Ocean and Coast tiles must stay near sea level.");
  }

  switch (relief) {
    case "flat":
      break;
    case "hills":
      if (isWater) return invalid("Hills cannot be painted on Ocean or Coast.");
      if (elevation < HILL_ELEVATION_MIN) {
        return invalid("Hills require elevated land.");
      }
      break;
    case "mountains":
      if (isWater) return invalid("Mountains cannot be painted on Ocean or Coast.");
      if (elevation < MOUNTAIN_ELEVATION_MIN) {
        return invalid("Mountains require mountain-grade elevation.");
      }
      break;
  }

  switch (feature) {
    case "none":
      return valid();
    case "reef":
      return baseTerrain === "coast"
        ? valid()
        : invalid("Reef must be on Coast.");
    case "geothermal_fissure":
      if (isWater) return invalid("Geothermal Fissures must be on land.");
      if (isMountainGrade) {
        return invalid("Geothermal Fissures cannot be placed on mountain-grade relief.");
      }
      return valid();
    case "floodplains":
      if (!["desert", "plains", "grassland"].includes(baseTerrain)) {
        return invalid("Floodplains only belong on Desert, Plains, or Grassland.");
      }
      if (relief !== "flat" || elevation > FLAT_ELEVATION_MAX) {
        return invalid("Floodplains must stay on flat land.");
      }
      return hasRiverEdge(edges)
        ? valid()
        : invalid("Floodplains require an adjacent river edge.");
    case "ice":
      return isWater
        ? valid()
        : invalid("Ice must be on Ocean or Coast.");
    case "oasis":
      if (baseTerrain !== "desert") return invalid("Oasis must be on Desert.");
      if (relief !== "flat" || elevation > FLAT_ELEVATION_MAX) {
        return invalid("Oasis must be on flat Desert.");
      }
      return valid();
    case "volcano":
      if (isWater) return invalid("Volcanoes must be on land.");
      if (relief !== "mountains") {
        return invalid("Volcanoes require mountain-grade relief.");
      }
      if (elevation < MOUNTAIN_ELEVATION_MIN) {
        return invalid("Volcanoes require mountain-grade elevation.");
      }
      return valid();
    case "volcanic_soil":
      if (isWater) return invalid("Volcanic Soil cannot exist on water.");
      if (baseTerrain === "snow" || baseTerrain === "desert") {
        return invalid("Volcanic Soil belongs on fertile land, not Snow or Desert.");
      }
      if (isMountainGrade) {
        return invalid("Volcanic Soil can mix with hills, but not mountain-grade relief.");
      }
      return valid();
    case "woods":
      if (isWater) {
        return invalid("Forest cannot be placed on water.");
      }
      if (isMountainGrade) {
        return invalid("Forest cannot be placed on mountain-grade relief.");
      }
      if (!canPlaceWoodsFeature(baseTerrain, relief)) {
        return invalid("Forest cannot be placed on Desert or Snow.");
      }
      return valid();
    case "rainforest":
      if (!canPlaceRainforestFeature(baseTerrain, relief)) {
        if (isMountainGrade) {
          return invalid("Rainforest can only be placed on Plains or Plains Hills.");
        }
        return invalid("Rainforest can only be placed on Plains or Plains Hills.");
      }
      return valid();
    case "marsh":
      if (baseTerrain !== "grassland") return invalid("Marsh must be on flat Grassland.");
      if (relief !== "flat" || elevation > FLAT_ELEVATION_MAX) {
        return invalid("Marsh must be on flat Grassland.");
      }
      return valid();
  }

  return valid();
}

export function validateTileConfiguration(
  terrain: number,
  elevation: number,
  feature: number,
): TileConfigurationValidation {
  const baseTerrain = TERRAIN_ID_TO_TYPE[terrain];
  if (!baseTerrain) {
    return invalid(`Unknown terrain type id: ${terrain}.`);
  }

  const terrainFeature = FEATURE_ID_TO_TYPE[feature];
  if (!terrainFeature) {
    return invalid(`Unknown feature type id: ${feature}.`);
  }

  return validateTileInput({
    baseTerrain,
    elevation,
    feature: terrainFeature,
  });
}

export function validateTileSnapshot(input: TileValidationInput): TileConfigurationValidation {
  return validateTileInput(input);
}
