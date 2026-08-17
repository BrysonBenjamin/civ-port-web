/**
 * @module actions/handlers/queueProduction
 * @description Player Action: append a queueable unit/building to a city's
 * production queue.
 */

import { BUILDING_BLUEPRINTS } from "../../blueprints";
import type {
  GameAction,
  GameState,
  QueueProductionCommand,
  QueueProductionItemInput,
  ProductionQueueItem,
  ValidationResult,
} from "../../types";
import { getActivePlayer } from "../../types";
import { resolveRuntimeUnitTemplate } from "../../utils/runtimeUnitTemplate";

type QueueableCatalogItem = Readonly<{
  type_id: string;
  kind: ProductionQueueItem["kind"];
  cost: number;
  requiredDistrictId?: string;
}>;

function resolveQueueableItem(
  state: GameState,
  item: QueueProductionItemInput,
): QueueableCatalogItem | null {
  if (item.kind === "building") {
    if (state.runtimeContent !== undefined) {
      const definition = state.runtimeContent.buildings[item.type_id];
      return definition
        ? {
            type_id: definition.definitionId,
            kind: "building",
            cost: definition.cost,
            ...(definition.requiredDistrictId === undefined
              ? {}
              : { requiredDistrictId: definition.requiredDistrictId }),
          }
        : null;
    }

    const blueprint = BUILDING_BLUEPRINTS[item.type_id];
    return blueprint
      ? {
          type_id: item.type_id,
          kind: "building",
          cost: blueprint.cost_base,
        }
      : null;
  }

  if (item.kind === "unit") {
    const resolvedUnit = resolveRuntimeUnitTemplate(item.type_id);
    if (!resolvedUnit) return null;

    return {
      type_id: resolvedUnit.template.type_id,
      kind: "unit",
      cost: resolvedUnit.blueprint.cost_base,
    };
  }

  return null;
}

function validateQueueRequest(
  state: GameState,
  params: QueueProductionCommand,
): ValidationResult & { item?: QueueableCatalogItem } {
  const activePlayer = getActivePlayer(state);
  const city = state.cities.find((candidate) => candidate.city_id === params.cityId);

  if (!city) {
    return { valid: false, reason: `City "${params.cityId}" not found.` };
  }

  if (city.owner_id !== activePlayer.player_id) {
    return {
      valid: false,
      reason: `City "${city.name}" does not belong to the active player.`,
    };
  }

  const queueable = resolveQueueableItem(state, params.item);
  if (!queueable) {
    return {
      valid: false,
      reason: `Unknown ${params.item.kind} production item: ${params.item.type_id}.`,
    };
  }

  if (queueable.kind === "building" && city.buildings.includes(queueable.type_id)) {
    return {
      valid: false,
      reason: `${city.name} already has ${queueable.type_id}.`,
    };
  }

  if (queueable.kind === "building" && queueable.requiredDistrictId !== undefined) {
    const requiredDistrictType = queueable.requiredDistrictId.replace(
      /^DISTRICT_/,
      "",
    );
    const hasRequiredDistrict = state.districts.some(
      (district) =>
        district.city_id === city.city_id &&
        district.type === requiredDistrictType,
    );
    if (!hasRequiredDistrict) {
      return {
        valid: false,
        reason: `${city.name} requires ${queueable.requiredDistrictId} to produce ${queueable.type_id}.`,
      };
    }
  }

  const duplicate = city.production_queue.some(
    (queued) =>
      queued.kind === queueable.kind && queued.type_id === queueable.type_id,
  );
  if (duplicate) {
    return {
      valid: false,
      reason: `${queueable.type_id} is already queued in ${city.name}.`,
    };
  }

  return { valid: true, item: queueable };
}

export const QueueProductionAction: GameAction<QueueProductionCommand> = {
  id: "QUEUE_PRODUCTION",

  validate(state, params) {
    const result = validateQueueRequest(state, params);
    return result.valid ? { valid: true } : result;
  },

  perform(state, params) {
    const result = validateQueueRequest(state, params);
    if (!result.valid || !result.item) return state;

    const city = state.cities.find((candidate) => candidate.city_id === params.cityId)!;

    const queueEntry: ProductionQueueItem = {
      type_id: result.item.type_id,
      kind: result.item.kind,
      progress_points: 0,
      cost: result.item.cost,
    };

    return {
      ...state,
      cities: state.cities.map((candidate) =>
        candidate.city_id === city.city_id
          ? {
              ...candidate,
              production_queue: [...candidate.production_queue, queueEntry],
            }
          : candidate,
      ),
      log: [
        ...state.log,
        `${city.name} queued ${result.item.type_id} (${result.item.kind}).`,
      ],
    };
  },
};
