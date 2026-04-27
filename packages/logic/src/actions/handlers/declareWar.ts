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

export const DeclareWarAction: GameAction<DeclareWarCommand> = {
  id: "DECLARE_WAR",

  validate(params: DeclareWarCommand, state: GameState): ValidationResult {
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

  perform(params: DeclareWarCommand, state: GameState): GameState {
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
