/**
 * @module VisibilitySystem
 * @description END_TURN system: recompute per-player fog-of-war state from
 * friendly unit positions.
 *
 * First-pass rules:
 *   - Every player reveals from all of their units each tick.
 *   - Tiles currently in sight => "visible"
 *   - Tiles seen before but not currently in sight => "fog_of_war"
 *   - Never-seen tiles remain "unexplored"
 */

import type { GameState, HexId, Player, Unit, VisibilityState } from "../types";
import { hexArea, parseHexKey } from "../utils/hexMath";

const DEFAULT_UNIT_VISION_RADIUS = 1;

function unitVisionRadius(_unit: Unit): number {
  return DEFAULT_UNIT_VISION_RADIUS;
}

function collectVisibleHexesForPlayer(
  player: Player,
  units: readonly Unit[],
  map: GameState["map"],
): Set<HexId> {
  const visibleHexes = new Set<HexId>();

  for (const unit of units) {
    if (unit.owner_id !== player.player_id) continue;

    const area = hexArea(parseHexKey(unit.position), unitVisionRadius(unit));
    for (const hexId of area) {
      if (map[hexId]) visibleHexes.add(hexId);
    }
  }

  return visibleHexes;
}

function nextVisibilityState(
  previous: VisibilityState,
  currentlyVisible: boolean,
): VisibilityState {
  if (currentlyVisible) return "visible";
  return previous === "unexplored" ? "unexplored" : "fog_of_war";
}

function buildPlayerVisibility(
  player: Player,
  units: readonly Unit[],
  map: GameState["map"],
): Record<HexId, VisibilityState> {
  const visibleHexes = collectVisibleHexesForPlayer(player, units, map);
  const visibility: Record<HexId, VisibilityState> = {};

  for (const hexId of Object.keys(map)) {
    const previous = player.visibility[hexId] ?? "unexplored";
    visibility[hexId] = nextVisibilityState(previous, visibleHexes.has(hexId));
  }

  return visibility;
}

export function runVisibilitySystem(state: GameState): GameState {
  const updatedPlayers = state.players.map((player) => ({
    ...player,
    visibility: buildPlayerVisibility(player, state.units, state.map),
  }));

  return {
    ...state,
    players: updatedPlayers,
  };
}
