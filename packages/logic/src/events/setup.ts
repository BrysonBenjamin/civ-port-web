/**
 * @module events/setup
 * @description Single-call initializer that registers all built-in listeners
 * in explicit, deterministic order (ADR-013, Decision 2).
 *
 * Import and call setupEventBus() once before the first produceNextState call:
 *   - At application start (e.g. top of useGameStore.ts or a Next.js layout)
 *   - At the top of each Vitest test file (or in beforeEach for isolation)
 */

import { reset, markInitialized } from "./bus";
import { registerEurekaListeners } from "../systems/progression/eurekaListener";

/**
 * Register all built-in event listeners in canonical order.
 * Calling this multiple times with a prior reset() is safe (idempotent).
 */
export function setupEventBus(): void {
  reset();
  // ── Built-in listeners — order is the execution order ────────────────────
  registerEurekaListeners();      // 1. Progression: Eureka/Inspiration checks
  // registerInspirationListeners(); // 2. (placeholder for future sprint)
  // ─────────────────────────────────────────────────────────────────────────
  markInitialized();
}
