import type {
  GameAction,
  HarvestFeatureCommand,
  UnitSlots,
  YieldModifier,
} from "../../types";
import { ZERO_YIELD, getActivePlayer, slotKey } from "../../types";
import {
  FEATURE_HARVEST_BASE_YIELDS,
  FEATURE_HARVEST_TECH_REQUIRED,
  FEATURE_YIELD_BONUS,
} from "../../constants";
import { Economy } from "../../utils";
import { playerHasUnlockedTech } from "../../utils/progressionUnlocks";
import { resolveHarvestBurstYield } from "../../utils/harvestMath";

function subtractYield(a: YieldModifier, b: YieldModifier): YieldModifier {
  return {
    food: Math.max(0, a.food - b.food),
    production: Math.max(0, a.production - b.production),
    gold: Math.max(0, a.gold - b.gold),
    science: Math.max(0, a.science - b.science),
    culture: Math.max(0, a.culture - b.culture),
    faith: Math.max(0, a.faith - b.faith),
  };
}

export const HarvestFeatureAction: GameAction<HarvestFeatureCommand> = {
  id: "HARVEST_FEATURE",

  validate: (state, params) => {
    const activePlayer = getActivePlayer(state);
    const unit = state.units.find((u) => u.unit_id === params.unit_id);
    if (!unit) {
      return { valid: false, reason: `Unit ${params.unit_id} not found.` };
    }
    if (unit.owner_id !== activePlayer.player_id) {
      return { valid: false, reason: `Unit does not belong to active player.` };
    }
    if ((unit.charges ?? 0) <= 0) {
      return { valid: false, reason: `Unit ${params.unit_id} has no builder charges remaining.` };
    }
    if (unit.position !== params.hex_id) {
      return { valid: false, reason: `Unit is not on hex ${params.hex_id}.` };
    }

    const tile = state.map[params.hex_id];
    if (!tile) {
      return { valid: false, reason: `Tile ${params.hex_id} not found.` };
    }
    if (tile.ownerId !== activePlayer.player_id) {
      return { valid: false, reason: `Tile is not in your territory.` };
    }
    if (tile.improvement !== null) {
      return { valid: false, reason: `Cannot harvest a feature from a tile with an improvement.` };
    }
    if (tile.feature === "none") {
      return { valid: false, reason: `Tile has no harvestable feature.` };
    }

    const baseYield = FEATURE_HARVEST_BASE_YIELDS[tile.feature] ?? ZERO_YIELD;
    if (baseYield === ZERO_YIELD) {
      return { valid: false, reason: `Feature ${tile.feature} is not harvestable.` };
    }

    const requiredTech = FEATURE_HARVEST_TECH_REQUIRED[tile.feature];
    if (!playerHasUnlockedTech(activePlayer, requiredTech)) {
      return { valid: false, reason: `Tech ${requiredTech} required to harvest ${tile.feature}.` };
    }

    return { valid: true };
  },

  perform: (state, params) => {
    const activePlayer = getActivePlayer(state);
    const playerIdx = state.activePlayerIndex;
    const unit = state.units.find((u) => u.unit_id === params.unit_id)!;
    const tile = state.map[params.hex_id];
    const baseYield = FEATURE_HARVEST_BASE_YIELDS[tile.feature] ?? ZERO_YIELD;
    const burstYield = resolveHarvestBurstYield(baseYield, activePlayer, state.turn);

    const newCharges = (unit.charges ?? 0) - 1;
    const unitExpended = newCharges <= 0;

    let newUnits: typeof state.units;
    let newUnitSlots = state.unitSlots;

    if (unitExpended) {
      newUnits = state.units.filter((u) => u.unit_id !== unit.unit_id);
      const currentSlots = state.unitSlots[params.hex_id] ?? {};
      const layerKey = slotKey(unit.unit_layer);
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

    const featureBonus = FEATURE_YIELD_BONUS[tile.feature] ?? ZERO_YIELD;
    const updatedTile = {
      ...tile,
      feature: "none" as const,
      yields: subtractYield(tile.yields, featureBonus),
      unitIds: unitExpended ? tile.unitIds.filter((id: string) => id !== unit.unit_id) : tile.unitIds,
    };

    const updatedPlayer = Economy.addYield(activePlayer, burstYield);
    const logEntry = `${tile.feature} harvested at ${params.hex_id}: +${burstYield.food} food, +${burstYield.production} production, +${burstYield.gold} gold, +${burstYield.science} science, +${burstYield.culture} culture, +${burstYield.faith} faith. Gold and Faith were credited to the treasury; non-stockpiled yields are recorded only.`;

    return {
      ...state,
      units: newUnits,
      unitSlots: newUnitSlots,
      players: state.players.map((player, index) => (index === playerIdx ? updatedPlayer : player)),
      map: {
        ...state.map,
        [params.hex_id]: updatedTile,
      },
      log: [...state.log, logEntry],
    };
  },
};
