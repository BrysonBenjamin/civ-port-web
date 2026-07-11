/**
 * @module events/bus
 * @description Deterministic singleton event bus (ADR-013).
 *
 * Ordering guarantee: listeners are stored as plain arrays in a Record keyed
 * by event type. Registration is always via push() (insertion order). Dispatch
 * iterates with Array.reduce() — strictly left-to-right.
 *
 * No Map, no Set. No function references in GameState.
 */

import type { GameState } from "../types";
import type { GameEvent } from "./events";

// ─── Types ───────────────────────────────────────────────────────────────────

export type EventListener<E extends GameEvent = GameEvent> = (
  event: E,
  state: GameState,
) => GameState;

// ─── Singleton listener store ─────────────────────────────────────────────────
//
// Plain Record (not Map) so key iteration is never needed — we always access
// via direct property lookup: listenerStore[event.type].

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const listenerStore: Record<string, Array<EventListener<any>>> = {};

let _initialized = false;

// ─── Core API ────────────────────────────────────────────────────────────────

/**
 * Register a listener for a specific event type.
 * Listeners execute in registration order for that event type.
 */
export function register<E extends GameEvent>(
  type: E["type"],
  listener: EventListener<E>,
): void {
  if (!listenerStore[type]) {
    listenerStore[type] = [];
  }
  listenerStore[type].push(listener as EventListener);
}

/**
 * Dispatch an event. All matching listeners run left-to-right; each receives
 * the GameState returned by the previous listener (pure chaining).
 * Returns the final GameState after all listeners have been applied.
 */
export function dispatch(event: GameEvent, state: GameState): GameState {
  if (!_initialized) {
    // Fail-safe: warn but do not throw — missing setup should not crash the engine.
    // `console` isn't in this package's lib (ES2022, no dom/node) — reach it via globalThis.
    (globalThis as { console?: { warn: (msg: string) => void } }).console?.warn(
      `[EventBus] dispatch("${event.type}") called before setupEventBus(). No listeners registered.`,
    );
  }
  const handlers = listenerStore[event.type];
  if (!handlers || handlers.length === 0) return state;
  return handlers.reduce((s, handler) => handler(event, s), state);
}

/**
 * Clear all registered listeners. Call this in test teardown for isolation.
 */
export function reset(): void {
  for (const key of Object.keys(listenerStore)) {
    delete listenerStore[key];
  }
  _initialized = false;
}

/** Mark the bus as initialized (called by setupEventBus after registration). */
export function markInitialized(): void {
  _initialized = true;
}

/** Returns true if setupEventBus() has been called and not yet reset. */
export function isInitialized(): boolean {
  return _initialized;
}
