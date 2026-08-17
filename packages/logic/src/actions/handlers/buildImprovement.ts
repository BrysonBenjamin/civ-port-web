/**
 * @file src/actions/handlers/buildImprovement.ts
 * @description Player Action: Place an improvement on an owned tile.
 *
 * LLM INSTRUCTIONS: Use Economy helpers for any cost checks.
 */

import type { GameAction, BuildImprovementCommand, Improvement } from "../../types";
import { getActivePlayer } from "../../types";
import { dispatch } from "../../events/bus";
import { validateImprovementPlacement } from "../../utils/improvementValidation";
import { getImprovementBaseYield } from "../../utils/improvementYields";
import { sumYields } from "../../utils/economyMath";

const IMPROVEMENT_HEALTH = 100;

export const BuildImprovementAction: GameAction<BuildImprovementCommand> = {
  id: "BUILD_IMPROVEMENT",

  validate: (state, params) => {
    const tile = state.map[params.hex_id];
    if (!tile) return { valid: false, reason: `Tile ${params.hex_id} not found.` };

    const activePlayer = getActivePlayer(state);
    if (tile.ownerId !== activePlayer.player_id)
      return { valid: false, reason: `Tile is not in your territory.` };
    if (tile.improvement !== null)
      return { valid: false, reason: `Tile already has an improvement.` };

    const placementError = validateImprovementPlacement(tile, params.improvement_type);
    if (placementError) {
      return { valid: false, reason: placementError };
    }

    return { valid: true };
  },

  perform: (state, params) => {
    const tile = state.map[params.hex_id];
    const improvementYields = getImprovementBaseYield(params.improvement_type);

    const newImprovement: Improvement = {
      type: params.improvement_type,
      health: IMPROVEMENT_HEALTH,
      maxHealth: IMPROVEMENT_HEALTH,
      yields: improvementYields,
    };

    const updatedTileYields = sumYields(tile.yields, improvementYields);

    const newState = {
      ...state,
      map: {
        ...state.map,
        [params.hex_id]: { ...tile, improvement: newImprovement, yields: updatedTileYields },
      },
      log: [...state.log, `${params.improvement_type} built at ${params.hex_id}.`],
    };

    // Fire TILE_IMPROVED so the Eureka system (and any future listeners) can react.
    return dispatch(
      {
        type:            "TILE_IMPROVED",
        playerId:        getActivePlayer(state).player_id,
        improvementType: params.improvement_type,
        hexId:           params.hex_id,
      },
      newState,
    );
  },
};
