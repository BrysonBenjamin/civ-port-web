/**
 * @module systems/progression/eurekaListener
 * @description Eureka/Inspiration blueprint definitions and event listener
 * registration (ADR-013).
 *
 * EurekaBlueprint.condition is a pure function that reads only the event
 * payload — no external state capture, no closures over mutable values.
 * Blueprints are static constants; only the awarded IDs live in GameState
 * (player.unlockedEurekas).
 */

import type { GameState } from "../../types";
import type { GameEvent } from "../../events/events";
import { register } from "../../events/bus";
import { applyEurekaBoostToProgress } from "./progressionSystem";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface EurekaReward {
  readonly type:    "EUREKA_BOOST";
  readonly techId:  string;
  readonly percent: number;   // boost percentage (e.g. 40 = +40% research progress)
}

export interface EurekaBlueprint {
  readonly id:           string;
  readonly name:         string;
  readonly triggerEvent: GameEvent["type"];
  readonly condition:    (event: GameEvent) => boolean;
  readonly reward:       EurekaReward;
}

// ─── Blueprint Dictionary ─────────────────────────────────────────────────────
//
// Conditions are pure functions: they read only the event payload argument.
// Adding a new Eureka = a new entry here; zero handler changes required.

export const EUREKA_BLUEPRINTS: readonly EurekaBlueprint[] = [
  {
    id:           "MASONRY",
    name:         "Masonry",
    triggerEvent: "TILE_IMPROVED",
    condition:    (e) => e.type === "TILE_IMPROVED" && e.improvementType === "quarry",
    reward:       { type: "EUREKA_BOOST", techId: "MASONRY", percent: 40 },
  },
  {
    id:           "MINING",
    name:         "Mining",
    triggerEvent: "TILE_IMPROVED",
    condition:    (e) => e.type === "TILE_IMPROVED" && e.improvementType === "mine",
    reward:       { type: "EUREKA_BOOST", techId: "MINING", percent: 40 },
  },
  {
    id:           "ANIMAL_HUSBANDRY",
    name:         "Animal Husbandry",
    triggerEvent: "TILE_IMPROVED",
    condition:    (e) => e.type === "TILE_IMPROVED" && e.improvementType === "farm",
    reward:       { type: "EUREKA_BOOST", techId: "ANIMAL_HUSBANDRY", percent: 40 },
  },
  {
    id:           "MILITARY_TRADITION",
    name:         "Military Tradition",
    triggerEvent: "COMBAT_WON",
    condition:    (_e) => true,   // any combat victory
    reward:       { type: "EUREKA_BOOST", techId: "BRONZE_WORKING", percent: 40 },
  },
  {
    id:           "URBANIZATION",
    name:         "Urbanization",
    triggerEvent: "CITY_FOUNDED",
    condition:    (_e) => true,   // any city founded
    reward:       { type: "EUREKA_BOOST", techId: "POTTERY", percent: 40 },
  },
] as const;

// ─── State mutation helper ────────────────────────────────────────────────────

function awardEureka(
  state: GameState,
  playerId: string,
  blueprint: EurekaBlueprint,
): GameState {
  const playerIdx = state.players.findIndex((p) => p.player_id === playerId);
  if (playerIdx === -1) return state;

  const player = state.players[playerIdx];

  // Idempotent: do not award the same Eureka twice
  if (player.unlockedEurekas.includes(blueprint.id)) return state;

  const updatedPlayer = {
    ...player,
    unlockedEurekas: [...player.unlockedEurekas, blueprint.id],
  };

  let newState: GameState = {
    ...state,
    players: state.players.map((p, i) => (i === playerIdx ? updatedPlayer : p)),
    log: [
      ...state.log,
      `Eureka! ${blueprint.name} unlocked by ${player.name}.`,
    ],
  };

  // Apply the research boost (ADR-014). May instantly unlock the node
  // if accumulated progress now meets or exceeds the node cost.
  newState = applyEurekaBoostToProgress(
    newState,
    playerId,
    blueprint.reward.techId,
    blueprint.reward.percent,
  );

  return newState;
}

// ─── Listener registration ────────────────────────────────────────────────────

/**
 * Register all Eureka listeners on the event bus.
 * Called exclusively by setupEventBus() — do not call directly.
 *
 * One listener is registered per event type that any Eureka listens to.
 * Each listener iterates the relevant blueprints and awards matching ones.
 */
export function registerEurekaListeners(): void {
  // One listener per blueprint, in EUREKA_BLUEPRINTS array order.
  // The bus appends each to the per-event-type array in that same order,
  // guaranteeing deterministic execution without any Map/Set grouping.
  for (const bp of EUREKA_BLUEPRINTS) {
    register(bp.triggerEvent as GameEvent["type"], (event, state) => {
      if (!bp.condition(event)) return state;
      return awardEureka(state, event.playerId, bp);
    });
  }
}
