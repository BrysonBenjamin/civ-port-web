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

import type { GameAction, ImproveTileCommand, Improvement, YieldModifier, ImprovementType, UnitSlots } from "../../types";
import { ZERO_YIELD, getActivePlayer, slotKey } from "../../types";
import { dispatch } from "../../events/bus";
import { IMPROVEMENT_TECH_REQUIRED } from "../../constants";

// ─── Improvement yield table (mirrored from buildImprovement) ─────────────────

const IMPROVEMENT_YIELDS: Record<ImprovementType, YieldModifier> = {
  farm:         { matter: 2, energy: 0, data: 0, credits: 0 },
  mine:         { matter: 1, energy: 1, data: 0, credits: 1 },
  quarry:       { matter: 1, energy: 0, data: 0, credits: 2 },
  solar_array:  { matter: 0, energy: 3, data: 0, credits: 0 },
  data_hub:     { matter: 0, energy: 0, data: 3, credits: 0 },
  trading_post: { matter: 0, energy: 0, data: 0, credits: 3 },
};

const IMPROVEMENT_HEALTH = 100;

// ─── Tech prerequisite check ──────────────────────────────────────────────────

function playerHasTechFor(
  player: ReturnType<typeof getActivePlayer>,
  improvementType: ImprovementType,
): boolean {
  const required = IMPROVEMENT_TECH_REQUIRED[improvementType];
  if (!required) return true;

  // Check ADR-014 progression system first, then legacy techUnlocks
  const inProgression =
    player.scienceProgress?.unlockedNodes.includes(required) ?? false;
  const inLegacy =
    player.techUnlocks[required] === true ||
    // Support the can_build_X legacy pattern
    player.techUnlocks[`can_build_${improvementType}`] === true;

  return inProgression || inLegacy;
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

    // 6. Terrain must be improvable
    if (tile.baseTerrain === "ocean")
      return { valid: false, reason: `Cannot improve ocean tiles.` };
    if (tile.feature === "mountains")
      return { valid: false, reason: `Cannot improve mountain tiles.` };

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
    const improvementYields = IMPROVEMENT_YIELDS[params.improvement_type] ?? ZERO_YIELD;
    const newImprovement: Improvement = {
      type:      params.improvement_type,
      health:    IMPROVEMENT_HEALTH,
      maxHealth: IMPROVEMENT_HEALTH,
      yields:    improvementYields,
    };
    const updatedTileYields: YieldModifier = {
      matter:  tile.yields.matter  + improvementYields.matter,
      energy:  tile.yields.energy  + improvementYields.energy,
      data:    tile.yields.data    + improvementYields.data,
      credits: tile.yields.credits + improvementYields.credits,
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
      yields:       updatedTileYields,
      unitIds: unitExpended
        ? tile.unitIds.filter((id) => id !== unit.unit_id)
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
