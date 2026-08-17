/**
 * @file src/actions/handlers/attack.ts
 * @description Player Action: Attack an enemy unit.
 *
 * LLM INSTRUCTIONS: Use HexMath.hexDistance for range checks.
 * Check tags[] for combat modifiers (ranged_attack, fortified, flanking).
 */

import type { GameAction, AttackCommand, GameState, Unit, UnitSlots } from "../../types";
import { getActivePlayer, slotKey } from "../../types";
import { HexMath } from "../../utils";
import { dispatch } from "../../events/bus";

function removeUnitFromMap(
  map: GameState["map"],
  unit: Unit,
): GameState["map"] {
  const tile = map[unit.position];
  if (!tile || !tile.unitIds.includes(unit.unit_id)) return map;

  return {
    ...map,
    [unit.position]: {
      ...tile,
      unitIds: tile.unitIds.filter((id) => id !== unit.unit_id),
    },
  };
}

function addUnitToMap(
  map: GameState["map"],
  unit: Unit,
): GameState["map"] {
  const tile = map[unit.position];
  if (!tile || tile.unitIds.includes(unit.unit_id)) return map;

  return {
    ...map,
    [unit.position]: {
      ...tile,
      unitIds: [...tile.unitIds, unit.unit_id],
    },
  };
}

function removeUnitFromSlots(
  unitSlots: GameState["unitSlots"],
  unit: Unit,
): GameState["unitSlots"] {
  const positionSlots = unitSlots[unit.position];
  if (!positionSlots) return unitSlots;

  const remaining = Object.fromEntries(
    Object.entries(positionSlots).filter(([, unitId]) => unitId !== unit.unit_id),
  ) as UnitSlots;
  if (Object.keys(remaining).length === Object.keys(positionSlots).length) {
    return unitSlots;
  }

  const remainingHexes = Object.fromEntries(
    Object.entries(unitSlots).filter(([hexId]) => hexId !== unit.position),
  );
  return Object.keys(remaining).length === 0
    ? remainingHexes
    : { ...remainingHexes, [unit.position]: remaining };
}

function addUnitToSlots(
  unitSlots: GameState["unitSlots"],
  unit: Unit,
): GameState["unitSlots"] {
  const slot = slotKey(unit.unit_layer);
  return {
    ...unitSlots,
    [unit.position]: {
      ...(unitSlots[unit.position] ?? {}),
      [slot]: unit.unit_id,
    },
  };
}

export const AttackAction: GameAction<AttackCommand> = {
  id: "ATTACK",

  validate: (state, params) => {
    const attacker = state.units.find((u) => u.unit_id === params.attacker_id);
    const target = state.units.find((u) => u.unit_id === params.target_id);

    if (!attacker) return { valid: false, reason: `Attacker ${params.attacker_id} not found.` };
    if (!target) return { valid: false, reason: `Target ${params.target_id} not found.` };

    const activePlayer = getActivePlayer(state);
    if (attacker.owner_id !== activePlayer.player_id)
      return { valid: false, reason: `Attacker does not belong to active player.` };
    if (attacker.owner_id === target.owner_id)
      return { valid: false, reason: `Cannot attack own unit.` };
    if (attacker.movement_remaining <= 0)
      return { valid: false, reason: `Attacker has no movement remaining.` };

    const wrapOptions = state.worldgen?.isWrapped
      ? { wrap: true as const, mapWidth: state.mapSize.width }
      : undefined;
    const attackerCoord = HexMath.parseHexKey(attacker.position);
    const targetCoord = HexMath.parseHexKey(target.position);
    const dist = HexMath.hexDistance(attackerCoord, targetCoord, wrapOptions);
    const isRanged = attacker.tags.includes("ranged_attack");
    const maxRange = isRanged ? 2 : 1;

    if (dist > maxRange)
      return { valid: false, reason: `Target out of range (dist=${dist}, range=${maxRange}).` };

    return { valid: true };
  },

  perform: (state, params) => {
    const attacker = state.units.find((unit) => unit.unit_id === params.attacker_id)!;
    const target = state.units.find((unit) => unit.unit_id === params.target_id)!;
    const isRanged = attacker.tags.includes("ranged_attack");

    // Tag-based modifiers
    let attackMultiplier = 1;
    let defenseMultiplier = 1;
    if (attacker.tags.includes("flanking")) attackMultiplier += 0.25;
    if (target.tags.includes("fortified")) defenseMultiplier += 0.5;

    const effectiveAttack = attacker.base_strength * attackMultiplier;
    const effectiveDefense = target.base_strength * defenseMultiplier;
    const attackDamage = Math.max(1, Math.round(effectiveAttack - effectiveDefense / 2));
    const retaliateDamage = isRanged
      ? 0
      : Math.max(1, Math.round(effectiveDefense / 2 - effectiveAttack / 4));

    const newTargetHp = target.current_health - attackDamage;
    const newAttackerHp = attacker.current_health - retaliateDamage;
    const xpGain = 5;

    const logMessages: string[] = [
      ...state.log,
      `${attacker.type_id} attacks ${target.type_id} for ${attackDamage} damage.`,
    ];
    if (retaliateDamage > 0) {
      logMessages.push(`${target.type_id} retaliates for ${retaliateDamage} damage.`);
    }

    let updatedUnits: GameState["units"] = state.units;
    let updatedMap = state.map;
    let updatedUnitSlots = state.unitSlots;

    const targetKilled = newTargetHp <= 0;
    const attackerKilled = newAttackerHp <= 0;

    // Resolve target
    if (targetKilled) {
      logMessages.push(`${target.type_id} destroyed!`);
      updatedMap = removeUnitFromMap(updatedMap, target);
      updatedUnitSlots = removeUnitFromSlots(updatedUnitSlots, target);
      updatedUnits = updatedUnits.filter((unit) => unit.unit_id !== target.unit_id);
    } else {
      updatedUnits = updatedUnits.map((unit) =>
        unit.unit_id === target.unit_id ? { ...unit, current_health: newTargetHp } : unit
      );
    }

    // Resolve attacker
    if (attackerKilled) {
      logMessages.push(`${attacker.type_id} destroyed in retaliation!`);
      updatedMap = removeUnitFromMap(updatedMap, attacker);
      updatedUnitSlots = removeUnitFromSlots(updatedUnitSlots, attacker);
      updatedUnits = updatedUnits.filter((unit) => unit.unit_id !== params.attacker_id);
    } else {
      updatedUnits = updatedUnits.map((unit) =>
        unit.unit_id === params.attacker_id
          ? {
              ...unit,
              current_health: newAttackerHp,
              experience_points: unit.experience_points + xpGain,
              movement_remaining: 0,
            }
          : unit
      );
    }

    const shouldAdvance = targetKilled
      && !attackerKilled
      && !isRanged
      && attacker.position !== target.position;
    if (shouldAdvance) {
      const attackerSlot = slotKey(attacker.unit_layer);
      const destinationOccupant = updatedUnitSlots[target.position]?.[attackerSlot];
      if (destinationOccupant === undefined) {
        const advancedAttacker: Unit = {
          ...attacker,
          position: target.position,
          current_health: newAttackerHp,
          experience_points: attacker.experience_points + xpGain,
          movement_remaining: 0,
        };
        updatedUnits = updatedUnits.map((unit) =>
          unit.unit_id === attacker.unit_id ? advancedAttacker : unit,
        );
        updatedMap = addUnitToMap(removeUnitFromMap(updatedMap, attacker), advancedAttacker);
        updatedUnitSlots = addUnitToSlots(
          removeUnitFromSlots(updatedUnitSlots, attacker),
          advancedAttacker,
        );
        logMessages.push(`${attacker.type_id} advances into ${target.position}.`);
      } else {
        logMessages.push(
          `${attacker.type_id} cannot advance because its destination layer is occupied.`,
        );
      }
    }

    let nextState: GameState = {
      ...state,
      units: updatedUnits,
      map: updatedMap,
      unitSlots: updatedUnitSlots,
      log: logMessages,
    };

    // Emit combat events for listeners (Eureka, Era Score, etc.)
    if (targetKilled) {
      nextState = dispatch(
        { type: "UNIT_KILLED", playerId: attacker.owner_id, unitTypeId: target.type_id },
        nextState,
      );
    }
    if (!attackerKilled && targetKilled) {
      nextState = dispatch(
        { type: "COMBAT_WON", playerId: attacker.owner_id, unitTypeId: attacker.type_id },
        nextState,
      );
    }

    return nextState;
  },
};
