/**
 * @file src/actions/handlers/placeDistrict.ts
 * @description Player Action: Place a district on an owned city hex.
 *
 * Validation pipeline (see ADR-008):
 *   1. Player owns the city
 *   2. City owns the target hex
 *   3. No existing district on the target hex
 *   4. Type-specific geospatial rules (ENCAMPMENT distance, AQUEDUCT adjacency)
 */

import type {
  GameAction,
  PlaceDistrictCommand,
  District,
} from "../../types";
import { areHexesSeparatedByRiver } from "@civ/math";
import { getActivePlayer, isMountainRelief } from "../../types";
import { HexMath } from "../../utils";

export const PlaceDistrictAction: GameAction<PlaceDistrictCommand> = {
  id: "PLACE_DISTRICT",

  // ── PRE-CONDITIONS ─────────────────────────────────────────────────────────
  validate: (state, params) => {
    const { cityId, districtType, targetHex } = params;
    const targetHexId = HexMath.hexKey(targetHex);
    const activePlayer = getActivePlayer(state);
    const wrapOptions = state.worldgen?.isWrapped
      ? { wrap: true as const, mapWidth: state.mapSize.width }
      : undefined;

    if (params.playerId !== activePlayer.player_id)
      return {
        valid: false,
        reason: `Districts can only be placed for the active player.`,
      };

    // 1. Player owns the city
    const city = state.cities.find((c) => c.city_id === cityId);
    if (!city)
      return { valid: false, reason: `City "${cityId}" not found.` };
    if (city.owner_id !== activePlayer.player_id)
      return {
        valid: false,
        reason: `City "${city.name}" does not belong to the active player.`,
      };

    // 2. City owns the target hex
    if (!city.territory.includes(targetHexId))
      return {
        valid: false,
        reason: `Hex ${targetHexId} is not in ${city.name}'s territory.`,
      };

    // 3. No existing district on the target hex
    const occupant = state.districts.find((d) => d.hex_id === targetHexId);
    if (occupant)
      return {
        valid: false,
        reason: `Hex ${targetHexId} already has a ${occupant.type} district.`,
      };

    // CITY_CENTER is reserved — placed automatically on FOUND_CITY
    if (districtType === "CITY_CENTER")
      return {
        valid: false,
        reason: `CITY_CENTER is placed automatically when founding a city.`,
      };

    // 4. Type-specific geospatial rules
    if (districtType === "ENCAMPMENT") {
      for (const c of state.cities) {
        const centerCoord = HexMath.parseHexKey(c.position);
        if (HexMath.isAdjacent(targetHex, centerCoord, wrapOptions))
          return {
            valid: false,
            reason: `Encampment cannot be placed adjacent to a City Center.`,
          };
      }
    }

    if (districtType === "AQUEDUCT") {
      const neighbours = HexMath.hexNeighbours(targetHex, wrapOptions);
      const targetTile = state.map[targetHexId];
      const adjacentToMountain = neighbours.some((hexId) => {
        const tile = state.map[hexId];
        return tile ? isMountainRelief(tile) : false;
      });
      const adjacentToRiver = targetTile
        ? neighbours.some((hexId) => {
          const tile = state.map[hexId];
          return tile ? areHexesSeparatedByRiver(targetTile, tile) : false;
        })
        : false;
      if (!adjacentToMountain && !adjacentToRiver)
        return {
          valid: false,
          reason: `Aqueduct must be placed adjacent to a mountain hex or river edge.`,
        };
    }

    return { valid: true };
  },

  // ── EXECUTION ──────────────────────────────────────────────────────────────
  perform: (state, params) => {
    const { cityId, districtType, targetHex } = params;
    const targetHexId = HexMath.hexKey(targetHex);
    const city = state.cities.find((c) => c.city_id === cityId)!;

    // Deterministic ID — unique by definition (one district per hex)
    const districtId = `${cityId}:${districtType}:${targetHexId}`;

    const newDistrict: District = {
      district_id: districtId,
      city_id: cityId,
      type: districtType,
      hex_id: targetHexId,
    };

    const updatedCities = state.cities.map((c) =>
      c.city_id === cityId
        ? { ...c, districtIds: [...c.districtIds, districtId] }
        : c
    );

    return {
      ...state,
      cities: updatedCities,
      districts: [...state.districts, newDistrict],
      log: [
        ...state.log,
        `${city.name}: ${districtType} district placed at (${targetHex.q}, ${targetHex.r}).`,
      ],
    };
  },
};
