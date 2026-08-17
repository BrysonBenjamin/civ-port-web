/**
 * @module cityYields
 * @description Canonical per-city yield calculator.
 *
 * This is the single source of truth for "what does this city produce per turn?"
 * All systems (production, growth, culture border) MUST call computeCityYields()
 * rather than walking city.territory directly.
 *
 * Sources aggregated (in order):
 *  1. Territory tile yields (tile.yields.matter/energy/data/credits, pre-baked at worldgen)
 *  2. Completed building base_yields (from BUILDING_BLUEPRINTS) — first use of building bonuses
 *  3. Population-based science bonus (+1 data per population point)
 *
 * Type-system note:
 *   `matter` serves as both food (for growth) and production (for queue advancement).
 *   `credits` serves as both gold (for economy) and culture (for border expansion).
 *   `food` and `production` therefore have the same value. `culture` and `gold` share
 *   the same tile-level source but diverge when buildings contribute distinct bonuses
 *   (CULTURE vs GOLD in building blueprints).
 *   Separating these pairs fully requires extending YieldModifier — deferred to a
 *   future ADR.
 */

import type { GameState, City, YieldType } from "../types";
import { BUILDING_BLUEPRINTS } from "../blueprints/data/buildings";
import { resolveImprovementAdjacencyYield } from "./improvementYields";

export interface CityYields {
  /** Σ tile.yields.matter + building PRODUCTION/FOOD bonuses. */
  readonly production: number;
  /**
   * Alias for production — matter serves as food in this game's type system.
   * Used by growthSystem to compute net food surplus per turn.
   */
  readonly food: number;
  /** Σ tile.yields.energy (no building energy bonuses exist yet). */
  readonly energy: number;
  /** Σ tile.yields.data + building SCIENCE bonuses + city.population. */
  readonly science: number;
  /** Σ tile.yields.credits + building CULTURE bonuses. Used for border expansion. */
  readonly culture: number;
  /** Σ tile.yields.credits + building GOLD bonuses. Used for player treasury. */
  readonly gold: number;
}

/**
 * Compute the canonical per-turn yield snapshot for a single city.
 * Pure function — reads state, returns a value object, mutates nothing.
 */
export function computeCityYields(state: GameState, city: City): CityYields {
  // ── 1. Territory tile yields ───────────────────────────────────────────────
  let tileProduction = 0;
  let tileEnergy = 0;
  let tileScience = 0;
  let tileCredits = 0;

  for (const hexId of city.territory) {
    const tile = state.map[hexId];
    if (!tile) continue;
    const improvementBonus = resolveImprovementAdjacencyYield(state, hexId, city.owner_id);

    tileProduction += tile.yields.matter + improvementBonus.matter;
    tileEnergy    += tile.yields.energy + improvementBonus.energy;
    tileScience   += tile.yields.data + improvementBonus.data;
    tileCredits   += tile.yields.credits + improvementBonus.credits;
  }

  // ── 2. Building yields (first live integration of BUILDING_BLUEPRINTS) ─────
  let buildingProduction = 0;
  let buildingScience    = 0;
  let buildingCulture    = 0;
  let buildingGold       = 0;

  for (const buildingId of city.buildings) {
    const blueprint = BUILDING_BLUEPRINTS[buildingId];
    if (!blueprint?.base_yields) continue;

    for (const [yieldKey, amount] of Object.entries(blueprint.base_yields) as [YieldType, number][]) {
      if (!amount) continue;
      switch (yieldKey) {
        case "PRODUCTION":
        case "FOOD":
          buildingProduction += amount;
          break;
        case "SCIENCE":
          buildingScience += amount;
          break;
        case "CULTURE":
          buildingCulture += amount;
          break;
        case "GOLD":
          buildingGold += amount;
          break;
        case "FAITH":
          // No YieldModifier equivalent yet — skip.
          break;
      }
    }
  }

  // ── 3. Assemble ─────────────────────────────────────────────────────────────
  const production = tileProduction + buildingProduction;
  const science    = tileScience    + buildingScience + city.population;
  const culture    = tileCredits    + buildingCulture;
  const gold       = tileCredits    + buildingGold;

  return {
    production,
    food:     production, // food === production (matter serves both roles)
    energy:   tileEnergy,
    science,
    culture,
    gold,
  };
}
