/**
 * @module systems/resources/resourceSystem
 * @description END_TURN system: accumulates strategic resources and applies
 * deficit penalties via the Modifier Engine (ADR-016).
 *
 * Per END_TURN for the active player:
 *   1. Strip all existing resource-deficit modifiers for this player.
 *   2. Count per-resource generation from owned improved tiles.
 *   3. Count per-resource maintenance from active units with requires_<X> tags.
 *   4. Update stockpiles (clamped to [0, MAX_RESOURCE_STOCKPILE]).
 *   5. Re-add deficit modifiers for any resource where amount = 0 and net < 0.
 *
 * Design rules:
 *   - No Math.random(). No mutations. Spread-only state updates.
 *   - Resource generation is driven by tile resource + compatible improvement,
 *     while only the ResourceLedger (plain amounts) lives in Player state.
 */

import type { GameState, ResourceStockpile, StrategicResourceType } from "../../types";
import type { ActiveModifier } from "../../modifiers/types";
import { getActivePlayer, isStrategicResource } from "../../types";
import { STAT_COMBAT_STRENGTH } from "../../modifiers/types";
import {
  MAX_RESOURCE_STOCKPILE,
  RESOURCE_DEFICIT_COMBAT_PENALTY,
  STRATEGIC_RESOURCE_EXTRACTION_RATE,
  STRATEGIC_RESOURCE_IMPROVEMENTS,
  UNIT_RESOURCE_MAINTENANCE,
} from "../../constants";

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Returns all tile hex IDs that belong to cities owned by playerId. */
function ownedCityTileIds(playerId: string, state: GameState): Set<string> {
  const ids = new Set<string>();
  for (const city of state.cities) {
    if (city.owner_id !== playerId) continue;
    for (const hexId of city.territory) ids.add(hexId);
  }
  return ids;
}

/**
 * Count how many of each resource the player generates this turn
 * from improvements on owned city-territory tiles.
 */
function computeGeneration(
  playerId: string,
  state: GameState,
): Partial<Record<StrategicResourceType, number>> {
  const result: Partial<Record<StrategicResourceType, number>> = {};
  const tileIds = ownedCityTileIds(playerId, state);

  for (const hexId of tileIds) {
    const tile = state.map[hexId];
    if (!tile?.improvement || !tile.resource || !isStrategicResource(tile.resource)) continue;
    const validImprovements = STRATEGIC_RESOURCE_IMPROVEMENTS[tile.resource];
    const improvementType = typeof tile.improvement === "string"
      ? tile.improvement
      : tile.improvement.type;
    if (!validImprovements.includes(improvementType)) continue;

    const extractionRate = STRATEGIC_RESOURCE_EXTRACTION_RATE[tile.resource] ?? 0;
    result[tile.resource] = (result[tile.resource] ?? 0) + extractionRate;
  }

  return result;
}

/**
 * Count how many of each resource the player's units consume this turn
 * via requires_<X> tags.
 */
function computeMaintenance(
  playerId: string,
  state: GameState,
): Partial<Record<StrategicResourceType, number>> {
  const result: Partial<Record<StrategicResourceType, number>> = {};

  for (const unit of state.units) {
    if (unit.owner_id !== playerId) continue;
    for (const tag of unit.tags) {
      const resource = UNIT_RESOURCE_MAINTENANCE[tag];
      if (!resource) continue;
      result[resource] = (result[resource] ?? 0) + 1;
    }
  }

  return result;
}

// ─── Deficit modifier ID convention ──────────────────────────────────────────

function deficitModifierId(resource: StrategicResourceType, playerId: string): string {
  return `resource:deficit:${resource}:${playerId}`;
}

function isDeficitModifierForPlayer(id: string, playerId: string): boolean {
  return id.startsWith("resource:deficit:") && id.endsWith(`:${playerId}`);
}

// ─── System entry point ───────────────────────────────────────────────────────

/**
 * END_TURN system: update strategic resource stockpiles and deficit modifiers
 * for the active player.
 */
export function runResourceSystem(state: GameState): GameState {
  const player    = getActivePlayer(state);
  const playerId  = player.player_id;
  const playerIdx = state.activePlayerIndex;

  // 1. Strip all existing resource-deficit modifiers for this player
  const cleanModifiers = state.activeModifiers.filter(
    (m) => !isDeficitModifierForPlayer(m.id, playerId),
  );

  // 2 & 3. Compute generation and maintenance
  const generation  = computeGeneration(playerId, state);
  const maintenance = computeMaintenance(playerId, state);

  // 4. All resource types in play this turn
  const allResources = new Set<StrategicResourceType>([
    ...(Object.keys(generation) as StrategicResourceType[]),
    ...(Object.keys(maintenance) as StrategicResourceType[]),
  ]);

  if (allResources.size === 0) {
    // Nothing to do — return early without touching state
    return state;
  }

  const currentLedger = player.resourceLedger ?? {};
  const newLedger: typeof currentLedger = { ...currentLedger };
  const newDeficitModifiers: ActiveModifier[] = [];
  const logLines: string[] = [];

  for (const resource of allResources) {
    const gen   = generation[resource]  ?? 0;
    const maint = maintenance[resource] ?? 0;
    const net   = gen - maint;

    const currentStockpile = currentLedger[resource];
    const currentAmount    = currentStockpile?.amount ?? 0;
    const newAmount        = Math.min(Math.max(0, currentAmount + net), MAX_RESOURCE_STOCKPILE);

    const updatedStockpile: ResourceStockpile = { amount: newAmount, cap: MAX_RESOURCE_STOCKPILE };
    newLedger[resource] = updatedStockpile;

    // 5. Deficit check: stockpile drained to 0 and we still owe maintenance
    if (newAmount === 0 && net < 0) {
      newDeficitModifiers.push({
        id:          deficitModifierId(resource, playerId),
        scope:       { kind: "ALL_UNITS_OF_PLAYER", playerId },
        requirement: { type: "ENTITY_HAS_TAG", tag: `requires_${resource}` },
        effect: {
          type:   "FLAT_ADD",
          stat:   STAT_COMBAT_STRENGTH,
          amount: RESOURCE_DEFICIT_COMBAT_PENALTY,
        },
      });
      logLines.push(
        `${player.name}: ${resource} deficit — units suffer ${RESOURCE_DEFICIT_COMBAT_PENALTY} combat strength.`,
      );
    }

    if (net !== 0) {
      logLines.push(
        `${player.name}: ${resource} ${net >= 0 ? "+" : ""}${net}/turn → stockpile ${newAmount}/${MAX_RESOURCE_STOCKPILE}.`,
      );
    }
  }

  const updatedPlayer = { ...player, resourceLedger: newLedger };

  return {
    ...state,
    activeModifiers: [...cleanModifiers, ...newDeficitModifiers],
    players: state.players.map((p, i) => (i === playerIdx ? updatedPlayer : p)),
    log: logLines.length > 0 ? [...state.log, ...logLines] : state.log,
  };
}
