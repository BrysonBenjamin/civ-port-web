/**
 * @module ProductionSystem
 * @description Engine System: Accumulates city yields to player treasury.
 *
 * This is a "Rule" — it runs automatically at end-of-turn.
 * Actions MUST NOT import or call this directly.
 */

import type { GameState } from "../../types";
import { getActivePlayer } from "../../types";
import * as Economy from "../../utils/economyMath";
import {
  LEGACY_GM_NUCLEAR_WINTER,
  LEGACY_GM_GOLDEN_AGE,
} from "../../constants";

function cityProductionPerTurn(state: GameState, territory: readonly string[]): number {
  return territory.reduce((total, hexId) => {
    const tile = state.map[hexId];
    return total + (tile?.yields.matter ?? 0);
  }, 0);
}

export function runProductionSystem(state: GameState): GameState {
  const activePlayer = getActivePlayer(state);
  const playerCities = state.cities.filter(
    (c) => c.owner_id === activePlayer.player_id
  );

  if (playerCities.length === 0) return state;

  let totalMatter = 0;
  let totalEnergy = 0;
  let totalData = 0;
  let totalCredits = 0;
  const productionLogs: string[] = [];

  const updatedCities = state.cities.map((city) => {
    if (city.owner_id !== activePlayer.player_id || city.production_queue.length === 0) {
      return city;
    }

    const [head, ...rest] = city.production_queue;
    const producedMatter = cityProductionPerTurn(state, city.territory);
    const nextProgress = Math.min(head.progress_points + producedMatter, head.cost);

    if (nextProgress < head.cost) {
      return {
        ...city,
        production_queue: [
          { ...head, progress_points: nextProgress },
          ...rest,
        ],
      };
    }

    productionLogs.push(`${city.name} completed ${head.type_id}.`);

    if (head.kind === "building") {
      const updatedBuildings = city.buildings.includes(head.type_id)
        ? city.buildings
        : [...city.buildings, head.type_id];

      return {
        ...city,
        buildings: updatedBuildings,
        production_queue: rest,
      };
    }

    return {
      ...city,
      production_queue: rest,
    };
  });

  for (const city of playerCities) {
    for (const hexId of city.territory) {
      const tile = state.map[hexId];
      if (tile) {
        totalMatter += tile.yields.matter;
        totalEnergy += tile.yields.energy;
        totalData += tile.yields.data;
        totalCredits += tile.yields.credits;
      }
    }
    // Population generates Data
    totalData += city.population;
    // Population consumes Matter
    totalMatter -= city.population;
  }

  // Apply global modifiers
  if (state.globalModifiers[LEGACY_GM_NUCLEAR_WINTER] === true) {
    totalEnergy = Math.floor(totalEnergy * 0.5);
  }
  if (state.globalModifiers[LEGACY_GM_GOLDEN_AGE] === true) {
    totalCredits = Math.floor(totalCredits * 1.25);
  }

  const yields = { matter: totalMatter, energy: totalEnergy, data: totalData, credits: totalCredits };

  const updatedPlayers = state.players.map((p) =>
    p.player_id === activePlayer.player_id
      ? Economy.addYield(p, yields)
      : p
  );

  const logMessages: string[] = [];
  if (state.globalModifiers[LEGACY_GM_NUCLEAR_WINTER] === true) {
    logMessages.push(`☢ Nuclear Winter: -50% Energy yield.`);
  }
  if (state.globalModifiers[LEGACY_GM_GOLDEN_AGE] === true) {
    logMessages.push(`✨ Golden Age: +25% Credits yield.`);
  }

  // Accumulate culture (credits yield) per city for border expansion.
  const citiesWithCulture = updatedCities.map((city) => {
    if (city.owner_id !== activePlayer.player_id) return city;
    const cultureThisTurn = city.territory.reduce((sum, hexId) => {
      const tile = state.map[hexId];
      return sum + (tile?.yields.credits ?? 0);
    }, 0);
    return { ...city, cultureAccumulated: (city.cultureAccumulated ?? 0) + cultureThisTurn };
  });

  return {
    ...state,
    cities: citiesWithCulture,
    players: updatedPlayers,
    log: [...state.log, ...logMessages, ...productionLogs],
  };
}
