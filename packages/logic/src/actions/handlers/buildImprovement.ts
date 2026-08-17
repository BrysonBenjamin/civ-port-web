/**
 * @file src/actions/handlers/buildImprovement.ts
 * @description Player Action: Place an improvement on an owned tile.
 *
 * LLM INSTRUCTIONS: Use Economy helpers for any cost checks.
 */

import type { GameAction, BuildImprovementCommand, GameState, Improvement, YieldModifier, ImprovementType } from "../../types";
import { ZERO_YIELD, getActivePlayer } from "../../types";
import { dispatch } from "../../events/bus";
import { validateImprovementPlacement } from "../../utils/improvementValidation";

const IMPROVEMENT_YIELDS: Partial<Record<ImprovementType, YieldModifier>> = {
  farm:         { food: 1, production: 0, gold: 0, science: 0, culture: 0, faith: 0 },
  mine:         { food: 0, production: 1, gold: 1, science: 0, culture: 0, faith: 0 },
  quarry:       { food: 0, production: 1, gold: 2, science: 0, culture: 0, faith: 0 },
  solar_array:  { food: 0, production: 3, gold: 0, science: 0, culture: 0, faith: 0 },
  data_hub:     { food: 0, production: 0, gold: 0, science: 3, culture: 0, faith: 0 },
  trading_post: { food: 0, production: 0, gold: 3, science: 0, culture: 0, faith: 0 },
};

const IMPROVEMENT_HEALTH = 100;

function resolveImprovementYields(
  state: GameState,
  improvementType: ImprovementType,
): YieldModifier | undefined {
  if (state.rules !== undefined || state.runtimeContent !== undefined) {
    return state.runtimeContent?.improvements[improvementType]?.yieldChanges;
  }
  return IMPROVEMENT_YIELDS[improvementType] ?? ZERO_YIELD;
}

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
    if (resolveImprovementYields(state, params.improvement_type) === undefined)
      return { valid: false, reason: `Improvement ${params.improvement_type} is not available in the bound rules content.` };

    return { valid: true };
  },

  perform: (state, params) => {
    const tile = state.map[params.hex_id];
    const improvementYields = resolveImprovementYields(state, params.improvement_type)!;

    const newImprovement: Improvement = {
      type: params.improvement_type,
      health: IMPROVEMENT_HEALTH,
      maxHealth: IMPROVEMENT_HEALTH,
      yields: improvementYields,
    };

    const newState = {
      ...state,
      map: {
        ...state.map,
        [params.hex_id]: { ...tile, improvement: newImprovement },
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
