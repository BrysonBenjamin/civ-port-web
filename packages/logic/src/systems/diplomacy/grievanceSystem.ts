/**
 * @module systems/diplomacy/grievanceSystem
 * @description END_TURN system: decays grievances on the active player's ledger
 * and registers the WAR_DECLARED event listener that applies initial grievances
 * (ADR-018).
 *
 * Design rules:
 *   - No Math.random(). No side effects outside of state spreads.
 *   - Only the active player's grievances are decayed per tick (consistent with
 *     all other end-of-turn systems).
 *   - Entries that decay to ≤ 0 are removed from the map entirely (no phantom keys).
 *   - WAR_DECLARED listener is registered once in setupEventBus(); the action
 *     handler dispatches the event and this listener updates victim.grievances.
 */

import type { GameState } from "../../types";
import { getActivePlayer } from "../../types";
import { register } from "../../events/bus";
import {
  GRIEVANCE_DECAY_PER_TURN,
  SURPRISE_WAR_GRIEVANCES,
  FORMAL_WAR_GRIEVANCES,
  ERA_THRESHOLDS,
} from "../../constants";

// ─── END_TURN system entry point ──────────────────────────────────────────────

/**
 * END_TURN system: decay the active player's grievance ledger.
 * Also advances currentEra if eraScore meets the golden/normal threshold.
 */
export function runGrievanceDecaySystem(state: GameState): GameState {
  const activePlayer = getActivePlayer(state);

  const currentGrievances = activePlayer.grievances ?? {};
  const decayedGrievances: Record<string, number> = {};

  for (const [aggressorId, points] of Object.entries(currentGrievances)) {
    const remaining = points - GRIEVANCE_DECAY_PER_TURN;
    if (remaining > 0) {
      decayedGrievances[aggressorId] = remaining;
    }
    // entries at ≤ 0 are omitted (removed from ledger)
  }

  // Era advancement: check if accumulated eraScore crosses a threshold
  const currentEra  = activePlayer.currentEra ?? 0;
  const eraScore    = activePlayer.eraScore   ?? 0;
  const thresholds  = ERA_THRESHOLDS[currentEra];
  const shouldAdvance = thresholds !== undefined && eraScore >= thresholds.normal;
  const nextEra       = shouldAdvance ? currentEra + 1 : currentEra;

  const updatedPlayer = {
    ...activePlayer,
    grievances:  decayedGrievances,
    currentEra:  nextEra,
    // Reset eraScore when advancing to next era (same as Civ6 rule)
    eraScore:    shouldAdvance ? 0 : eraScore,
  };

  return {
    ...state,
    players: state.players.map((p) =>
      p.player_id === activePlayer.player_id ? updatedPlayer : p,
    ),
  };
}

// ─── Event bus listener registration ─────────────────────────────────────────

/**
 * Register the WAR_DECLARED listener.
 * Called once from setupEventBus() — do not call directly from action handlers.
 */
export function registerGrievanceLedgerListeners(): void {
  register("WAR_DECLARED", (event, state) => {
    if (event.type !== "WAR_DECLARED") return state;

    const { playerId: aggressorId, targetId: victimId, warType } = event;
    const grievanceAmount =
      warType === "SURPRISE" ? SURPRISE_WAR_GRIEVANCES : FORMAL_WAR_GRIEVANCES;

    const victim = state.players.find((p) => p.player_id === victimId);
    if (!victim) return state;

    const currentGrievances  = victim.grievances ?? {};
    const existingGrievances = currentGrievances[aggressorId] ?? 0;

    const updatedVictim = {
      ...victim,
      grievances: {
        ...currentGrievances,
        [aggressorId]: existingGrievances + grievanceAmount,
      },
    };

    return {
      ...state,
      players: state.players.map((p) =>
        p.player_id === victimId ? updatedVictim : p,
      ),
    };
  });
}
