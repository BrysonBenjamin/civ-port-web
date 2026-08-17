import type {
  GameAction,
  HarvestResourceCommand,
  UnitSlots,
} from "../../types";
import {
  ZERO_YIELD,
  getActivePlayer,
  isStrategicResource,
  slotKey,
} from "../../types";
import {
  RESOURCE_HARVEST_BASE_YIELDS,
  RESOURCE_HARVEST_TECH_REQUIRED,
} from "../../constants";
import { Economy } from "../../utils";
import { playerHasUnlockedTech } from "../../utils/progressionUnlocks";
import { resolveHarvestBurstYield } from "../../utils/harvestMath";

export const HarvestResourceAction: GameAction<HarvestResourceCommand> = {
  id: "HARVEST_RESOURCE",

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
      return { valid: false, reason: `Cannot harvest a resource from a tile with an improvement.` };
    }
    if (!tile.resource) {
      return { valid: false, reason: `Tile has no harvestable resource.` };
    }
    if (isStrategicResource(tile.resource)) {
      return { valid: false, reason: `Strategic resources must be improved for extraction, not harvested.` };
    }

    const baseYield = RESOURCE_HARVEST_BASE_YIELDS[tile.resource] ?? ZERO_YIELD;
    if (baseYield === ZERO_YIELD) {
      return { valid: false, reason: `Resource ${tile.resource} is not harvestable.` };
    }

    const requiredTech = RESOURCE_HARVEST_TECH_REQUIRED[tile.resource];
    if (!playerHasUnlockedTech(activePlayer, requiredTech)) {
      return { valid: false, reason: `Tech ${requiredTech} required to harvest ${tile.resource}.` };
    }

    return { valid: true };
  },

  perform: (state, params) => {
    const activePlayer = getActivePlayer(state);
    const playerIdx = state.activePlayerIndex;
    const unit = state.units.find((u) => u.unit_id === params.unit_id)!;
    const tile = state.map[params.hex_id];
    const harvestedResource = tile.resource!;
    const baseYield = RESOURCE_HARVEST_BASE_YIELDS[harvestedResource] ?? ZERO_YIELD;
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

    const updatedPlayer = Economy.addYield(activePlayer, burstYield);
    const updatedTile = {
      ...tile,
      resource: null,
      unitIds: unitExpended ? tile.unitIds.filter((id: string) => id !== unit.unit_id) : tile.unitIds,
    };
    const logEntry = `${harvestedResource} harvested at ${params.hex_id}: +${burstYield.food} food, +${burstYield.production} production, +${burstYield.gold} gold, +${burstYield.science} science, +${burstYield.culture} culture, +${burstYield.faith} faith. Gold and Faith were credited to the treasury; non-stockpiled yields are recorded only.`;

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
