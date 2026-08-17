/**
 * @module Economy
 * @description Standardized resource check and mutation helpers.
 *
 * LLM INSTRUCTIONS: Use these functions for any treasury operations.
 * Never manually compare or subtract resource fields.
 */

import type { Player, Treasury, YieldModifier } from "../types";

/** Check whether a player can afford a given cost. */
export function canAfford(
  player: Player,
  cost: Partial<Treasury>
): boolean {
  if (cost.gold && player.treasury.gold < cost.gold) return false;
  if (cost.faith && player.treasury.faith < cost.faith) return false;
  return true;
}

/** Deduct a cost from a player's treasury. Returns the updated Player. */
export function deductCost(
  player: Player,
  cost: Partial<Treasury>
): Player {
  return {
    ...player,
    treasury: {
      gold: player.treasury.gold - (cost.gold ?? 0),
      faith: player.treasury.faith - (cost.faith ?? 0),
    },
  };
}

/** Credit the treasury-backed yield channels. Other yields resolve in city systems. */
export function addYield(
  player: Player,
  yields: YieldModifier
): Player {
  return {
    ...player,
    treasury: {
      gold: Math.max(0, player.treasury.gold + yields.gold),
      faith: Math.max(0, player.treasury.faith + yields.faith),
    },
  };
}

/** Sum two YieldModifiers together. */
export function sumYields(a: YieldModifier, b: YieldModifier): YieldModifier {
  return {
    food: a.food + b.food,
    production: a.production + b.production,
    gold: a.gold + b.gold,
    science: a.science + b.science,
    culture: a.culture + b.culture,
    faith: a.faith + b.faith,
  };
}

/** Scale a YieldModifier by a multiplier. */
export function scaleYields(
  yields: YieldModifier,
  multiplier: number
): YieldModifier {
  return {
    food: Math.floor(yields.food * multiplier),
    production: Math.floor(yields.production * multiplier),
    gold: Math.floor(yields.gold * multiplier),
    science: Math.floor(yields.science * multiplier),
    culture: Math.floor(yields.culture * multiplier),
    faith: Math.floor(yields.faith * multiplier),
  };
}
