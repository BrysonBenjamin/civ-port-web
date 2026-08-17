import { describe, expect, it } from "vitest";
import {
  RulesPackValidationError,
  parseRulesPack,
  validateRulesPack,
} from "../src";

function definition(
  id: string,
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    id,
    kind: "MECHANIC",
    name: id,
    ...overrides,
  };
}

function pack(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    format: "civ-rules-pack",
    version: 1,
    id: "test.base",
    name: "Test Base",
    layer: "base",
    priority: 0,
    supportedRulesets: ["STANDARD"],
    dependencies: [],
    operations: [
      { op: "define", definition: definition("MECHANIC_ALPHA") },
    ],
    ...overrides,
  };
}

describe("rules-pack validation", () => {
  it("normalizes defaults while preserving inert JSON data", () => {
    const input = pack({
      priority: undefined,
      dependencies: undefined,
      operations: [
        {
          op: "define",
          definition: definition("MECHANIC_ALPHA", {
            formulas: [
              {
                id: "SCORE",
                expression: {
                  op: "conditional",
                  condition: {
                    op: "predicate",
                    predicate: "ALWAYS",
                    args: { expected: true },
                  },
                  whenTrue: { op: "literal", value: 1 },
                  whenFalse: { op: "literal", value: 0 },
                },
              },
            ],
          }),
        },
      ],
    });

    // Explicit undefined is not JSON-safe. Removing the absent fields models a
    // real JSON document and lets the parser supply canonical defaults.
    delete input.priority;
    delete input.dependencies;

    const parsed = parseRulesPack(input);
    expect(parsed.priority).toBe(0);
    expect(parsed.dependencies).toEqual([]);
    expect(parsed.operations[0]).toMatchObject({ op: "define" });
  });

  it("rejects unknown properties at every fixed schema boundary", () => {
    const result = validateRulesPack(
      pack({
        surprise: true,
        operations: [
          {
            op: "define",
            definition: definition("MECHANIC_ALPHA", {
              effects: [
                {
                  handler: "SET_STAT",
                  mystery: "silent behavior is forbidden",
                },
              ],
            }),
          },
        ],
      }),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues.filter((issue) => issue.code === "unknown_property"))
        .toHaveLength(2);
    }
  });

  it("rejects functions, non-finite numbers, and cyclic objects", () => {
    const functionResult = validateRulesPack(
      pack({
        operations: [
          {
            op: "define",
            definition: definition("MECHANIC_ALPHA", {
              data: { execute: () => "not inert" },
            }),
          },
        ],
      }),
    );
    expect(functionResult.ok).toBe(false);
    if (!functionResult.ok) {
      expect(functionResult.issues.map((issue) => issue.code)).toContain(
        "non_json_value",
      );
    }

    const numberResult = validateRulesPack(
      pack({
        operations: [
          {
            op: "define",
            definition: definition("MECHANIC_ALPHA", {
              data: { score: Number.POSITIVE_INFINITY },
            }),
          },
        ],
      }),
    );
    expect(numberResult.ok).toBe(false);
    if (!numberResult.ok) {
      expect(numberResult.issues.map((issue) => issue.code)).toContain(
        "non_json_number",
      );
    }

    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    const cycleResult = validateRulesPack(
      pack({
        operations: [
          {
            op: "define",
            definition: definition("MECHANIC_ALPHA", { data: cyclic }),
          },
        ],
      }),
    );
    expect(cycleResult.ok).toBe(false);
    if (!cycleResult.ok) {
      expect(cycleResult.issues.map((issue) => issue.code)).toContain(
        "cyclic_json",
      );
    }

    let getterExecuted = false;
    const accessorData: Record<string, unknown> = {};
    Object.defineProperty(accessorData, "danger", {
      enumerable: true,
      get: () => {
        getterExecuted = true;
        return 1;
      },
    });
    const accessorResult = validateRulesPack(
      pack({
        operations: [
          {
            op: "define",
            definition: definition("MECHANIC_ALPHA", { data: accessorData }),
          },
        ],
      }),
    );
    expect(accessorResult.ok).toBe(false);
    expect(getterExecuted).toBe(false);
    if (!accessorResult.ok) {
      expect(accessorResult.issues.map((issue) => issue.code)).toContain(
        "accessor_property",
      );
    }
  });

  it("rejects replacement renames and malformed DSL nodes", () => {
    const result = validateRulesPack(
      pack({
        operations: [
          {
            op: "replace",
            id: "MECHANIC_ALPHA",
            definition: definition("MECHANIC_BETA", {
              formulas: [
                {
                  id: "BROKEN",
                  expression: { op: "teleport", value: 4 },
                },
              ],
            }),
          },
        ],
      }),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues.map((issue) => issue.code)).toEqual(
        expect.arrayContaining([
          "replacement_id_mismatch",
          "unknown_formula_operator",
        ]),
      );
    }
    expect(() => parseRulesPack(pack({ version: 2 }))).toThrow(
      RulesPackValidationError,
    );
  });
});
