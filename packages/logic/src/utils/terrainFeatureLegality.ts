import { isWaterTerrain, type BaseTerrainType, type ReliefType } from "@civ/types";

export function canPlaceRainforestFeature(
  baseTerrain: BaseTerrainType,
  relief: ReliefType,
): boolean {
  return baseTerrain === "plains" && relief !== "mountains";
}

export function canPlaceWoodsFeature(
  baseTerrain: BaseTerrainType,
  relief: ReliefType,
): boolean {
  if (isWaterTerrain(baseTerrain)) {
    return false;
  }

  if (baseTerrain === "snow" || baseTerrain === "desert") {
    return false;
  }

  return relief !== "mountains";
}
