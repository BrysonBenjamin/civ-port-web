/**
 * @module BorderExpansionSystem
 * @description Engine System: Consumes accumulated culture to claim adjacent tiles.
 *
 * Runs after productionSystem (which fills cultureAccumulated) and before
 * growthSystem. When a city's cultureAccumulated crosses the scaled threshold,
 * the highest-yield unclaimed adjacent tile is added to city.territory.
 */

import type { GameState, HexId } from "../../types";
import { getActivePlayer } from "../../types";
import { CULTURE_BORDER_THRESHOLD_BASE } from "../../constants";
import { HexMath } from "../../utils";

export function runBorderExpansionSystem(state: GameState): GameState {
  const activePlayer = getActivePlayer(state);
  const logMessages: string[] = [];
  const updatedMap = { ...state.map };

  // Pre-compute all tiles already inside any city territory.
  const allTerritory = new Set<HexId>(state.cities.flatMap((c) => c.territory));

  const wrapOptions = state.worldgen?.isWrapped
    ? { wrap: true as const, mapWidth: state.mapSize.width }
    : undefined;

  const updatedCities = state.cities.map((city) => {
    if (city.owner_id !== activePlayer.player_id) return city;

    const threshold = CULTURE_BORDER_THRESHOLD_BASE * (city.territory.length + 1);
    if ((city.cultureAccumulated ?? 0) < threshold) return city;

    // Collect all map tiles adjacent to the current territory that are unclaimed.
    const candidates = new Set<HexId>();
    for (const hexId of city.territory) {
      for (const neighbourId of HexMath.hexNeighbours(HexMath.parseHexKey(hexId), wrapOptions)) {
        if (!allTerritory.has(neighbourId) && updatedMap[neighbourId]) {
          candidates.add(neighbourId);
        }
      }
    }

    if (candidates.size === 0) return city;

    // Pick the highest total-yield candidate across the canonical six channels.
    let bestId: HexId | null = null;
    let bestScore = -Infinity;
    for (const hexId of candidates) {
      const tile = updatedMap[hexId];
      if (!tile) continue;
      const score =
        tile.yields.food
        + tile.yields.production
        + tile.yields.gold
        + tile.yields.science
        + tile.yields.culture
        + tile.yields.faith;
      if (score > bestScore) {
        bestScore = score;
        bestId = hexId;
      }
    }

    if (!bestId) return city;

    // Claim the tile: update the map and the city's territory set.
    updatedMap[bestId] = { ...updatedMap[bestId], ownerId: activePlayer.player_id };
    allTerritory.add(bestId);

    logMessages.push(`${city.name}'s borders expanded to ${bestId}.`);

    return {
      ...city,
      territory: [...city.territory, bestId],
      cultureAccumulated: 0,
    };
  });

  return {
    ...state,
    cities: updatedCities,
    map: updatedMap,
    log: [...state.log, ...logMessages],
  };
}
