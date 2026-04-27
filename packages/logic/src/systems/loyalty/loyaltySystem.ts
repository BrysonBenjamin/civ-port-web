/**
 * @module systems/loyalty/loyaltySystem
 * @description END_TURN system: applies the Loyalty Gradient to the active
 * player's cities and triggers rebellions (ADR-017).
 *
 * Two-phase evaluation (snapshot-consistent):
 *   Phase 1 — Compute all loyalty deltas from the unmodified state snapshot.
 *             Using the same frozen state for every city eliminates order-
 *             dependency: a city that rebels does not alter the pressure
 *             experienced by another city in the same tick.
 *   Phase 2 — Apply all score updates; trigger rebellions for cities at 0.
 *
 * Design rules:
 *   - No Math.random(). Rebel unit IDs are deterministic strings.
 *   - No mutations. Spread-only state updates.
 *   - Operates on the active player's cities only (consistent with all other
 *     systems). Foreign-city pressure still uses all state.cities as sources.
 */

import type { GameState, City, Unit, UnitSlots } from "../../types";
import { getActivePlayer, slotKey } from "../../types";
import { getDerivedStat } from "../../modifiers/resolver";
import { STAT_LOYALTY } from "../../modifiers/types";
import { dispatch } from "../../events/bus";
import { calculateLoyaltyPressure } from "./calculateLoyaltyPressure";
import {
  FREE_CITIES_PLAYER_ID,
  LOYALTY_DEFAULT,
  LOYALTY_MAX,
  LOYALTY_MIN,
  LOYALTY_DELTA_CAP,
} from "../../constants";

// ─── Internal types ───────────────────────────────────────────────────────────

interface CityUpdate {
  readonly city:     City;
  readonly newScore: number;
  readonly delta:    number;
  readonly rebels:   boolean;
}

// ─── Rebellion handler ────────────────────────────────────────────────────────

function triggerRebellion(
  state:    GameState,
  city:     City,        // the rebelling city (already with loyaltyScore = 0)
  logLines: string[],
): GameState {
  const formerOwnerId = city.owner_id;
  logLines.push(`☠ ${city.name} has rebelled! Control transferred to Free Cities.`);

  // 1. Transfer city ownership
  const rebelledCity: City = {
    ...city,
    owner_id:     FREE_CITIES_PLAYER_ID,
    loyaltyScore: LOYALTY_MIN,
    loyaltyTrend: 0,
  };

  // 2. Transfer territory tile ownership
  const updatedMap = { ...state.map };
  for (const hexId of city.territory) {
    if (updatedMap[hexId]) {
      updatedMap[hexId] = { ...updatedMap[hexId], ownerId: FREE_CITIES_PLAYER_ID };
    }
  }

  // 3. Spawn rebel WARRIOR at city position if MILITARY slot is vacant
  const citySlots = state.unitSlots[city.position] ?? {};
  let newUnits:     typeof state.units    = state.units;
  let newUnitSlots: typeof state.unitSlots = state.unitSlots;

  if (!citySlots.military) {
    const rebelId = `rebel-${city.city_id}-t${state.turn}`;

    const rebelUnit: Unit = {
      unit_id:            rebelId,
      owner_id:           FREE_CITIES_PLAYER_ID,
      type_id:            "WARRIOR",
      unit_layer:         "MILITARY",
      position:           city.position,
      movement_remaining: 2,
      max_movement:       2,
      facing_direction:   0,
      current_health:     100,
      max_health:         100,
      base_strength:      20,
      experience_points:  0,
      tags:               ["rebel_militia"],
    };

    newUnits = [...state.units, rebelUnit];

    const layerKey = slotKey("MILITARY");
    newUnitSlots = {
      ...state.unitSlots,
      [city.position]: { ...citySlots, [layerKey]: rebelId } as UnitSlots,
    };

    if (updatedMap[city.position]) {
      updatedMap[city.position] = {
        ...updatedMap[city.position],
        unitIds: [...updatedMap[city.position].unitIds, rebelId],
      };
    }

    logLines.push(`⚔  Rebel militia spawned at ${city.name}.`);
  }

  const stateAfterRebellion: GameState = {
    ...state,
    cities:    state.cities.map((c) => c.city_id === city.city_id ? rebelledCity : c),
    units:     newUnits,
    unitSlots: newUnitSlots,
    map:       updatedMap,
  };

  // 4. Dispatch CITY_FLIPPED event for future listeners
  return dispatch(
    {
      type:       "CITY_FLIPPED",
      playerId:   formerOwnerId,
      toPlayerId: FREE_CITIES_PLAYER_ID,
      cityId:     city.city_id,
    },
    stateAfterRebellion,
  );
}

// ─── END_TURN system entry point ──────────────────────────────────────────────

/**
 * END_TURN system: apply loyalty pressure to the active player's cities.
 * Processes all cities whose owner is the active player; skips Free Cities.
 */
export function runLoyaltySystem(state: GameState): GameState {
  const activePlayer = getActivePlayer(state);
  const activeCities = state.cities.filter(
    (c) => c.owner_id === activePlayer.player_id,
  );

  if (activeCities.length === 0) return state;

  // ── Phase 1: Compute all deltas from snapshot ─────────────────────────────
  const updates: CityUpdate[] = activeCities.map((city) => {
    const currentScore = city.loyaltyScore ?? LOYALTY_DEFAULT;

    // Raw pressure from surrounding cities (uses full state.cities, both players)
    const { netPressure } = calculateLoyaltyPressure(city, state);

    // Per-turn loyalty bonus from modifiers (Governor, Policy Card, etc.)
    const loyaltyBonus = getDerivedStat(city.city_id, STAT_LOYALTY, 0, state);

    const rawDelta = netPressure + loyaltyBonus;
    const delta    = Math.max(-LOYALTY_DELTA_CAP, Math.min(LOYALTY_DELTA_CAP, rawDelta));
    const newScore = Math.max(LOYALTY_MIN, Math.min(LOYALTY_MAX, currentScore + delta));

    return {
      city,
      newScore,
      delta,
      rebels: newScore <= LOYALTY_MIN,
    };
  });

  // ── Phase 2: Apply score updates ─────────────────────────────────────────
  const logLines: string[] = [];

  const updatedCities = state.cities.map((city) => {
    const update = updates.find((u) => u.city.city_id === city.city_id);
    if (!update) return city;
    return { ...city, loyaltyScore: update.newScore, loyaltyTrend: update.delta };
  });

  let workingState: GameState = { ...state, cities: updatedCities };

  // Log score changes and handle rebellions
  for (const { city, newScore, delta, rebels } of updates) {
    const prev = city.loyaltyScore ?? LOYALTY_DEFAULT;
    if (delta !== 0) {
      const sign  = delta >= 0 ? "+" : "";
      logLines.push(
        `${city.name}: loyalty ${Math.round(prev)} → ${Math.round(newScore)} (${sign}${Math.round(delta)})`,
      );
    }

    if (rebels) {
      // Find the city in the already-updated cities array for triggerRebellion
      const rebellingCity = workingState.cities.find((c) => c.city_id === city.city_id)!;
      workingState = triggerRebellion(workingState, rebellingCity, logLines);
    }
  }

  return {
    ...workingState,
    log: logLines.length > 0 ? [...workingState.log, ...logLines] : workingState.log,
  };
}
