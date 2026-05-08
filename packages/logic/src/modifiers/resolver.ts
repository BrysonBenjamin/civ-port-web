/**
 * @module modifiers/resolver
 * @description Pure stat resolution pipeline (ADR-011).
 *
 * Resolution order:
 *   1. base  (caller-supplied)
 *   2. + Σ FLAT_ADD amounts
 *   3. × (1 + Σ PERCENT_ADD percents / 100)   — additive stacking
 *   4. SET_OVERRIDE value if any present (last entry wins)
 *   5. Math.floor(Math.max(0, result))
 */

import type { GameState } from "../types";
import type { ActiveModifier, ModifierScope, Requirement, StatName } from "./types";
import { hexNeighbours, parseHexKey } from "../utils/hexMath";
import { UNIT_BLUEPRINTS } from "../blueprints/data/units";

function resolveUnitBlueprintId(typeId: string): string | null {
  if (UNIT_BLUEPRINTS[typeId]) return typeId;

  const prefixed = `UNIT_${typeId}`;
  return UNIT_BLUEPRINTS[prefixed] ? prefixed : null;
}

// ─── Internal helpers ─────────────────────────────────────────────────────────

function getEntityPosition(entityId: string, state: GameState): string | undefined {
  const city = state.cities.find((c) => c.city_id === entityId);
  if (city) return city.position;
  const unit = state.units.find((u) => u.unit_id === entityId);
  return unit?.position;
}

function getEntityOwner(entityId: string, state: GameState): string | undefined {
  const city = state.cities.find((c) => c.city_id === entityId);
  if (city) return city.owner_id;
  const unit = state.units.find((u) => u.unit_id === entityId);
  return unit?.owner_id;
}

// ─── Requirement checker ──────────────────────────────────────────────────────

/**
 * Returns true if `req` is satisfied for the given entity in the current state.
 * Unknown requirement types return false (fail-safe).
 */
export function checkRequirement(
  entityId: string,
  req: Requirement,
  state: GameState,
): boolean {
  switch (req.type) {
    case "ALWAYS":
      return true;

    case "CITY_POPULATION_GTE": {
      const city = state.cities.find((c) => c.city_id === entityId);
      return city !== undefined && city.population >= req.threshold;
    }

    case "ENTITY_HAS_TAG": {
      const unit = state.units.find((u) => u.unit_id === entityId);
      return unit !== undefined && unit.tags.includes(req.tag);
    }

    case "ADJACENT_TO_TERRAIN": {
      const pos = getEntityPosition(entityId, state);
      if (!pos) return false;
      const coord = parseHexKey(pos);
      const wrapOptions = state.worldgen?.isWrapped
        ? { wrap: true as const, mapWidth: state.mapSize.width }
        : undefined;
      return hexNeighbours(coord, wrapOptions).some((n) => {
        const tile = state.map[n];
        return (
          tile !== undefined &&
          (tile.baseTerrain === req.terrain || tile.feature === req.terrain)
        );
      });
    }

    case "PLAYER_HAS_TECH": {
      const ownerId = getEntityOwner(entityId, state);
      if (!ownerId) return false;
      const player = state.players.find((p) => p.player_id === ownerId);
      return player !== undefined && player.techUnlocks[req.techId] === true;
    }

    default:
      return false;
  }
}

// ─── Scope matcher ────────────────────────────────────────────────────────────

/**
 * Returns true if `scope` covers `entityId` in the current state.
 */
export function scopeMatchesEntity(
  entityId: string,
  scope: ModifierScope,
  state: GameState,
): boolean {
  switch (scope.kind) {
    case "ENTITY":
      return scope.entityId === entityId;

    case "ALL_CITIES_OF_PLAYER": {
      const city = state.cities.find((c) => c.city_id === entityId);
      return city !== undefined && city.owner_id === scope.playerId;
    }

    case "ALL_UNITS_OF_PLAYER": {
      const unit = state.units.find((u) => u.unit_id === entityId);
      return unit !== undefined && unit.owner_id === scope.playerId;
    }

    case "ALL_UNITS_OF_TYPE": {
      const unit = state.units.find((u) => u.unit_id === entityId);
      const unitTypeId = unit ? resolveUnitBlueprintId(unit.type_id) ?? unit.type_id : null;
      return (
        unit !== undefined &&
        unit.owner_id === scope.playerId &&
        unitTypeId === (resolveUnitBlueprintId(scope.typeId) ?? scope.typeId)
      );
    }

    case "ALL_UNITS_OF_CLASS": {
      const unit = state.units.find((u) => u.unit_id === entityId);
      if (!unit || unit.owner_id !== scope.playerId) return false;

      const blueprintId = resolveUnitBlueprintId(unit.type_id);
      if (!blueprintId) return false;

      return UNIT_BLUEPRINTS[blueprintId].class === scope.unitClass;
    }

    case "GLOBAL":
      return true;
  }
}

// ─── Modifier filter ──────────────────────────────────────────────────────────

function applicableModifiers(
  entityId: string,
  stat: StatName,
  state: GameState,
): ActiveModifier[] {
  return state.activeModifiers.filter(
    (m) =>
      m.effect.stat === stat &&
      scopeMatchesEntity(entityId, m.scope, state) &&
      (m.requirement === undefined || checkRequirement(entityId, m.requirement, state)),
  );
}

// ─── Public resolver API ──────────────────────────────────────────────────────

/**
 * Compute the derived value for a single stat.
 *
 * @param entityId  - city_id or unit_id
 * @param stat      - stat name to resolve (e.g. STAT_CREDITS, "combat_strength")
 * @param base      - the raw base value from the entity blueprint / field
 * @param state     - current immutable game state
 * @returns         - floor(max(0, derived)) per ADR-011 step 6
 */
export function getDerivedStat(
  entityId: string,
  stat: StatName,
  base: number,
  state: GameState,
): number {
  const mods = applicableModifiers(entityId, stat, state);

  let flatSum    = 0;
  let percentSum = 0;
  let override: number | undefined;

  for (const m of mods) {
    if (m.effect.type === "FLAT_ADD")      flatSum    += m.effect.amount;
    else if (m.effect.type === "PERCENT_ADD")  percentSum += m.effect.percent;
    else if (m.effect.type === "SET_OVERRIDE") override    = m.effect.value;
  }

  const derived = (base + flatSum) * (1 + percentSum / 100);
  const result  = override ?? derived;
  return Math.floor(Math.max(0, result));
}

/**
 * Batch-resolve multiple stats for the same entity in one pass.
 */
export function getDerivedStats(
  entityId: string,
  bases: Partial<Record<StatName, number>>,
  state: GameState,
): Partial<Record<StatName, number>> {
  const result: Partial<Record<StatName, number>> = {};
  for (const [stat, base] of Object.entries(bases)) {
    if (base !== undefined) {
      result[stat] = getDerivedStat(entityId, stat, base, state);
    }
  }
  return result;
}
