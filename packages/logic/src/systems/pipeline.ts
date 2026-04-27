/**
 * @module Systems
 * @description Pipelines all end-of-turn systems in deterministic order.
 *
 * Systems are the "Rules" of the world — they run automatically.
 * Player Actions (Verbs) MUST NOT import systems directly.
 *
 * To add a new system:
 *   1. Create src/systems/mySystem.ts
 *   2. Export a function: (state: GameState) => GameState
 *   3. Add it to the SYSTEM_PIPELINE array below.
 */

import type { GameState } from "../types";
import { runProductionSystem } from "./economy/productionSystem";
import { runGrowthSystem } from "./economy/growthSystem";
import { runHealingSystem } from "./healingSystem";
import { runProgressionSystem } from "./progression/progressionSystem";
import { runResourceSystem } from "./resources/resourceSystem";
import { runLoyaltySystem } from "./loyalty/loyaltySystem";
import { runGrievanceDecaySystem } from "./diplomacy/grievanceSystem";

/** Ordered list of systems to run at end-of-turn. */
const SYSTEM_PIPELINE: readonly ((state: GameState) => GameState)[] = [
  runProductionSystem,    // 1. Gather yields → treasury
  runGrowthSystem,        // 2. Population changes (affects pressure next tick)
  runHealingSystem,       // 3. Unit healing
  runProgressionSystem,   // 4. Advance Science / Culture research (ADR-014)
  runResourceSystem,      // 5. Strategic resource accumulation & deficit (ADR-016)
  runLoyaltySystem,          // 6. Loyalty gradient & rebellion (ADR-017)
  runGrievanceDecaySystem,   // 7. Grievance decay & era advancement (ADR-018)
];

/**
 * Run all systems in sequence. Each system receives the output of the previous.
 * This is the ONLY function that state/gameLoop.ts should call.
 */
export function runSystems(state: GameState): GameState {
  return SYSTEM_PIPELINE.reduce((s, system) => system(s), state);
}
