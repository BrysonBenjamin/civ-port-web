/**
 * @module actions/handlers/declareWar
 * @description DECLARE_WAR action handler (ADR-018).
 *
 * Dispatches a WAR_DECLARED event; the registered grievance listener
 * in grievanceSystem.ts applies the actual grievance points to the victim.
 * This keeps the action handler free of diplomacy system knowledge.
 */

import type { GameState, GameAction, ValidationResult } from "../../types";
import type { DeclareWarCommand } from "../../types";
import { getActivePlayer } from "../../types";
import { dispatch } from "../../events/bus";

function normalizeArgs(
  stateOrParams: GameState | DeclareWarCommand,
  paramsOrState: GameState | DeclareWarCommand,
): { state: GameState; params: DeclareWarCommand } {
  if ("players" in stateOrParams) {
    return {
      state: stateOrParams,
      params: paramsOrState as DeclareWarCommand,
    };
  }

  return {
    state: paramsOrState as GameState,
    params: stateOrParams,
  };
}

export const DeclareWarAction: GameAction<DeclareWarCommand> = {
  id: "DECLARE_WAR",

  validate(
    stateOrParams: GameState | DeclareWarCommand,
    paramsOrState: GameState | DeclareWarCommand,
  ): ValidationResult {
    const { state, params } = normalizeArgs(stateOrParams, paramsOrState);
    const activePlayer = getActivePlayer(state);

    if (params.targetPlayerId === activePlayer.player_id) {
      return { valid: false, reason: "Cannot declare war on yourself." };
    }

    const targetExists = state.players.some(
      (p) => p.player_id === params.targetPlayerId,
    );
    if (!targetExists) {
      return { valid: false, reason: `Player '${params.targetPlayerId}' does not exist.` };
    }

    return { valid: true };
  },

  perform(
    stateOrParams: GameState | DeclareWarCommand,
    paramsOrState: GameState | DeclareWarCommand,
  ): GameState {
    const { state, params } = normalizeArgs(stateOrParams, paramsOrState);
    const activePlayer = getActivePlayer(state);

    return dispatch(
      {
        type:     "WAR_DECLARED",
        playerId: activePlayer.player_id,
        targetId: params.targetPlayerId,
        warType:  params.warType,
      },
      state,
    );
  },
};
