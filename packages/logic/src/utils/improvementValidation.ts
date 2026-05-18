import type { ImprovementType, ResourceType, Tile } from "../types";
import { isHillRelief, isMountainRelief, isWaterTerrain } from "../types";

const FARM_RESOURCES = new Set<ResourceType>(["maize", "rice", "wheat"]);
const MINE_RESOURCES = new Set<ResourceType>([
  "copper",
  "iron",
  "niter",
  "coal",
  "aluminum",
  "uranium",
  "diamonds",
  "silver",
  "salt",
  "mercury",
  "gypsum",
]);
const QUARRY_RESOURCES = new Set<ResourceType>(["stone", "marble", "gypsum"]);
const CAMP_RESOURCES = new Set<ResourceType>(["deer", "truffles", "furs"]);
const PASTURE_RESOURCES = new Set<ResourceType>(["cattle", "sheep", "horses"]);
const FISHING_BOAT_RESOURCES = new Set<ResourceType>([
  "crabs",
  "fish",
  "pearls",
  "turtles",
  "whales",
]);
const PLANTATION_RESOURCES = new Set<ResourceType>([
  "bananas",
  "citrus",
  "cocoa",
  "coffee",
  "cotton",
  "dyes",
  "incense",
  "silk",
  "spices",
  "sugar",
  "tea",
  "tobacco",
  "wine",
]);

function tileHasResource(tile: Tile, allowed: ReadonlySet<ResourceType>): boolean {
  const resource = tile.resource;
  return typeof resource === "string" && allowed.has(resource);
}

export function validateImprovementPlacement(
  tile: Tile,
  improvementType: ImprovementType,
): string | null {
  if (isMountainRelief(tile)) {
    return "Cannot improve mountain tiles.";
  }

  switch (improvementType) {
    case "farm":
      if (isWaterTerrain(tile.baseTerrain)) {
        return "Farms require land tiles.";
      }
      if (tileHasResource(tile, FARM_RESOURCES)) {
        return null;
      }
      if (
        (tile.baseTerrain === "plains" || tile.baseTerrain === "grassland")
        && !isHillRelief(tile)
      ) {
        return null;
      }
      return "Farms require flat plains/grassland or a farm-compatible resource.";

    case "mine":
      if (isWaterTerrain(tile.baseTerrain)) {
        return "Mines require land tiles.";
      }
      if (isHillRelief(tile) || tileHasResource(tile, MINE_RESOURCES)) {
        return null;
      }
      return "Mines require hills or a mine-compatible resource.";

    case "quarry":
      if (isWaterTerrain(tile.baseTerrain)) {
        return "Quarries require land tiles.";
      }
      if (tileHasResource(tile, QUARRY_RESOURCES)) {
        return null;
      }
      return "Quarries require stone, marble, or gypsum.";

    case "camp":
      if (isWaterTerrain(tile.baseTerrain)) {
        return "Camps require land tiles.";
      }
      if (tileHasResource(tile, CAMP_RESOURCES)) {
        return null;
      }
      return "Camps require deer, truffles, or furs.";

    case "pasture":
      if (isWaterTerrain(tile.baseTerrain)) {
        return "Pastures require land tiles.";
      }
      if (tileHasResource(tile, PASTURE_RESOURCES)) {
        return null;
      }
      return "Pastures require cattle, sheep, or horses.";

    case "fishing_boats":
      if (tile.baseTerrain !== "coast") {
        return "Fishing Boats require coast tiles.";
      }
      if (tileHasResource(tile, FISHING_BOAT_RESOURCES)) {
        return null;
      }
      return "Fishing Boats require a compatible sea resource on coast.";

    case "plantation":
      if (isWaterTerrain(tile.baseTerrain)) {
        return "Plantations require land tiles.";
      }
      if (tileHasResource(tile, PLANTATION_RESOURCES)) {
        return null;
      }
      return "Plantations require a plantation-compatible resource.";

    case "lumber_mill":
      if (isWaterTerrain(tile.baseTerrain)) {
        return "Lumber Mills require land tiles.";
      }
      if (tile.feature === "woods") {
        return null;
      }
      return "Lumber Mills require woods.";

    case "oil_well":
      if (tile.resource === "oil") {
        return null;
      }
      return "Oil Wells require oil.";

    case "solar_array":
    case "data_hub":
    case "trading_post":
      if (isWaterTerrain(tile.baseTerrain)) {
        return "Cannot improve water tiles.";
      }
      return null;
  }
}
