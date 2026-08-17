/**
 * @module cityYields
 * @description Canonical six-channel per-city yield calculator.
 *
 * The city center is automatic. Every other producing tile must be present in
 * City.workedTileIds; owning territory alone does not make a tile productive.
 * Pack-bound improvement and building effects are derived at read time so an
 * improvement never permanently changes a tile's base yields.
 */

import type { City, GameState, YieldModifier, YieldType } from "../types";
import { ZERO_YIELD } from "../types";
import { BUILDING_BLUEPRINTS } from "../blueprints/data/buildings";
import { getDerivedStat } from "../modifiers/resolver";
import {
  CITY_CENTER_MINIMUM_FOOD,
  CITY_CENTER_MINIMUM_PRODUCTION,
} from "../constants";

export type CityYields = YieldModifier;

function addYields(target: YieldModifier, source: YieldModifier): YieldModifier {
  return {
    food: target.food + source.food,
    production: target.production + source.production,
    gold: target.gold + source.gold,
    science: target.science + source.science,
    culture: target.culture + source.culture,
    faith: target.faith + source.faith,
  };
}

function getImprovementType(
  improvement: GameState["map"][string]["improvement"],
): string | undefined {
  if (typeof improvement === "string") return improvement;
  return improvement?.type;
}

function legacyBuildingYields(buildingId: string): YieldModifier {
  const result: Record<keyof YieldModifier, number> = { ...ZERO_YIELD };
  const blueprint = BUILDING_BLUEPRINTS[buildingId];
  if (!blueprint?.base_yields) return result;

  for (const [yieldType, amount] of Object.entries(blueprint.base_yields) as [YieldType, number][]) {
    if (!amount) continue;
    result[yieldType.toLowerCase() as keyof YieldModifier] += amount;
  }
  return result;
}

/**
 * Resolve one worked plot's visible output. City-wide modifiers are applied
 * after plots/buildings are summed, so this helper includes only the center
 * floor and the plot's derived improvement contribution.
 */
export function computeWorkedTileYields(
  state: GameState,
  city: City,
  hexId: string,
): YieldModifier {
  const tile = state.map[hexId];
  if (!tile) return { ...ZERO_YIELD };

  let result: YieldModifier = hexId === city.position
    ? {
        ...tile.yields,
        food: Math.max(CITY_CENTER_MINIMUM_FOOD, tile.yields.food),
        production: Math.max(
          CITY_CENTER_MINIMUM_PRODUCTION,
          tile.yields.production,
        ),
      }
    : tile.yields;
  const improvementType = getImprovementType(tile.improvement);
  const improvementYields = improvementType === undefined
    ? undefined
    : state.runtimeContent
      ? state.runtimeContent.improvements[improvementType]?.yieldChanges
      : typeof tile.improvement === "object" && tile.improvement !== null
        ? tile.improvement.yields
        : undefined;
  if (improvementYields) result = addYields(result, improvementYields);
  return result;
}

/**
 * Compute one immutable per-turn yield snapshot for a city.
 */
export function computeCityYields(state: GameState, city: City): CityYields {
  let result: YieldModifier = { ...ZERO_YIELD };
  const workedHexIds = [city.position, ...(city.workedTileIds ?? [])];

  for (const hexId of new Set(workedHexIds)) {
    if (!state.map[hexId]) continue;
    result = addYields(result, computeWorkedTileYields(state, city, hexId));
  }

  for (const buildingId of city.buildings) {
    const buildingYields = state.runtimeContent
      ? state.runtimeContent.buildings[buildingId]?.yieldChanges
      : legacyBuildingYields(buildingId);
    if (buildingYields) {
      result = addYields(result, buildingYields);
    }
  }

  return {
    food: getDerivedStat(city.city_id, "food", result.food, state),
    production: getDerivedStat(city.city_id, "production", result.production, state),
    gold: getDerivedStat(city.city_id, "gold", result.gold, state),
    science: getDerivedStat(city.city_id, "science", result.science, state),
    culture: getDerivedStat(city.city_id, "culture", result.culture, state),
    faith: getDerivedStat(city.city_id, "faith", result.faith, state),
  };
}
