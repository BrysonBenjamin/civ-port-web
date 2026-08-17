/**
 * @module GrowthSystem
 * @description Engine System: Population growth via per-city food accumulation.
 *
 * This is a "Rule" — it runs automatically at end-of-turn.
 * Actions MUST NOT import or call this directly.
 *
 * Growth model (per active-player city, independent of other cities):
 *   1. Citizens consume 2 Food each; deficits cannot make the basket negative.
 *   2. Positive surplus is scaled by spare Housing: 100%, 50%, or 25%.
 *   3. Crossing population × FOOD_GROWTH_THRESHOLD_MULTIPLIER grows once and
 *      preserves basket overflow.
 *   4. Growth stops only at Housing + 5.
 */

import type { GameState, City } from "../../types";
import { getActivePlayer } from "../../types";
import {
  FOOD_CONSUMPTION_PER_CITIZEN,
  FOOD_GROWTH_THRESHOLD_MULTIPLIER,
  LEGACY_GM_PLAGUE,
} from "../../constants";
import { computeCityYields } from "../../utils/cityYields";

export function runGrowthSystem(state: GameState): GameState {
  const activePlayer = getActivePlayer(state);
  const logMessages: string[] = [];

  let updatedCities = state.cities.map((city: City) => {
    if (city.owner_id !== activePlayer.player_id) return city;

    // Growth is prohibited at five population beyond Housing. Below that hard
    // cap, insufficient Housing slows growth rather than freezing it.
    if (city.population >= city.housing + 5) {
      logMessages.push(`${city.name} has stopped growing at its Housing limit!`);
      return city;
    }

    // ── Compute net food this turn ───────────────────────────────────────────
    const yields = computeCityYields(state, city);
    const netFood = yields.food - city.population * FOOD_CONSUMPTION_PER_CITIZEN;
    const spareHousing = city.housing - city.population;
    const growthMultiplier = spareHousing >= 2 ? 1 : spareHousing === 1 ? 0.5 : 0.25;
    const adjustedFood = netFood > 0 ? netFood * growthMultiplier : netFood;
    const newFoodAccum = Math.max(0, (city.foodAccumulated ?? 0) + adjustedFood);

    const growthThreshold = city.population * FOOD_GROWTH_THRESHOLD_MULTIPLIER;

    if (newFoodAccum < growthThreshold) {
      // Not yet enough food banked — accumulate and wait.
      return { ...city, foodAccumulated: newFoodAccum };
    }

    // ── Grow ─────────────────────────────────────────────────────────────────
    logMessages.push(`${city.name} grew to population ${city.population + 1}!`);
    return {
      ...city,
      population: city.population + 1,
      foodAccumulated: newFoodAccum - growthThreshold,
    };
  });

  // Plague modifier: -1 population per city (applied after normal growth)
  if (state.globalModifiers[LEGACY_GM_PLAGUE] === true) {
    updatedCities = updatedCities.map((city: City) => {
      if (city.owner_id === activePlayer.player_id && city.population > 1) {
        logMessages.push(`🦠 Plague: ${city.name} lost 1 population.`);
        return { ...city, population: city.population - 1 };
      }
      return city;
    });
  }

  return {
    ...state,
    cities: updatedCities,
    log: [...state.log, ...logMessages],
  };
}
