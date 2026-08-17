/**
 * @file src/actions/handlers/foundCity.ts
 * @description Player Action: Convert a SETTLER unit into a new City.
 *
 * LLM INSTRUCTIONS: Use HexMath.hexNeighbours for territory calculation.
 */

import type { GameAction, FoundCityCommand, City, District, HexId } from "../../types";
import { getActivePlayer, isWaterTerrain, slotKey } from "../../types";
import { STARTING_CITY_HOUSING } from "../../constants";
import { HexMath } from "../../utils";
import { dispatch } from "../../events/bus";

export const FoundCityAction: GameAction<FoundCityCommand> = {
  id: "FOUND_CITY",

  validate: (state, params) => {
    const unit = state.units.find((u) => u.unit_id === params.unit_id);
    if (!unit) return { valid: false, reason: `Unit ${params.unit_id} not found.` };

    if (unit.type_id !== "SETTLER")
      return { valid: false, reason: `Unit is not a SETTLER.` };

    const activePlayer = getActivePlayer(state);
    if (unit.owner_id !== activePlayer.player_id)
      return { valid: false, reason: `Unit does not belong to active player.` };

    const tile = state.map[unit.position];
    if (!tile) return { valid: false, reason: `Tile not found.` };
    if (tile.cityId !== null) return { valid: false, reason: `Tile already has a city.` };
    if (isWaterTerrain(tile.baseTerrain)) return { valid: false, reason: `Cannot settle on water.` };

    return { valid: true };
  },

  perform: (state, params) => {
    const unitIdx = state.units.findIndex((u) => u.unit_id === params.unit_id);
    const unit = state.units[unitIdx];
    const nextCityId = state.nextCityId + 1;
    const cityId = `city-${nextCityId}`;

    const wrapOptions = state.worldgen?.isWrapped
      ? { wrap: true as const, mapWidth: state.mapSize.width }
      : undefined;
    const tileCoord = HexMath.parseHexKey(unit.position);
    const neighbourIds = HexMath.hexNeighbours(tileCoord, wrapOptions).filter(
      (nId) => state.map[nId] !== undefined
    );
    const territory: HexId[] = [unit.position, ...neighbourIds];

    const cityCenterDistrictId = `${cityId}:CITY_CENTER:${unit.position}`;

    const newCity: City = {
      city_id: cityId,
      name: params.city_name,
      owner_id: unit.owner_id,
      position: unit.position,
      population: 1,
      housing: STARTING_CITY_HOUSING,
      production_queue: [],
      territory,
      workedTileIds: [],
      buildings: [],
      districtIds: [cityCenterDistrictId],
    };

    const cityCenterDistrict: District = {
      district_id: cityCenterDistrictId,
      city_id: cityId,
      type: "CITY_CENTER",
      hex_id: unit.position,
    };

    const updatedUnits = state.units.filter((_, i) => i !== unitIdx);
    const updatedMap = { ...state.map };
    const layerKey = slotKey(unit.unit_layer);
    const originSlots = state.unitSlots[unit.position] ?? {};
    const { [layerKey]: _vacated, ...remainingOriginSlots } = originSlots;
    const updatedUnitSlots = { ...state.unitSlots };

    if (Object.keys(remainingOriginSlots).length === 0) {
      delete updatedUnitSlots[unit.position];
    } else {
      updatedUnitSlots[unit.position] = remainingOriginSlots;
    }

    updatedMap[unit.position] = {
      ...updatedMap[unit.position],
      unitIds: updatedMap[unit.position].unitIds.filter((id: string) => id !== unit.unit_id),
      cityId,
      ownerId: unit.owner_id,
    };

    for (const hexId of neighbourIds) {
      if (updatedMap[hexId] && updatedMap[hexId].ownerId === null) {
        updatedMap[hexId] = { ...updatedMap[hexId], ownerId: unit.owner_id };
      }
    }

    const coord = HexMath.parseHexKey(unit.position);
    const nextState = {
      ...state,
      nextCityId,
      units: updatedUnits,
      cities: [...state.cities, newCity],
      districts: [...state.districts, cityCenterDistrict],
      map: updatedMap,
      unitSlots: updatedUnitSlots,
      log: [
        ...state.log,
        `City "${params.city_name}" founded at (${coord.q}, ${coord.r}) with ${territory.length} territory tiles.`,
      ],
    };

    return dispatch({ type: "CITY_FOUNDED", playerId: unit.owner_id, cityId }, nextState);
  },
};
