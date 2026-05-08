/**
 * @module systems/loyalty/calculateLoyaltyPressure
 * @description Pure, deterministic loyalty pressure calculator (ADR-017).
 *
 * Computes the domestic and foreign pressure acting on a single target city
 * from all other cities within the influence radius.
 *
 * Complexity: O(N) where N = state.cities.length.
 * See ADR-017 for the O(N) Spatial Pressure Stamp optimisation path.
 *
 * Design rules:
 *   - No Math.random(). No side effects. No state mutations.
 *   - Pure function: (City, GameState) => LoyaltyPressureResult.
 *   - Modifier hooks: STAT_LOYALTY_PRESSURE on source cities (broadcast scale),
 *     STAT_LOYALTY on target cities (per-turn bonus, applied by loyaltySystem).
 */

import type { GameState, City } from "../../types";
import { parseHexKey, hexDistance } from "../../utils/hexMath";
import { getDerivedStat } from "../../modifiers/resolver";
import { STAT_LOYALTY_PRESSURE } from "../../modifiers/types";
import {
  LOYALTY_INFLUENCE_RADIUS,
  LOYALTY_DECAY_PER_TILE,
} from "../../constants";

// ─── Public types ─────────────────────────────────────────────────────────────

export interface LoyaltyPressureResult {
  /** Sum of pressure from cities owned by the same player as the target. */
  readonly domesticPressure: number;
  /** Sum of pressure from cities owned by other players. */
  readonly foreignPressure:  number;
  /** domesticPressure − foreignPressure (positive = loyalty trending up). */
  readonly netPressure:      number;
}

// ─── Core calculator ──────────────────────────────────────────────────────────

/**
 * Calculate the raw loyalty pressure acting on `targetCity`.
 *
 * Each source city S within LOYALTY_INFLUENCE_RADIUS tiles contributes:
 *   broadcastPressure = getDerivedStat(S.city_id, "loyalty_pressure", S.population, state)
 *   decayFactor       = max(0, 1 − distance × LOYALTY_DECAY_PER_TILE)
 *   contribution      = broadcastPressure × decayFactor
 *
 * A city counts its own pressure (distance 0, full decay factor) — larger
 * cities are inherently more stable because their population mass anchors them.
 *
 * The STAT_LOYALTY per-turn bonus is NOT applied here; it is applied by
 * runLoyaltySystem after this function returns, to keep concerns separated.
 */
export function calculateLoyaltyPressure(
  targetCity: City,
  state:      GameState,
): LoyaltyPressureResult {
  const targetCoord = parseHexKey(targetCity.position);
  const wrapOptions = state.worldgen?.isWrapped
    ? { wrap: true as const, mapWidth: state.mapSize.width }
    : undefined;

  let domesticPressure = 0;
  let foreignPressure  = 0;

  for (const sourceCity of state.cities) {
    const sourceCoord = parseHexKey(sourceCity.position);
    const distance    = hexDistance(targetCoord, sourceCoord, wrapOptions);

    if (distance > LOYALTY_INFLUENCE_RADIUS) continue;

    // Linear decay: 10 % per tile, floored at 0
    const decayFactor = Math.max(0, 1 - distance * LOYALTY_DECAY_PER_TILE);

    // STAT_LOYALTY_PRESSURE modifier scales how much a source city broadcasts.
    // Base = population; modifiers can add Governor bonuses, policy boosts, etc.
    const broadcastPressure = getDerivedStat(
      sourceCity.city_id,
      STAT_LOYALTY_PRESSURE,
      sourceCity.population,
      state,
    );

    const contribution = broadcastPressure * decayFactor;

    if (sourceCity.owner_id === targetCity.owner_id) {
      domesticPressure += contribution;
    } else {
      foreignPressure += contribution;
    }
  }

  return {
    domesticPressure,
    foreignPressure,
    netPressure: domesticPressure - foreignPressure,
  };
}
