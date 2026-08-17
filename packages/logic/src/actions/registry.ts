/**
 * @module ActionRegistry
 * @description Central registry mapping Command types to GameAction handlers.
 *
 * To register a new action:
 *   1. Create src/actions/handlers/MyAction.ts following the GameAction template.
 *   2. Import and add it to this registry.
 *   3. Add the Command variant to types.ts.
 *
 * The stateManager uses this registry instead of a switch statement,
 * making it trivial for LLMs to extend.
 */

import type { GameAction, Command } from "../types";
import { MoveAction } from "./handlers/move";
import { FoundCityAction } from "./handlers/foundCity";
import { AttackAction } from "./handlers/attack";
import { BuildImprovementAction } from "./handlers/buildImprovement";
import { AddTagAction } from "./handlers/addTag";
import { SetGlobalModifierAction } from "./handlers/setGlobalModifier";
import { PlaceDistrictAction } from "./handlers/placeDistrict";
import { SwapPoliciesAction } from "./handlers/swapPolicies";
import { SetResearchAction } from "./handlers/setResearch";
import { ImproveTileAction } from "./handlers/improveTile";
import { HarvestFeatureAction } from "./handlers/harvestFeature";
import { HarvestResourceAction } from "./handlers/harvestResource";
import { DeclareWarAction } from "./handlers/declareWar";
import { QueueProductionAction } from "./handlers/queueProduction";
import { SetWorkedTilesAction } from "./handlers/setWorkedTiles";

/**
 * The Action Registry.
 *
 * Maps each Command["type"] string to its GameAction handler.
 * END_TURN is intentionally excluded — it is a meta-action handled
 * directly by the stateManager (it triggers Systems, not a player action).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const registry: Record<string, GameAction<any>> = {
  MOVE_UNIT: MoveAction,
  FOUND_CITY: FoundCityAction,
  ATTACK: AttackAction,
  BUILD_IMPROVEMENT: BuildImprovementAction,
  ADD_TAG: AddTagAction,
  SET_GLOBAL_MODIFIER: SetGlobalModifierAction,
  PLACE_DISTRICT:  PlaceDistrictAction,
  SWAP_POLICIES:   SwapPoliciesAction,
  SET_RESEARCH:    SetResearchAction,
  IMPROVE_TILE:    ImproveTileAction,
  HARVEST_FEATURE: HarvestFeatureAction,
  HARVEST_RESOURCE: HarvestResourceAction,
  DECLARE_WAR:     DeclareWarAction,
  QUEUE_PRODUCTION: QueueProductionAction,
  SET_WORKED_TILES: SetWorkedTilesAction,
};

/** Look up a registered action by command type. Returns undefined for END_TURN. */
export function getAction(
  commandType: Command["type"]
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): GameAction<any> | undefined {
  return registry[commandType];
}

/** List all registered action IDs. */
export function listActions(): string[] {
  return Object.keys(registry);
}

/**
 * Register a new action at runtime (for modding / vibe-coded extensions).
 */
export function registerAction(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  action: GameAction<any>
): void {
  registry[action.id] = action;
}
