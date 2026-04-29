/**
 * @module modifiers
 * @description Civ6-style Effect/Requirement engine (ADR-011, ADR-012).
 * Re-exports all public types and resolver functions for consumers that
 * import directly from "packages/logic/src/modifiers".
 */

export * from "./types";
export * from "./resolver";
export * from "./registry";
export * from "./apply";
