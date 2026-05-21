/**
 * @module GrowthSystem
 * @description Engine System: Population growth and decline.
 *
 * This is a "Rule" — it runs automatically at end-of-turn.
 * Actions MUST NOT import or call this directly.
 */

import type { GameState, City } from "../../types";
import { getActivePlayer } from "../../types";
import { GROWTH_MATTER_THRESHOLD_MULTIPLIER, LEGACY_GM_PLAGUE } from "../../constants";

export function runGrowthSystem(state: GameState): GameState {
  const activePlayer = getActivePlayer(state);
  const logMessages: string[] = [];

  let updatedCities = state.cities.map((city: City) => {
    if (city.owner_id !== activePlayer.player_id) return city;

    const player = state.players.find((p) => p.player_id === city.owner_id);
    const matterRequiredForGrowth = city.population * GROWTH_MATTER_THRESHOLD_MULTIPLIER;
    if (!player || player.treasury.matter < matterRequiredForGrowth) return city;
    if (city.population >= city.housing) {
      logMessages.push(`${city.name} has stopped growing due to lack of Housing!`);
      return city;
    }

    logMessages.push(`${city.name} grew to population ${city.population + 1}!`);
    return { ...city, population: city.population + 1 };
  });

  // Plague modifier: -1 population per city
  if (state.globalModifiers[LEGACY_GM_PLAGUE] === true) {
    updatedCities = updatedCities.map((city: City) => {
      if (city.owner_id !== activePlayer.player_id) return city;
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
