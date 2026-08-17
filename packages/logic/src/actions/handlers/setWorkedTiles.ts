/**
 * @file setWorkedTiles.ts
 * @description Atomically replace a city's assigned non-center worked tiles.
 *
 * The city center is always worked implicitly and must not be included in the
 * command. Validation is complete before perform() constructs a new city.
 */

import type { GameAction, SetWorkedTilesCommand } from "../../types";
import { getActivePlayer, isMountainRelief } from "../../types";
import { HexMath } from "../../utils";

export const SetWorkedTilesAction: GameAction<SetWorkedTilesCommand> = {
  id: "SET_WORKED_TILES",

  validate: (state, params) => {
    const city = state.cities.find((candidate) => candidate.city_id === params.cityId);
    if (!city) {
      return { valid: false, reason: `City ${params.cityId} not found.` };
    }

    const activePlayer = getActivePlayer(state);
    if (city.owner_id !== activePlayer.player_id) {
      return { valid: false, reason: `City does not belong to active player.` };
    }

    if (params.workedTileIds.length > city.population) {
      return {
        valid: false,
        reason: `City population ${city.population} cannot work ${params.workedTileIds.length} non-center tiles.`,
      };
    }

    const uniqueIds = new Set(params.workedTileIds);
    if (uniqueIds.size !== params.workedTileIds.length) {
      return { valid: false, reason: `Worked tile assignments must be unique.` };
    }

    const assignedElsewhere = new Set(
      state.cities
        .filter((candidate) => candidate.city_id !== city.city_id)
        .flatMap((candidate) => candidate.workedTileIds ?? []),
    );
    const center = HexMath.parseHexKey(city.position);
    const wrapOptions = state.worldgen?.isWrapped
      ? { wrap: true as const, mapWidth: state.mapSize.width }
      : undefined;

    for (const hexId of params.workedTileIds) {
      if (hexId === city.position) {
        return { valid: false, reason: `The city center is worked automatically.` };
      }

      const tile = state.map[hexId];
      if (!tile) {
        return { valid: false, reason: `Tile ${hexId} not found.` };
      }
      if (!city.territory.includes(hexId) || tile.ownerId !== city.owner_id) {
        return { valid: false, reason: `Tile ${hexId} is not owned by ${city.name}.` };
      }
      if (
        HexMath.hexDistance(center, HexMath.parseHexKey(hexId), wrapOptions) > 3
      ) {
        return { valid: false, reason: `Tile ${hexId} is outside the city's workable radius.` };
      }
      if (isMountainRelief(tile) || tile.baseTerrain === "ocean") {
        return { valid: false, reason: `Tile ${hexId} is not workable.` };
      }
      if (assignedElsewhere.has(hexId)) {
        return { valid: false, reason: `Tile ${hexId} is already worked by another city.` };
      }
    }

    return { valid: true };
  },

  perform: (state, params) => ({
    ...state,
    cities: state.cities.map((city) =>
      city.city_id === params.cityId
        ? { ...city, workedTileIds: [...params.workedTileIds] }
        : city,
    ),
  }),
};
