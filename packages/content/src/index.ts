import {
  RULESET_IDS,
  compileRulesPacks,
  parseRulesPack,
} from "@civ/rules";
import type {
  CompiledRuleset,
  RulesRuntimeRegistry,
  RulesetId,
} from "@civ/rules";
import minimalCorePackJson from "./packs/minimal-core.json";

/**
 * Identifier contract for the compiler fixture. Declaring an id here does not
 * claim that `@civ/logic` executes it yet; runtime registration is a later
 * migration gate.
 */
export const OFFICIAL_MINIMAL_HANDLER_CATALOG = Object.freeze({
  requirementPredicates: [
    "ALWAYS",
    "CITY_CAN_GROW",
    "CITY_POPULATION_AT_LEAST",
    "PLAYER_HAS_CIVIC",
    "PLAYER_HAS_TECH",
  ],
  targetSelectors: [
    "EVENT_SUBJECT",
    "OWNER",
    "OWNER_CITIES",
    "OWNER_UNITS",
    "SELF",
  ],
  effectHandlers: [
    "ACCUMULATE_CITY_FOOD",
    "GRANT_YIELD",
    "MODIFY_STAT",
    "SET_STAT",
    "UNLOCK_CONTENT",
  ],
  eventTypes: [
    "CITY_FOUNDED",
    "CITY_POPULATION_CHANGED",
    "CIVIC_COMPLETED",
    "TECH_RESEARCHED",
    "TURN_ENDED",
    "TURN_STARTED",
  ],
  phaseIds: ["PLAYER_ACTIONS", "TURN_END", "TURN_START"],
  rngStreams: ["BARBARIAN", "COMBAT", "GOODY_HUT", "WORLDGEN"],
} as const satisfies RulesRuntimeRegistry);

/**
 * Minimal official graph. Pack-backed logic sessions consume its standard
 * start profile and unit runtime fields; the general DSL remains inert until a
 * later Wave 1 execution migration.
 */
export const OFFICIAL_MINIMAL_CORE_PACK = parseRulesPack(minimalCorePackJson);

export const OFFICIAL_SUPPORTED_RULESETS = RULESET_IDS;

export function compileOfficialMinimalRuleset(
  ruleset: RulesetId = "GATHERING_STORM",
): CompiledRuleset {
  return compileRulesPacks([OFFICIAL_MINIMAL_CORE_PACK], {
    ruleset,
    registry: OFFICIAL_MINIMAL_HANDLER_CATALOG,
  });
}
