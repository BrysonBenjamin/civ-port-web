export * from "./types";
export * from "./systems/economy/adjacency";
export * from "./state/store";
export * from "./state/gameLoop";
export * from "./actions/registry";
export * from "./systems/pipeline";
export { hexNeighbours, parseHexKey, hexKey } from "./utils/hexMath";
export * from "./utils/economyMath";
export * from "./utils/prng";
// Modifier engine (ADR-011) — also re-exported via types.ts; explicit here
// for tree-shaking transparency.
export * from "./modifiers";
// Event bus (ADR-013)
export * from "./events/events";
export { register, dispatch, reset } from "./events/bus";
export { setupEventBus } from "./events/setup";
export type { EurekaBlueprint, EurekaReward } from "./systems/progression/eurekaListener";
export { EUREKA_BLUEPRINTS } from "./systems/progression/eurekaListener";
