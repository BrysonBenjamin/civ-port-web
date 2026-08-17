/**
 * @file actions/handlers/improveTile.ts
 * @description Player Action: Builder unit expends a charge to improve a tile (ADR-016).
 *
 * Differs from BUILD_IMPROVEMENT:
 *   - Requires a CIVILIAN unit with charges > 0 standing on the target hex.
 *   - Checks improvement tech prerequisites via scienceProgress OR legacy techUnlocks.
 *   - Decrements unit charges; removes the unit entirely when charges reach 0.
 *   - Fires TILE_IMPROVED so existing Eureka listeners trigger without modification.
 */

import type { GameAction, GameState, ImproveTileCommand, Improvement, YieldModifier, ImprovementType, UnitSlots } from "../../types";
import { ZERO_YIELD, getActivePlayer, slotKey } from "../../types";
import { dispatch } from "../../events/bus";
import { IMPROVEMENT_TECH_REQUIRED } from "../../constants";
import { validateImprovementPlacement } from "../../utils/improvementValidation";
import { playerHasUnlockedTech } from "../../utils/progressionUnlocks";

// ─── Improvement yield table (mirrored from buildImprovement) ─────────────────

const IMPROVEMENT_YIELDS: Partial<Record<ImprovementType, YieldModifier>> = {
  farm:         { food: 1, production: 0, gold: 0, science: 0, culture: 0, faith: 0 },
  mine:         { food: 0, production: 1, gold: 1, science: 0, culture: 0, faith: 0 },
  quarry:       { food: 0, production: 1, gold: 2, science: 0, culture: 0, faith: 0 },
  solar_array:  { food: 0, production: 3, gold: 0, science: 0, culture: 0, faith: 0 },
  data_hub:     { food: 0, production: 0, gold: 0, science: 3, culture: 0, faith: 0 },
  trading_post: { food: 0, production: 0, gold: 3, science: 0, culture: 0, faith: 0 },
};

const IMPROVEMENT_HEALTH = 100;

function resolveImprovementYields(
  state: GameState,
  improvementType: ImprovementType,
): YieldModifier | undefined {
  if (state.rules !== undefined || state.runtimeContent !== undefined) {
    return state.runtimeContent?.improvements[improvementType]?.yieldChanges;
  }
  return IMPROVEMENT_YIELDS[improvementType] ?? ZERO_YIELD;
}

// ─── Tech prerequisite check ──────────────────────────────────────────────────

function playerHasTechFor(
  player: ReturnType<typeof getActivePlayer>,
  improvementType: ImprovementType,
): boolean {
  const required = IMPROVEMENT_TECH_REQUIRED[improvementType];
  return playerHasUnlockedTech(player, required, [`can_build_${improvementType}`]);
}

// ─── Action ───────────────────────────────────────────────────────────────────

export const ImproveTileAction: GameAction<ImproveTileCommand> = {
  id: "IMPROVE_TILE",

  validate: (state, params) => {
    const activePlayer = getActivePlayer(state);

    // 1. Unit must exist and belong to the active player
    const unit = state.units.find((u) => u.unit_id === params.unit_id);
    if (!unit)
      return { valid: false, reason: `Unit ${params.unit_id} not found.` };
    if (unit.owner_id !== activePlayer.player_id)
      return { valid: false, reason: `Unit does not belong to active player.` };

    // 2. Unit must have charges remaining
    if ((unit.charges ?? 0) <= 0)
      return { valid: false, reason: `Unit ${params.unit_id} has no builder charges remaining.` };

    // 3. Unit must be standing on the target hex
    if (unit.position !== params.hex_id)
      return { valid: false, reason: `Unit is not on hex ${params.hex_id}.` };

    // 4. Tile must exist and be owned by the active player
    const tile = state.map[params.hex_id];
    if (!tile)
      return { valid: false, reason: `Tile ${params.hex_id} not found.` };
    if (tile.ownerId !== activePlayer.player_id)
      return { valid: false, reason: `Tile is not in your territory.` };

    // 5. No existing improvement
    if (tile.improvement !== null)
      return { valid: false, reason: `Tile already has an improvement.` };
    // 6. Improvement-specific placement rules
    const placementError = validateImprovementPlacement(tile, params.improvement_type);
    if (placementError)
      return { valid: false, reason: placementError };
    if (resolveImprovementYields(state, params.improvement_type) === undefined)
      return { valid: false, reason: `Improvement ${params.improvement_type} is not available in the bound rules content.` };

    // 7. Tech prerequisite
    if (!playerHasTechFor(activePlayer, params.improvement_type))
      return {
        valid: false,
        reason: `Tech ${IMPROVEMENT_TECH_REQUIRED[params.improvement_type]} required to build ${params.improvement_type}.`,
      };

    return { valid: true };
  },

  perform: (state, params) => {
    const activePlayer = getActivePlayer(state);
    const unit = state.units.find((u) => u.unit_id === params.unit_id)!;
    const tile = state.map[params.hex_id];

    // ── Apply improvement to tile ──────────────────────────────────────────
    const improvementYields = resolveImprovementYields(state, params.improvement_type)!;
    const newImprovement: Improvement = {
      type:      params.improvement_type,
      health:    IMPROVEMENT_HEALTH,
      maxHealth: IMPROVEMENT_HEALTH,
      yields:    improvementYields,
    };
    // ── Decrement charges ──────────────────────────────────────────────────
    const newCharges = (unit.charges ?? 0) - 1;
    const unitExpended = newCharges <= 0;

    // ── Build updated unit list and slots ──────────────────────────────────
    let newUnits: typeof state.units;
    let newUnitSlots = state.unitSlots;

    if (unitExpended) {
      // Remove unit entirely
      newUnits = state.units.filter((u) => u.unit_id !== unit.unit_id);

      const currentSlots = state.unitSlots[params.hex_id] ?? {};
      const layerKey = slotKey(unit.unit_layer);
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { [layerKey]: _removed, ...slotRemainder } = currentSlots;
      newUnitSlots = {
        ...state.unitSlots,
        [params.hex_id]: slotRemainder as UnitSlots,
      };
    } else {
      newUnits = state.units.map((u) =>
        u.unit_id === unit.unit_id ? { ...u, charges: newCharges } : u
      );
    }

    // ── Update tile unitIds if unit was removed ────────────────────────────
    const updatedTile = {
      ...tile,
      improvement:  newImprovement,
      unitIds: unitExpended
        ? tile.unitIds.filter((id: string) => id !== unit.unit_id)
        : tile.unitIds,
    };

    const logEntry = unitExpended
      ? `${params.improvement_type} built at ${params.hex_id}. Builder unit ${unit.unit_id} expended.`
      : `${params.improvement_type} built at ${params.hex_id}. Builder has ${newCharges} charge(s) remaining.`;

    const stateAfterImprovement = {
      ...state,
      units: newUnits,
      unitSlots: newUnitSlots,
      map: {
        ...state.map,
        [params.hex_id]: updatedTile,
      },
      log: [...state.log, logEntry],
    };

    // ── Fire TILE_IMPROVED so Eureka system can react ──────────────────────
    return dispatch(
      {
        type:            "TILE_IMPROVED",
        playerId:        activePlayer.player_id,
        improvementType: params.improvement_type,
        hexId:           params.hex_id,
      },
      stateAfterImprovement,
    );
  },
};
