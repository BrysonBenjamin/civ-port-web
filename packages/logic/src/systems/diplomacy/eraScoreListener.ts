/**
 * @module systems/diplomacy/eraScoreListener
 * @description Historic Moment blueprint definitions and event listener
 * registration for the Era Score system (ADR-018).
 *
 * Mirrors the Eureka blueprint pattern (ADR-013/eurekaListener):
 *   - Static HISTORIC_MOMENT_BLUEPRINTS array — never enters GameState.
 *   - player.historicMoments tracks awarded non-repeatable moment IDs.
 *   - player.eraScore accumulates the integer awards.
 *
 * Design rules:
 *   - No Math.random(). Pure functions only.
 *   - `repeatable: false` — idempotent (awarded once per player per game).
 *   - `repeatable: true`  — awarded every time the trigger fires.
 */

import type { GameState } from "../../types";
import type { GameEvent } from "../../events/events";
import { register } from "../../events/bus";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface HistoricMomentBlueprint {
  readonly id:           string;
  readonly name:         string;
  readonly triggerEvent: GameEvent["type"];
  readonly condition?:   (event: GameEvent, state: GameState) => boolean;
  readonly eraScore:     number;
  /** false = once per player (idempotent); true = awarded every occurrence */
  readonly repeatable:   boolean;
}

// ─── Blueprint Dictionary ─────────────────────────────────────────────────────
//
// Adding a new historic moment = a new entry here. Zero handler changes required.

export const HISTORIC_MOMENT_BLUEPRINTS: readonly HistoricMomentBlueprint[] = [
  {
    id:           "FIRST_CONTACT",
    name:         "First Contact",
    triggerEvent: "MET_NEW_CIV",
    eraScore:     3,
    repeatable:   false,   // only once in the whole game (meeting ANY civ for the first time)
  },
  {
    id:           "CAMP_CLEARED",
    name:         "Camp Cleared",
    triggerEvent: "CAMP_CLEARED",
    eraScore:     3,
    repeatable:   true,    // awarded each time a camp is cleared
  },
  {
    id:           "UNIQUE_UNIT_BUILT",
    name:         "Unique Unit Fielded",
    triggerEvent: "UNIQUE_UNIT_BUILT",
    eraScore:     5,
    repeatable:   false,   // once per unitTypeId-player combination would be ideal,
                           // but for simplicity: once per player per game
  },
  {
    id:           "FIRST_CITY",
    name:         "First City Founded",
    triggerEvent: "CITY_FOUNDED",
    eraScore:     3,
    repeatable:   false,   // only the very first city counts as an era moment
  },
] as const;

// ─── State mutation helper ────────────────────────────────────────────────────

function awardHistoricMoment(
  state:     GameState,
  playerId:  string,
  blueprint: HistoricMomentBlueprint,
): GameState {
  const player = state.players.find((p) => p.player_id === playerId);
  if (!player) return state;

  const alreadyAwarded = (player.historicMoments ?? []).includes(blueprint.id);
  if (!blueprint.repeatable && alreadyAwarded) return state;

  const updatedPlayer = {
    ...player,
    eraScore: (player.eraScore ?? 0) + blueprint.eraScore,
    historicMoments: blueprint.repeatable
      ? (player.historicMoments ?? [])
      : [...(player.historicMoments ?? []), blueprint.id],
  };

  return {
    ...state,
    players: state.players.map((p) =>
      p.player_id === playerId ? updatedPlayer : p,
    ),
    log: [
      ...state.log,
      `Historic Moment: "${blueprint.name}" — ${player.name} earns ${blueprint.eraScore} Era Score.`,
    ],
  };
}

// ─── Listener registration ────────────────────────────────────────────────────

/**
 * Register all Historic Moment listeners on the event bus.
 * Called exclusively by setupEventBus() — do not call directly.
 */
export function registerEraScoreListeners(): void {
  for (const bp of HISTORIC_MOMENT_BLUEPRINTS) {
    register(bp.triggerEvent as GameEvent["type"], (event, state) => {
      if (bp.condition && !bp.condition(event, state)) return state;
      return awardHistoricMoment(state, event.playerId, bp);
    });
  }
}
