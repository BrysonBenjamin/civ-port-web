import type { Player, YieldModifier } from "../types";
import {
  HARVEST_ERA_MULTIPLIER,
  HARVEST_TURN_INTERVAL,
  HARVEST_TURN_STEP_MULTIPLIER,
} from "../constants";
import { scaleYields } from "./economyMath";

export function resolveHarvestBurstYield(
  baseYield: YieldModifier,
  player: Player,
  turn: number,
): YieldModifier {
  const eraBonus = (player.currentEra ?? 0) * HARVEST_ERA_MULTIPLIER;
  const turnBonus = Math.floor(Math.max(0, turn - 1) / HARVEST_TURN_INTERVAL) * HARVEST_TURN_STEP_MULTIPLIER;
  return scaleYields(baseYield, 1 + eraBonus + turnBonus);
}
