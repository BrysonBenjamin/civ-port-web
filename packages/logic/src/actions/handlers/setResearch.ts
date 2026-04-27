/**
 * @module actions/handlers/setResearch
 * @description SET_RESEARCH action — set the active research target for a player (ADR-014).
 *
 * validate(): checks node exists, not already unlocked, all prerequisites met.
 * perform():  sets activeResearch; does NOT advance progress (that is done by runProgressionSystem).
 */

import type { GameState, GameAction, ValidationResult } from "../../types";
import { getActivePlayer } from "../../types";
import { TECH_NODES } from "../../systems/progression/techTree";
import { CIVIC_NODES } from "../../systems/progression/civicTree";
import { EMPTY_RESEARCH_PROGRESS } from "../../systems/progression/progressionTypes";

export interface SetResearchCommand {
  readonly type:   "SET_RESEARCH";
  readonly tree:   "science" | "culture";
  readonly nodeId: string;
}

export const SetResearchAction: GameAction<SetResearchCommand> = {
  id: "SET_RESEARCH",

  validate(state: GameState, params: SetResearchCommand): ValidationResult {
    const player  = getActivePlayer(state);
    const nodes   = params.tree === "science" ? TECH_NODES : CIVIC_NODES;
    const node    = nodes[params.nodeId];

    if (!node) {
      return { valid: false, reason: `Unknown ${params.tree} node: ${params.nodeId}.` };
    }

    const progress     = params.tree === "science" ? player.scienceProgress : player.cultureProgress;
    const unlockedNodes = progress?.unlockedNodes ?? [];

    if (unlockedNodes.includes(params.nodeId)) {
      return { valid: false, reason: `${params.nodeId} is already unlocked.` };
    }

    for (const prereq of node.prerequisites) {
      if (!unlockedNodes.includes(prereq)) {
        return {
          valid:  false,
          reason: `Prerequisite not met: ${prereq} must be unlocked before ${params.nodeId}.`,
        };
      }
    }

    return { valid: true };
  },

  perform(state: GameState, params: SetResearchCommand): GameState {
    const player      = getActivePlayer(state);
    const progressKey = params.tree === "science" ? "scienceProgress" : "cultureProgress";
    const nodes       = params.tree === "science" ? TECH_NODES : CIVIC_NODES;
    const node        = nodes[params.nodeId]!;

    const currentProgress =
      params.tree === "science"
        ? player.scienceProgress ?? EMPTY_RESEARCH_PROGRESS
        : player.cultureProgress ?? EMPTY_RESEARCH_PROGRESS;

    const updatedPlayer =
      progressKey === "scienceProgress"
        ? { ...player, scienceProgress: { ...currentProgress, activeResearch: params.nodeId } }
        : { ...player, cultureProgress: { ...currentProgress, activeResearch: params.nodeId } };

    return {
      ...state,
      players: state.players.map((p) =>
        p.player_id === player.player_id ? updatedPlayer : p
      ),
      log: [...state.log, `${player.name} begins researching ${node.name}.`],
    };
  },
};
