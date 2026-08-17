import { describe, expect, it } from "vitest";
import {
  RulesCompilationError,
  compileRulesPacks,
  hashRulesValue,
  stableRulesStringify,
} from "../src";
import type { RulesRuntimeRegistry } from "../src";

const REGISTRY = {
  requirementPredicates: ["ALWAYS"],
  targetSelectors: ["OWNER", "SELF"],
  effectHandlers: ["SET_STAT"],
  eventTypes: ["TURN_ENDED"],
  phaseIds: ["TURN_END"],
  rngStreams: ["COMBAT"],
} as const satisfies RulesRuntimeRegistry;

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

interface PackOptions {
  readonly layer?: string;
  readonly priority?: number;
  readonly dependencies?: readonly Record<string, unknown>[];
  readonly operations?: readonly Record<string, unknown>[];
  readonly supportedRulesets?: readonly string[];
}

function pack(id: string, options: PackOptions = {}): Record<string, unknown> {
  return {
    format: "civ-rules-pack",
    version: 1,
    id,
    name: id,
    layer: options.layer ?? "base",
    priority: options.priority ?? 0,
    supportedRulesets: options.supportedRulesets ?? ["STANDARD"],
    dependencies: options.dependencies ?? [],
    operations:
      options.operations ?? [
        { op: "define", definition: definition("MECHANIC_ALPHA") },
      ],
  };
}

function dependency(id: string): Record<string, unknown> {
  return { id, version: 1 };
}

function compilationCodes(action: () => unknown): readonly string[] {
  try {
    action();
  } catch (error) {
    if (error instanceof RulesCompilationError) {
      return error.issues.map((issue) => issue.code);
    }
    throw error;
  }
  throw new Error("Expected rules compilation to fail.");
}

describe("rules-pack compiler", () => {
  it("orders layered dependencies and hashes them independently of caller order", () => {
    const base = pack("test.base", {
      operations: [
        { op: "define", definition: definition("MECHANIC_ALPHA") },
      ],
    });
    const content = pack("test.content", {
      layer: "content",
      dependencies: [dependency("test.base")],
      operations: [
        {
          op: "define",
          definition: definition("MECHANIC_BETA", {
            references: [
              {
                id: "MECHANIC_ALPHA",
                kind: "MECHANIC",
                relation: "extends",
              },
            ],
          }),
        },
      ],
    });

    const first = compileRulesPacks([content, base], {
      ruleset: "STANDARD",
      registry: REGISTRY,
    });
    const second = compileRulesPacks([base, content], {
      ruleset: "STANDARD",
      registry: REGISTRY,
    });

    expect(first.packOrder).toEqual(["test.base", "test.content"]);
    expect(second.packOrder).toEqual(first.packOrder);
    expect(second.packHash).toBe(first.packHash);
    expect(first.definitions.map((entry) => entry.id)).toEqual([
      "MECHANIC_ALPHA",
      "MECHANIC_BETA",
    ]);
    expect(Object.isFrozen(first)).toBe(true);
    expect(Object.isFrozen(first.definitionsById.MECHANIC_ALPHA)).toBe(true);
  });

  it("rejects missing, cyclic, and inverted dependencies", () => {
    expect(
      compilationCodes(() =>
        compileRulesPacks(
          [
            pack("test.base", {
              dependencies: [dependency("test.missing")],
            }),
          ],
          { ruleset: "STANDARD", registry: REGISTRY },
        ),
      ),
    ).toContain("missing_dependency");

    const cycleA = pack("test.a", {
      dependencies: [dependency("test.b")],
      operations: [
        { op: "define", definition: definition("MECHANIC_ALPHA") },
      ],
    });
    const cycleB = pack("test.b", {
      dependencies: [dependency("test.a")],
      operations: [
        { op: "define", definition: definition("MECHANIC_BETA") },
      ],
    });
    expect(
      compilationCodes(() =>
        compileRulesPacks([cycleA, cycleB], {
          ruleset: "STANDARD",
          registry: REGISTRY,
        }),
      ),
    ).toContain("dependency_cycle");

    const later = pack("test.later", {
      layer: "content",
      operations: [
        { op: "define", definition: definition("MECHANIC_BETA") },
      ],
    });
    const invertedBase = pack("test.base", {
      dependencies: [dependency("test.later")],
    });
    expect(
      compilationCodes(() =>
        compileRulesPacks([invertedBase, later], {
          ruleset: "STANDARD",
          registry: REGISTRY,
        }),
      ),
    ).toContain("dependency_layer_inversion");
  });

  it("applies strict define, replace, and remove operations", () => {
    const base = pack("test.base", {
      operations: [
        { op: "define", definition: definition("MECHANIC_ALPHA") },
        { op: "define", definition: definition("MECHANIC_BETA") },
      ],
    });
    const override = pack("test.override", {
      layer: "content",
      dependencies: [dependency("test.base")],
      operations: [
        {
          op: "replace",
          id: "MECHANIC_ALPHA",
          definition: definition("MECHANIC_ALPHA", { name: "Replaced Alpha" }),
        },
        { op: "remove", id: "MECHANIC_BETA" },
      ],
    });
    const compiled = compileRulesPacks([base, override], {
      ruleset: "STANDARD",
      registry: REGISTRY,
    });

    expect(compiled.definitions.map((entry) => entry.id)).toEqual([
      "MECHANIC_ALPHA",
    ]);
    expect(compiled.definitionsById.MECHANIC_ALPHA.name).toBe("Replaced Alpha");
    expect(compiled.sourcePackByDefinition.MECHANIC_ALPHA).toBe("test.override");

    const duplicate = pack("test.duplicate", {
      layer: "content",
      dependencies: [dependency("test.base")],
      operations: [
        { op: "define", definition: definition("MECHANIC_ALPHA") },
      ],
    });
    expect(
      compilationCodes(() =>
        compileRulesPacks([base, duplicate], {
          ruleset: "STANDARD",
          registry: REGISTRY,
        }),
      ),
    ).toContain("duplicate_definition");

    const missingTargets = pack("test.missing-targets", {
      layer: "content",
      dependencies: [dependency("test.base")],
      operations: [
        {
          op: "replace",
          id: "MECHANIC_GAMMA",
          definition: definition("MECHANIC_GAMMA"),
        },
        { op: "remove", id: "MECHANIC_DELTA" },
      ],
    });
    expect(
      compilationCodes(() =>
        compileRulesPacks([base, missingTargets], {
          ruleset: "STANDARD",
          registry: REGISTRY,
        }),
      ),
    ).toEqual(
      expect.arrayContaining([
        "unknown_replacement_target",
        "unknown_removal_target",
      ]),
    );
  });

  it("rejects unresolved, kind-mismatched, and cyclic prerequisites", () => {
    const unresolved = pack("test.base", {
      operations: [
        {
          op: "define",
          definition: definition("MECHANIC_ALPHA", {
            references: [{ id: "MECHANIC_MISSING", kind: "MECHANIC" }],
          }),
        },
      ],
    });
    expect(
      compilationCodes(() =>
        compileRulesPacks([unresolved], {
          ruleset: "STANDARD",
          registry: REGISTRY,
        }),
      ),
    ).toContain("unresolved_reference");

    const mismatch = pack("test.base", {
      operations: [
        { op: "define", definition: definition("MECHANIC_ALPHA") },
        {
          op: "define",
          definition: definition("MECHANIC_BETA", {
            references: [{ id: "MECHANIC_ALPHA", kind: "UNIT" }],
          }),
        },
      ],
    });
    expect(
      compilationCodes(() =>
        compileRulesPacks([mismatch], {
          ruleset: "STANDARD",
          registry: REGISTRY,
        }),
      ),
    ).toContain("reference_kind_mismatch");

    const prerequisiteCycle = pack("test.base", {
      operations: [
        {
          op: "define",
          definition: definition("MECHANIC_ALPHA", {
            prerequisites: [{ id: "MECHANIC_BETA", kind: "MECHANIC" }],
          }),
        },
        {
          op: "define",
          definition: definition("MECHANIC_BETA", {
            prerequisites: [{ id: "MECHANIC_ALPHA", kind: "MECHANIC" }],
          }),
        },
      ],
    });
    expect(
      compilationCodes(() =>
        compileRulesPacks([prerequisiteCycle], {
          ruleset: "STANDARD",
          registry: REGISTRY,
        }),
      ),
    ).toContain("prerequisite_cycle");
  });

  it("rejects every unregistered executable identifier surface", () => {
    const unsupported = pack("test.base", {
      operations: [
        {
          op: "define",
          definition: definition("MECHANIC_ALPHA", {
            requirements: { op: "predicate", predicate: "UNKNOWN_PREDICATE" },
            target: { selector: "UNKNOWN_SELECTOR" },
            formulas: [
              {
                id: "RANDOM_SCORE",
                expression: {
                  op: "random",
                  stream: "UNKNOWN_STREAM",
                  min: 0,
                  max: 1,
                },
              },
            ],
            effects: [
              {
                handler: "UNKNOWN_EFFECT",
                rng: { stream: "UNKNOWN_STREAM", draws: 1 },
              },
            ],
            triggers: [
              {
                id: "UNKNOWN_TRIGGER",
                event: "UNKNOWN_EVENT",
                effects: [{ handler: "UNKNOWN_EFFECT" }],
              },
            ],
            phases: [
              {
                id: "UNKNOWN_PHASE_RULE",
                phase: "UNKNOWN_PHASE",
                order: 1,
                effects: [{ handler: "UNKNOWN_EFFECT" }],
              },
            ],
          }),
        },
      ],
    });

    const codes = compilationCodes(() =>
      compileRulesPacks([unsupported], {
        ruleset: "STANDARD",
        registry: REGISTRY,
      }),
    );
    expect(codes).toEqual(
      expect.arrayContaining([
        "unsupported_requirement_predicate",
        "unsupported_target_selector",
        "unsupported_effect_handler",
        "unsupported_event_type",
        "unsupported_phase",
        "unsupported_rng_stream",
      ]),
    );
  });

  it("compiles the complete valid DSL surface as inert data", () => {
    const dslPack = pack("test.base", {
      operations: [
        { op: "define", definition: definition("MECHANIC_ALPHA") },
        {
          op: "define",
          definition: definition("MECHANIC_BETA", {
            requirements: {
              op: "all",
              requirements: [
                { op: "predicate", predicate: "ALWAYS" },
                {
                  op: "not",
                  requirement: { op: "predicate", predicate: "ALWAYS" },
                },
              ],
            },
            target: {
              selector: "SELF",
              references: [{ id: "MECHANIC_ALPHA", kind: "MECHANIC" }],
              where: { op: "predicate", predicate: "ALWAYS" },
            },
            formulas: [
              {
                id: "LOOKUP_SCORE",
                expression: {
                  op: "lookup",
                  table: { id: "MECHANIC_ALPHA", kind: "MECHANIC" },
                  key: { op: "literal", value: 1 },
                  fallback: {
                    op: "random",
                    stream: "COMBAT",
                    min: 0,
                    max: 1,
                  },
                },
              },
            ],
            effects: [
              {
                handler: "SET_STAT",
                target: { selector: "OWNER" },
                value: {
                  op: "conditional",
                  condition: { op: "predicate", predicate: "ALWAYS" },
                  whenTrue: { op: "literal", value: 2 },
                  whenFalse: { op: "literal", value: 0 },
                },
                rng: { stream: "COMBAT", draws: 1 },
              },
            ],
            triggers: [
              {
                id: "ON_TURN_END",
                event: "TURN_ENDED",
                effects: [{ handler: "SET_STAT" }],
              },
            ],
            phases: [
              {
                id: "TURN_END_RULE",
                phase: "TURN_END",
                order: 10,
                effects: [{ handler: "SET_STAT" }],
              },
            ],
          }),
        },
      ],
    });

    const compiled = compileRulesPacks([dslPack], {
      ruleset: "STANDARD",
      registry: REGISTRY,
    });
    expect(compiled.definitionsById.MECHANIC_BETA.formulas?.[0].id).toBe(
      "LOOKUP_SCORE",
    );
  });

  it("rejects ruleset incompatibility and malformed runtime registries", () => {
    const base = pack("test.base", {
      supportedRulesets: ["GATHERING_STORM"],
    });
    expect(
      compilationCodes(() =>
        compileRulesPacks([base], {
          ruleset: "STANDARD",
          registry: REGISTRY,
        }),
      ),
    ).toContain("incompatible_ruleset");

    expect(
      compilationCodes(() =>
        compileRulesPacks([pack("test.base")], {
          ruleset: "STANDARD",
          registry: {
            ...REGISTRY,
            effectHandlers: ["SET_STAT", "SET_STAT"],
          },
        }),
      ),
    ).toContain("duplicate_registry_identifier");
  });

  it("canonicalizes object keys for deterministic non-cryptographic hashing", () => {
    const left = { beta: [2, { zeta: true, alpha: "x" }], alpha: 1 };
    const right = { alpha: 1, beta: [2, { alpha: "x", zeta: true }] };
    expect(stableRulesStringify(left)).toBe(stableRulesStringify(right));
    expect(hashRulesValue(left)).toBe(hashRulesValue(right));
    expect(hashRulesValue(left)).toMatch(/^fnv1a64-utf16:[0-9a-f]{16}$/);
  });
});
