import { describe, expect, it } from "vitest";
import {
  OFFICIAL_MINIMAL_CORE_PACK,
  OFFICIAL_SUPPORTED_RULESETS,
  compileOfficialMinimalRuleset,
} from "../src";

const CANONICAL_YIELDS = [
  "YIELD_CULTURE",
  "YIELD_FAITH",
  "YIELD_FOOD",
  "YIELD_GOLD",
  "YIELD_PRODUCTION",
  "YIELD_SCIENCE",
] as const;

describe("official minimal core content", () => {
  it("is parsed from JSON and compiles for every supported ruleset", () => {
    expect(OFFICIAL_MINIMAL_CORE_PACK.id).toBe("official.civ6.minimal-core");

    for (const ruleset of OFFICIAL_SUPPORTED_RULESETS) {
      const compiled = compileOfficialMinimalRuleset(ruleset);
      expect(compiled.ruleset).toBe(ruleset);
      expect(compiled.packOrder).toEqual(["official.civ6.minimal-core"]);
      expect(compiled.definitions).toHaveLength(17);
      expect(compiled.definitionIdsByKind.YIELD).toEqual(CANONICAL_YIELDS);
      expect(compiled.packHash).toMatch(/^fnv1a64-utf16:[0-9a-f]{16}$/);
    }
  });

  it("produces a stable hash and source index", () => {
    const first = compileOfficialMinimalRuleset("GATHERING_STORM");
    const second = compileOfficialMinimalRuleset("GATHERING_STORM");

    expect(second.packHash).toBe(first.packHash);
    expect(first.definitionsById.TECH_POTTERY.references).toContainEqual({
      id: "BUILDING_GRANARY",
      kind: "BUILDING",
      relation: "unlocks",
    });
    expect(first.sourcePackByDefinition.BUILDING_GRANARY).toBe(
      "official.civ6.minimal-core",
    );
    expect(first.definitionsById.IMPROVEMENT_FARM.data).toEqual({
      runtimeTypeId: "farm",
      yieldChanges: { YIELD_FOOD: 1 },
    });
    expect(first.definitionsById.MECHANIC_CITY_GROWTH.formulas?.[0].id).toBe(
      "FOOD_TO_GROW",
    );
    expect(first.definitionsById.SCENARIO_STANDARD_START.references).toHaveLength(2);
  });
});
