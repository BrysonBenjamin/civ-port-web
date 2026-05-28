/**
 * @module GrowthSystem
 * @description Engine System: Population growth via per-city food accumulation.
 *
 * This is a "Rule" — it runs automatically at end-of-turn.
 * Actions MUST NOT import or call this directly.
 *
 * Growth model (per city, independent of other cities):
 *   1. Compute net food for this turn: city.food yield − city.population (upkeep)
 *   2. Add net food to city.foodAccumulated
 *   3. If foodAccumulated >= population × FOOD_GROWTH_THRESHOLD_MULTIPLIER → grow
 *      and reset foodAccumulated to 0 (or carry over surplus, clamped to 0 min)
 *   4. Housing cap: if population >= housing, freeze growth regardless of food
 *
 * Contrast with the pre-refactor design that checked player.treasury.matter
 * against the threshold — that was a multi-city bug where any city's food could
 * trigger another city's growth from the shared pool.
 */

import type { GameState, City } from "../../types";
import { FOOD_GROWTH_THRESHOLD_MULTIPLIER, LEGACY_GM_PLAGUE } from "../../constants";
import { computeCityYields } from "../../utils/cityYields";

export function runGrowthSystem(state: GameState): GameState {
  const logMessages: string[] = [];

  let updatedCities = state.cities.map((city: City) => {
    // Only process cities of any player (loyalty/rebel cities grow too).
    const player = state.players.find((p) => p.player_id === city.owner_id);
    if (!player) return city;

    // ── Housing cap ──────────────────────────────────────────────────────────
    if (city.population >= city.housing) {
      logMessages.push(`${city.name} has stopped growing due to lack of Housing!`);
      return city;
    }

    // ── Compute net food this turn ───────────────────────────────────────────
    const yields = computeCityYields(state, city);
    const netFood = yields.food - city.population; // food produced minus population upkeep
    const newFoodAccum = Math.max(0, (city.foodAccumulated ?? 0) + netFood);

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
      foodAccumulated: 0, // reset; surplus carry-over is a future balance tweak
    };
  });

  // Plague modifier: -1 population per city (applied after normal growth)
  if (state.globalModifiers[LEGACY_GM_PLAGUE] === true) {
    updatedCities = updatedCities.map((city: City) => {
      if (city.population > 1) {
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
