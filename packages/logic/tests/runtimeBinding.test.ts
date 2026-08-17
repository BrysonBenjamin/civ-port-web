import { compileOfficialMinimalRuleset } from "@civ/content";
import type { CompiledRuleset, RulesDefinition } from "@civ/rules";
import { describe, expect, it } from "vitest";
import {
  RulesRuntimeBindingError,
  resolvePackBootstrapBinding,
} from "../src/rules/runtimeBinding";

function replaceDefinition(
  compiled: CompiledRuleset,
  id: string,
  replace: (definition: RulesDefinition) => RulesDefinition,
): CompiledRuleset {
  return {
    ...compiled,
    definitionsById: {
      ...compiled.definitionsById,
      [id]: replace(compiled.definitionsById[id]),
    },
  };
}

describe("compiled-pack runtime content binding", () => {
  it("projects canonical yields, Farm, and Granary into immutable runtime data", () => {
    const binding = resolvePackBootstrapBinding(
      compileOfficialMinimalRuleset("GATHERING_STORM"),
    );

    expect(binding.runtimeContent.canonicalYields.YIELD_FAITH).toEqual({
      definitionId: "YIELD_FAITH",
      key: "faith",
      canonicalOrder: 5,
    });
    expect(binding.runtimeContent.improvements.farm).toEqual({
      definitionId: "IMPROVEMENT_FARM",
      yieldChanges: {
        food: 1,
        production: 0,
        gold: 0,
        science: 0,
        culture: 0,
        faith: 0,
      },
    });
    expect(binding.runtimeContent.buildings.BUILDING_GRANARY).toEqual({
      definitionId: "BUILDING_GRANARY",
      cost: 65,
      housing: 2,
      yieldChanges: {
        food: 1,
        production: 0,
        gold: 0,
        science: 0,
        culture: 0,
        faith: 0,
      },
      requiredDistrictId: "DISTRICT_CITY_CENTER",
    });
    expect(Object.isFrozen(binding.runtimeContent)).toBe(true);
    expect(Object.isFrozen(binding.runtimeContent.improvements)).toBe(true);
    expect(Object.isFrozen(binding.runtimeContent.improvements.farm.yieldChanges)).toBe(true);
  });

  it("fails closed when Farm runtime data is malformed", () => {
    const compiled = replaceDefinition(
      compileOfficialMinimalRuleset("STANDARD"),
      "IMPROVEMENT_FARM",
      (definition) => ({
        ...definition,
        data: {
          runtimeTypeId: "farm",
          yieldChanges: { YIELD_PRODUCTION: 1 },
        },
      }),
    );

    expect(() => resolvePackBootstrapBinding(compiled)).toThrow(
      RulesRuntimeBindingError,
    );
  });

  it("fails closed when Granary omits its City Center reference", () => {
    const compiled = replaceDefinition(
      compileOfficialMinimalRuleset("STANDARD"),
      "BUILDING_GRANARY",
      (definition) => ({
        ...definition,
        references: definition.references?.filter(
          (reference) => reference.id !== "DISTRICT_CITY_CENTER",
        ),
      }),
    );

    try {
      resolvePackBootstrapBinding(compiled);
      throw new Error("Expected runtime binding to reject malformed Granary content.");
    } catch (error) {
      expect(error).toBeInstanceOf(RulesRuntimeBindingError);
      expect((error as RulesRuntimeBindingError).issues).toContainEqual(
        expect.objectContaining({ code: "missing_runtime_reference" }),
      );
    }
  });
});
