/**
 * @module systems/economy/adjacency
 * @description The Adjacency Yield Solver — Sprint 1.2.
 *
 * Pure functional resolver: given a districtId, the current GameState, and an
 * AdjacencyDictionary, returns the aggregate YieldMap produced by the district's
 * spatial neighbourhood.
 *
 * DESIGN (ADR-009): JIT resolution — yields are never cached in GameState.
 * The same (state, districtId, dictionary) inputs always produce the same output.
 *
 * USAGE:
 *   const bonus = resolveDistrictYield("city-1:CAMPUS:2,0", state, CAMPUS_RULES);
 *   // → { science: 4 }
 *
 * DO NOT:
 *   - Call Math.random() — this module is deterministic
 *   - Mutate state or district objects
 *   - Import from Three.js, React, or WebGPU
 */

import type {
  GameState,
  HexId,
  AdjacencyCondition,
  AdjacencyDictionary,
  YieldMap,
} from "../../types";
import { TIER_MULTIPLIER } from "../../types";
import { HexMath } from "../../utils";

// ─── Core Solver ─────────────────────────────────────────────────────────────

/**
 * Resolve the adjacency yield bonuses for a single district.
 *
 * Algorithm:
 *   1. Look up the district in state.districts.
 *   2. Collect its six hex neighbours via HexMath.hexNeighbours.
 *   3. For each rule in dictionary[district.type]:
 *      a. Count matching neighbours using the rule's AdjacencyCondition.
 *      b. Compute raw bonus = matchCount × TIER_MULTIPLIER[tier] × baseAmount.
 *      c. Apply Math.floor to each raw bonus (spec: minor rules need 2
 *         matches to yield +1; floor prevents fractional accumulation).
 *      d. Accumulate into the result YieldMap.
 *
 * Returns an empty YieldMap `{}` if the district is not found, has no rules,
 * or none of its neighbours match any rule condition.
 */
export function resolveDistrictYield(
  districtId: string,
  state: GameState,
  dictionary: AdjacencyDictionary
): YieldMap {
  const district = state.districts.find((d) => d.district_id === districtId);
  if (!district) return {};

  const rules = dictionary[district.type];
  if (!rules || rules.length === 0) return {};

  const districtCoord = HexMath.parseHexKey(district.hex_id);
  const wrapOptions = state.worldgen?.isWrapped
    ? { wrap: true as const, mapWidth: state.mapSize.width }
    : undefined;
  const neighbourIds = HexMath.hexNeighbours(districtCoord, wrapOptions);

  const result: Record<string, number> = {};

  for (const rule of rules) {
    let matchCount = 0;
    for (const hexId of neighbourIds) {
      if (neighbourMatchesCondition(hexId, rule.condition, state)) {
        matchCount++;
      }
    }

    if (matchCount === 0) continue;

    const multiplier = TIER_MULTIPLIER[rule.tier];

    for (const [yieldKey, baseAmount] of Object.entries(rule.yields)) {
      // Math.floor is applied per rule so that minor (+0.5) tier correctly
      // requires two matching neighbours to produce +1. Standard and major
      // tiers with integer base amounts are unaffected (floor of integer = same).
      const bonus = Math.floor(matchCount * multiplier * baseAmount);
      result[yieldKey] = (result[yieldKey] ?? 0) + bonus;
    }
  }

  return result;
}

/**
 * Merge multiple YieldMaps into one by summing each key.
 * Useful when a single city needs the total yields of all its districts.
 */
export function mergeYieldMaps(...maps: YieldMap[]): YieldMap {
  const result: Record<string, number> = {};
  for (const map of maps) {
    for (const [key, value] of Object.entries(map)) {
      result[key] = (result[key] ?? 0) + value;
    }
  }
  return result;
}

// ─── Private: Condition Matching ─────────────────────────────────────────────

function neighbourMatchesCondition(
  hexId: HexId,
  condition: AdjacencyCondition,
  state: GameState
): boolean {
  if (condition.kind === "feature") {
    return state.map[hexId]?.feature === condition.value;
  }
  // "district" condition: the neighbouring hex hosts a district of the given type
  return state.districts.some(
    (d) => d.hex_id === hexId && d.type === condition.value
  );
}
