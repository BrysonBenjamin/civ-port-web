/**
 * @file src/actions/handlers/move.ts
 * @description Player Action: Move a unit to an adjacent hex.
 *
 * Sprint 1.3: Slot-aware stacking validation replaces the old blanket
 * "friendly-on-tile" check. A military unit cannot enter a hex whose
 * MILITARY slot is taken; a civilian can enter that same hex freely.
 *
 * Invariant maintained by perform():
 *   unitSlots[hexId] values === map[hexId].unitIds  (same IDs, different shape)
 */

import type { GameAction, MoveUnitCommand, HexId, UnitSlots } from "../../types";
import { getActivePlayer, isHillRelief, isMountainRelief, isWaterTerrain, slotKey } from "../../types";
import { HexMath } from "../../utils";

export const MoveAction: GameAction<MoveUnitCommand> = {
  id: "MOVE_UNIT",

  // ── PRE-CONDITIONS ────────────────────────────────────────────────────────
  validate: (state, params) => {
    const unit = state.units.find((u) => u.unit_id === params.unit_id);
    if (!unit) return { valid: false, reason: `Unit ${params.unit_id} not found.` };

    const activePlayer = getActivePlayer(state);
    if (unit.owner_id !== activePlayer.player_id)
      return { valid: false, reason: `Unit does not belong to active player.` };

    // Berserk rush bonus
    let effectiveMovement = unit.movement_remaining;
    if (unit.tags.includes("berserk_rush")) {
      effectiveMovement += (unit.max_health - unit.current_health) / unit.max_health;
    }
    if (effectiveMovement <= 0)
      return { valid: false, reason: `No movement remaining.` };

    const destTile = state.map[params.target_hex];
    if (!destTile)
      return { valid: false, reason: `Destination ${params.target_hex} is off-map.` };

    if (isMountainRelief(destTile))
      return { valid: false, reason: `Mountains are impassable.` };

    if (isWaterTerrain(destTile.baseTerrain) && !unit.tags.includes("double_movement_on_water"))
      return { valid: false, reason: `Water is impassable without water movement.` };

    // ── Layer-aware slot check (ADR-010) ─────────────────────────────────────
    // Only the matching layer slot is checked. A CIVILIAN may freely enter a
    // hex that holds a MILITARY unit, and vice versa.
    const destSlots = state.unitSlots[params.target_hex] ?? {};
    const occupant = destSlots[slotKey(unit.unit_layer)];
    if (occupant) {
      return {
        valid: false,
        reason: `Destination ${params.target_hex} already has a unit in the ${unit.unit_layer} layer.`,
      };
    }

    const wrapOptions = state.worldgen?.isWrapped
      ? { wrap: true as const, mapWidth: state.mapSize.width }
      : undefined;
    const originCoord = HexMath.parseHexKey(unit.position);
    const destCoord = HexMath.parseHexKey(params.target_hex);
    if (!HexMath.isAdjacent(originCoord, destCoord, wrapOptions))
      return { valid: false, reason: `Destination not adjacent.` };

    return { valid: true };
  },

  // ── EXECUTION ─────────────────────────────────────────────────────────────
  perform: (state, params) => {
    const unitIdx = state.units.findIndex((u) => u.unit_id === params.unit_id);
    const unit = state.units[unitIdx];
    const destTile = state.map[params.target_hex];
    const originHexId = unit.position;
    const slot = slotKey(unit.unit_layer);

    // Movement cost calculation
    let moveCost = 1;
    if (isWaterTerrain(destTile.baseTerrain) && unit.tags.includes("double_movement_on_water")) {
      moveCost = 0.5;
    }
    if (
      (destTile.feature === "woods" || destTile.feature === "rainforest") &&
      !unit.tags.includes("ignores_forest_penalty")
    ) {
      moveCost = 2;
    }
    if (isHillRelief(destTile)) moveCost = 1.5;
    if (destTile.feature === "marsh") moveCost = 2;

    // 1. Update unit entity
    const updatedUnits = state.units.map((u, i) =>
      i === unitIdx
        ? {
            ...u,
            position: params.target_hex as HexId,
            movement_remaining: Math.max(0, u.movement_remaining - moveCost),
          }
        : u
    );

    // 2. Update Tile.unitIds (rendering / fog-of-war layer)
    const updatedMap = {
      ...state.map,
      [originHexId]: {
      ...state.map[originHexId],
      unitIds: state.map[originHexId].unitIds.filter((id: string) => id !== unit.unit_id),
    },
      [params.target_hex]: {
        ...destTile,
        unitIds: [...destTile.unitIds, unit.unit_id],
      },
    };

    // 3. Update unitSlots (slot logic layer — ADR-010)
    //    Remove the slot from origin; add it at destination.
    const originSlots = state.unitSlots[originHexId] ?? {};
    const { [slot]: _vacated, ...remainingOriginSlots } = originSlots;

    const destSlots = state.unitSlots[params.target_hex] ?? {};
    const updatedDestSlots: UnitSlots = { ...destSlots, [slot]: unit.unit_id };

    const updatedUnitSlots: Record<HexId, UnitSlots> = {
      ...state.unitSlots,
      [params.target_hex]: updatedDestSlots,
    };

    // Prune the origin entry if the slot object is now empty
    if (Object.keys(remainingOriginSlots).length === 0) {
      delete updatedUnitSlots[originHexId];
    } else {
      updatedUnitSlots[originHexId] = remainingOriginSlots as UnitSlots;
    }

    const destCoord = HexMath.parseHexKey(params.target_hex);
    return {
      ...state,
      units: updatedUnits,
      map: updatedMap,
      unitSlots: updatedUnitSlots,
      log: [...state.log, `${unit.type_id} moved to (${destCoord.q}, ${destCoord.r}).`],
    };
  },
};
