import {
  COMPILED_RULESET_FORMAT,
  RULES_DEFINITION_KINDS,
  RULES_PACK_LAYERS,
  RULES_PACK_VERSION,
} from "./types";
import type {
  CompiledRuleset,
  ContentReference,
  EffectExpression,
  FormulaExpression,
  PhaseRule,
  RequirementExpression,
  RulesCompilationIssue,
  RulesCompileOptions,
  RulesDefinition,
  RulesDefinitionKind,
  RulesPack,
  RulesRuntimeRegistry,
  TargetExpression,
  TriggerRule,
} from "./types";
import {
  isRulesHandlerId,
  isRulesetId,
  validateRulesPack,
} from "./validation";

const MAX_PACKS_PER_COMPILATION = 512;
const HASH_MASK_64 = BigInt("0xffffffffffffffff");
const FNV1A_OFFSET_64 = BigInt("0xcbf29ce484222325");
const FNV1A_PRIME_64 = BigInt("0x100000001b3");

type Path = readonly (string | number)[];

interface RegistrySets {
  readonly requirementPredicates: ReadonlySet<string>;
  readonly targetSelectors: ReadonlySet<string>;
  readonly effectHandlers: ReadonlySet<string>;
  readonly eventTypes: ReadonlySet<string>;
  readonly phaseIds: ReadonlySet<string>;
  readonly rngStreams: ReadonlySet<string>;
}

interface DefinitionEntry {
  readonly definition: RulesDefinition;
  readonly sourcePackId: string;
}

interface SemanticValidationContext {
  readonly definition: RulesDefinition;
  readonly sourcePackId: string;
  readonly definitions: ReadonlyMap<string, DefinitionEntry>;
  readonly registry: RegistrySets;
  readonly issues: RulesCompilationIssue[];
}

export class RulesCompilationError extends Error {
  readonly issues: readonly RulesCompilationIssue[];

  constructor(issues: readonly RulesCompilationIssue[]) {
    super(formatCompilationIssues(issues));
    this.name = "RulesCompilationError";
    this.issues = issues;
  }
}

function formatPath(path: Path): string {
  return path.length === 0 ? "<root>" : path.map(String).join(".");
}

function formatCompilationIssues(
  issues: readonly RulesCompilationIssue[],
): string {
  return issues
    .map((issue) => `${formatPath(issue.path)}: ${issue.message}`)
    .join("; ");
}

function pushIssue(
  issues: RulesCompilationIssue[],
  path: Path,
  code: string,
  message: string,
  context: { readonly packId?: string; readonly definitionId?: string } = {},
): void {
  issues.push({ path, code, message, ...context });
}

function layerRank(pack: RulesPack): number {
  return RULES_PACK_LAYERS.indexOf(pack.layer);
}

function compareIdentifiers(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function comparePacks(left: RulesPack, right: RulesPack): number {
  return (
    layerRank(left) - layerRank(right) ||
    left.priority - right.priority ||
    compareIdentifiers(left.id, right.id)
  );
}

function normalizeRegistry(
  registry: RulesRuntimeRegistry,
  issues: RulesCompilationIssue[],
): RegistrySets {
  const keys = [
    "requirementPredicates",
    "targetSelectors",
    "effectHandlers",
    "eventTypes",
    "phaseIds",
    "rngStreams",
  ] as const;

  const normalized: Record<(typeof keys)[number], ReadonlySet<string>> = {
    requirementPredicates: new Set<string>(),
    targetSelectors: new Set<string>(),
    effectHandlers: new Set<string>(),
    eventTypes: new Set<string>(),
    phaseIds: new Set<string>(),
    rngStreams: new Set<string>(),
  };

  if (typeof registry !== "object" || registry === null || Array.isArray(registry)) {
    pushIssue(
      issues,
      ["registry"],
      "invalid_registry",
      "The runtime registry must be an object.",
    );
    return normalized;
  }

  for (const key of keys) {
    const values = registry[key];
    if (!Array.isArray(values)) {
      pushIssue(
        issues,
        ["registry", key],
        "invalid_registry",
        `${key} must be an array of handler identifiers.`,
      );
      continue;
    }

    const entries = new Set<string>();
    values.forEach((value, index) => {
      if (!isRulesHandlerId(value)) {
        pushIssue(
          issues,
          ["registry", key, index],
          "invalid_registry_identifier",
          `${key} entries must be uppercase rules identifiers.`,
        );
        return;
      }
      if (entries.has(value)) {
        pushIssue(
          issues,
          ["registry", key, index],
          "duplicate_registry_identifier",
          `${key} contains duplicate identifier "${value}".`,
        );
        return;
      }
      entries.add(value);
    });
    normalized[key] = entries;
  }

  return normalized;
}

function orderPacks(
  packs: readonly RulesPack[],
  packById: ReadonlyMap<string, RulesPack>,
): readonly RulesPack[] | undefined {
  const indegree = new Map<string, number>();
  const dependents = new Map<string, string[]>();

  for (const pack of packs) {
    indegree.set(pack.id, pack.dependencies.length);
    dependents.set(pack.id, []);
  }
  for (const pack of packs) {
    for (const dependency of pack.dependencies) {
      dependents.get(dependency.id)?.push(pack.id);
    }
  }
  for (const ids of dependents.values()) {
    ids.sort();
  }

  const ready = packs
    .filter((pack) => indegree.get(pack.id) === 0)
    .slice()
    .sort(comparePacks);
  const ordered: RulesPack[] = [];

  while (ready.length > 0) {
    const next = ready.shift();
    if (next === undefined) {
      break;
    }
    ordered.push(next);

    for (const dependentId of dependents.get(next.id) ?? []) {
      const remaining = (indegree.get(dependentId) ?? 0) - 1;
      indegree.set(dependentId, remaining);
      if (remaining === 0) {
        const dependent = packById.get(dependentId);
        if (dependent !== undefined) {
          ready.push(dependent);
          ready.sort(comparePacks);
        }
      }
    }
  }

  return ordered.length === packs.length ? ordered : undefined;
}

function validateReference(
  reference: ContentReference,
  path: Path,
  context: SemanticValidationContext,
): void {
  const resolved = context.definitions.get(reference.id);
  if (resolved === undefined) {
    pushIssue(
      context.issues,
      path,
      "unresolved_reference",
      `Reference "${reference.id}" does not resolve in the compiled ruleset.`,
      {
        packId: context.sourcePackId,
        definitionId: context.definition.id,
      },
    );
    return;
  }

  if (
    reference.kind !== undefined &&
    resolved.definition.kind !== reference.kind
  ) {
    pushIssue(
      context.issues,
      [...path, "kind"],
      "reference_kind_mismatch",
      `Reference "${reference.id}" expects ${reference.kind} but resolves to ${resolved.definition.kind}.`,
      {
        packId: context.sourcePackId,
        definitionId: context.definition.id,
      },
    );
  }
}

function validateReferences(
  references: readonly ContentReference[] | undefined,
  path: Path,
  context: SemanticValidationContext,
): void {
  references?.forEach((reference, index) =>
    validateReference(reference, [...path, index], context),
  );
}

function validateRequirement(
  requirement: RequirementExpression,
  path: Path,
  context: SemanticValidationContext,
): void {
  if (requirement.op === "all" || requirement.op === "any") {
    requirement.requirements.forEach((nested, index) =>
      validateRequirement(
        nested,
        [...path, "requirements", index],
        context,
      ),
    );
    return;
  }
  if (requirement.op === "not") {
    validateRequirement(requirement.requirement, [...path, "requirement"], context);
    return;
  }

  if (requirement.op !== "predicate") {
    return;
  }

  if (!context.registry.requirementPredicates.has(requirement.predicate)) {
    pushIssue(
      context.issues,
      [...path, "predicate"],
      "unsupported_requirement_predicate",
      `Requirement predicate "${requirement.predicate}" is not registered by the runtime.`,
      {
        packId: context.sourcePackId,
        definitionId: context.definition.id,
      },
    );
  }
  validateReferences(requirement.references, [...path, "references"], context);
}

function validateFormula(
  formula: FormulaExpression,
  path: Path,
  context: SemanticValidationContext,
): void {
  if (
    formula.op === "literal" ||
    formula.op === "context"
  ) {
    return;
  }
  if (
    formula.op === "add" ||
    formula.op === "multiply" ||
    formula.op === "min" ||
    formula.op === "max"
  ) {
    formula.values.forEach((nested, index) =>
      validateFormula(nested, [...path, "values", index], context),
    );
    return;
  }
  if (formula.op === "subtract" || formula.op === "divide") {
    validateFormula(formula.left, [...path, "left"], context);
    validateFormula(formula.right, [...path, "right"], context);
    return;
  }
  if (formula.op === "clamp") {
    validateFormula(formula.value, [...path, "value"], context);
    validateFormula(formula.min, [...path, "min"], context);
    validateFormula(formula.max, [...path, "max"], context);
    return;
  }
  if (
    formula.op === "floor" ||
    formula.op === "ceil" ||
    formula.op === "round"
  ) {
    validateFormula(formula.value, [...path, "value"], context);
    return;
  }
  if (formula.op === "conditional") {
    validateRequirement(formula.condition, [...path, "condition"], context);
    validateFormula(formula.whenTrue, [...path, "whenTrue"], context);
    validateFormula(formula.whenFalse, [...path, "whenFalse"], context);
    return;
  }
  if (formula.op === "lookup") {
    validateReference(formula.table, [...path, "table"], context);
    validateFormula(formula.key, [...path, "key"], context);
    if (formula.fallback !== undefined) {
      validateFormula(formula.fallback, [...path, "fallback"], context);
    }
    return;
  }

  if (formula.op !== "random") {
    return;
  }

  if (!context.registry.rngStreams.has(formula.stream)) {
    pushIssue(
      context.issues,
      [...path, "stream"],
      "unsupported_rng_stream",
      `RNG stream "${formula.stream}" is not registered by the runtime.`,
      {
        packId: context.sourcePackId,
        definitionId: context.definition.id,
      },
    );
  }
}

function validateTarget(
  target: TargetExpression,
  path: Path,
  context: SemanticValidationContext,
): void {
  if (!context.registry.targetSelectors.has(target.selector)) {
    pushIssue(
      context.issues,
      [...path, "selector"],
      "unsupported_target_selector",
      `Target selector "${target.selector}" is not registered by the runtime.`,
      {
        packId: context.sourcePackId,
        definitionId: context.definition.id,
      },
    );
  }
  validateReferences(target.references, [...path, "references"], context);
  if (target.where !== undefined) {
    validateRequirement(target.where, [...path, "where"], context);
  }
}

function validateEffect(
  effect: EffectExpression,
  path: Path,
  context: SemanticValidationContext,
): void {
  if (!context.registry.effectHandlers.has(effect.handler)) {
    pushIssue(
      context.issues,
      [...path, "handler"],
      "unsupported_effect_handler",
      `Effect handler "${effect.handler}" is not registered by the runtime.`,
      {
        packId: context.sourcePackId,
        definitionId: context.definition.id,
      },
    );
  }
  if (effect.target !== undefined) {
    validateTarget(effect.target, [...path, "target"], context);
  }
  if (effect.value !== undefined) {
    validateFormula(effect.value, [...path, "value"], context);
  }
  validateReferences(effect.references, [...path, "references"], context);
  if (
    effect.rng !== undefined &&
    !context.registry.rngStreams.has(effect.rng.stream)
  ) {
    pushIssue(
      context.issues,
      [...path, "rng", "stream"],
      "unsupported_rng_stream",
      `RNG stream "${effect.rng.stream}" is not registered by the runtime.`,
      {
        packId: context.sourcePackId,
        definitionId: context.definition.id,
      },
    );
  }
}

function validateTrigger(
  trigger: TriggerRule,
  path: Path,
  context: SemanticValidationContext,
): void {
  if (!context.registry.eventTypes.has(trigger.event)) {
    pushIssue(
      context.issues,
      [...path, "event"],
      "unsupported_event_type",
      `Event type "${trigger.event}" is not registered by the runtime.`,
      {
        packId: context.sourcePackId,
        definitionId: context.definition.id,
      },
    );
  }
  if (trigger.requirements !== undefined) {
    validateRequirement(
      trigger.requirements,
      [...path, "requirements"],
      context,
    );
  }
  trigger.effects.forEach((effect, index) =>
    validateEffect(effect, [...path, "effects", index], context),
  );
}

function validatePhase(
  phase: PhaseRule,
  path: Path,
  context: SemanticValidationContext,
): void {
  if (!context.registry.phaseIds.has(phase.phase)) {
    pushIssue(
      context.issues,
      [...path, "phase"],
      "unsupported_phase",
      `Phase "${phase.phase}" is not registered by the runtime.`,
      {
        packId: context.sourcePackId,
        definitionId: context.definition.id,
      },
    );
  }
  if (phase.requirements !== undefined) {
    validateRequirement(phase.requirements, [...path, "requirements"], context);
  }
  phase.effects.forEach((effect, index) =>
    validateEffect(effect, [...path, "effects", index], context),
  );
}

function validateDefinitionSemantics(
  entry: DefinitionEntry,
  definitions: ReadonlyMap<string, DefinitionEntry>,
  registry: RegistrySets,
  issues: RulesCompilationIssue[],
): void {
  const definition = entry.definition;
  const root: Path = ["definitions", definition.id];
  const context: SemanticValidationContext = {
    definition,
    sourcePackId: entry.sourcePackId,
    definitions,
    registry,
    issues,
  };

  validateReferences(definition.prerequisites, [...root, "prerequisites"], context);
  validateReferences(definition.references, [...root, "references"], context);
  if (definition.requirements !== undefined) {
    validateRequirement(
      definition.requirements,
      [...root, "requirements"],
      context,
    );
  }
  if (definition.target !== undefined) {
    validateTarget(definition.target, [...root, "target"], context);
  }
  definition.formulas?.forEach((formula, index) =>
    validateFormula(
      formula.expression,
      [...root, "formulas", index, "expression"],
      context,
    ),
  );
  definition.effects?.forEach((effect, index) =>
    validateEffect(effect, [...root, "effects", index], context),
  );
  definition.triggers?.forEach((trigger, index) =>
    validateTrigger(trigger, [...root, "triggers", index], context),
  );
  definition.phases?.forEach((phase, index) =>
    validatePhase(phase, [...root, "phases", index], context),
  );
}

function findPrerequisiteCycle(
  definitions: ReadonlyMap<string, DefinitionEntry>,
): readonly string[] | undefined {
  const visited = new Set<string>();
  const visiting = new Set<string>();
  const stack: string[] = [];

  const visit = (id: string): readonly string[] | undefined => {
    if (visiting.has(id)) {
      const start = stack.indexOf(id);
      return [...stack.slice(start), id];
    }
    if (visited.has(id)) {
      return undefined;
    }

    visiting.add(id);
    stack.push(id);
    const prerequisites = (definitions.get(id)?.definition.prerequisites ?? [])
      .map((reference) => reference.id)
      .filter((referenceId) => definitions.has(referenceId))
      .slice()
      .sort();
    for (const prerequisiteId of prerequisites) {
      const cycle = visit(prerequisiteId);
      if (cycle !== undefined) {
        return cycle;
      }
    }
    stack.pop();
    visiting.delete(id);
    visited.add(id);
    return undefined;
  };

  for (const id of [...definitions.keys()].sort()) {
    const cycle = visit(id);
    if (cycle !== undefined) {
      return cycle;
    }
  }
  return undefined;
}

function stableStringifyInternal(
  value: unknown,
  stack: WeakSet<object>,
): string {
  if (value === null) {
    return "null";
  }
  if (typeof value === "string" || typeof value === "boolean") {
    return JSON.stringify(value);
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new TypeError("Cannot hash non-finite numbers.");
    }
    return JSON.stringify(value);
  }
  if (typeof value !== "object") {
    throw new TypeError(`Cannot hash value of type ${typeof value}.`);
  }
  if (stack.has(value)) {
    throw new TypeError("Cannot hash cyclic data.");
  }

  stack.add(value);
  let result: string;
  if (Array.isArray(value)) {
    result = `[${value
      .map((entry) => stableStringifyInternal(entry, stack))
      .join(",")}]`;
  } else {
    const record = value as Record<string, unknown>;
    result = `{${Object.keys(record)
      .sort()
      .map(
        (key) =>
          `${JSON.stringify(key)}:${stableStringifyInternal(record[key], stack)}`,
      )
      .join(",")}}`;
  }
  stack.delete(value);
  return result;
}

/** Canonical JSON serialization used by pack hashing and replay metadata. */
export function stableRulesStringify(value: unknown): string {
  return stableStringifyInternal(value, new WeakSet<object>());
}

/**
 * Deterministic 64-bit FNV-1a over UTF-16 code units. This is an identity hash,
 * not a security primitive.
 */
export function hashRulesValue(value: unknown): string {
  const serialized = stableRulesStringify(value);
  let hash = FNV1A_OFFSET_64;
  for (let index = 0; index < serialized.length; index += 1) {
    hash ^= BigInt(serialized.charCodeAt(index));
    hash = (hash * FNV1A_PRIME_64) & HASH_MASK_64;
  }
  return `fnv1a64-utf16:${hash.toString(16).padStart(16, "0")}`;
}

function deepFreeze<T>(value: T, seen = new WeakSet<object>()): T {
  if (typeof value !== "object" || value === null || seen.has(value)) {
    return value;
  }
  seen.add(value);
  for (const nested of Object.values(value as Record<string, unknown>)) {
    deepFreeze(nested, seen);
  }
  return Object.freeze(value);
}

function sortedRegistryForHash(registry: RegistrySets): RulesRuntimeRegistry {
  return {
    requirementPredicates: [...registry.requirementPredicates].sort(),
    targetSelectors: [...registry.targetSelectors].sort(),
    effectHandlers: [...registry.effectHandlers].sort(),
    eventTypes: [...registry.eventTypes].sort(),
    phaseIds: [...registry.phaseIds].sort(),
    rngStreams: [...registry.rngStreams].sort(),
  };
}

export function compileRulesPacks(
  packInputs: readonly unknown[],
  options: RulesCompileOptions,
): CompiledRuleset {
  const issues: RulesCompilationIssue[] = [];

  if (!Array.isArray(packInputs) || packInputs.length === 0) {
    throw new RulesCompilationError([
      {
        path: ["packs"],
        code: "missing_packs",
        message: "At least one rules pack is required.",
      },
    ]);
  }
  if (packInputs.length > MAX_PACKS_PER_COMPILATION) {
    throw new RulesCompilationError([
      {
        path: ["packs"],
        code: "too_many_packs",
        message: `A compilation cannot include more than ${MAX_PACKS_PER_COMPILATION} packs.`,
      },
    ]);
  }

  if (typeof options !== "object" || options === null) {
    throw new RulesCompilationError([
      {
        path: ["options"],
        code: "invalid_options",
        message: "Compiler options are required.",
      },
    ]);
  }
  if (!isRulesetId(options.ruleset)) {
    pushIssue(
      issues,
      ["options", "ruleset"],
      "unsupported_ruleset",
      `Unknown ruleset "${String(options.ruleset)}".`,
    );
  }
  const registry = normalizeRegistry(options.registry, issues);

  const packs: RulesPack[] = [];
  packInputs.forEach((input, index) => {
    const result = validateRulesPack(input);
    if (!result.ok) {
      result.issues.forEach((issue) =>
        pushIssue(
          issues,
          ["packs", index, ...issue.path],
          `pack_${issue.code}`,
          issue.message,
        ),
      );
      return;
    }
    packs.push(result.pack);
  });

  if (issues.length > 0 || !isRulesetId(options.ruleset)) {
    throw new RulesCompilationError(issues);
  }

  const inputIndexByPackId = new Map<string, number>();
  const packById = new Map<string, RulesPack>();
  packs.forEach((pack, index) => {
    if (packById.has(pack.id)) {
      pushIssue(
        issues,
        ["packs", index, "id"],
        "duplicate_pack_id",
        `Pack id "${pack.id}" is duplicated.`,
        { packId: pack.id },
      );
      return;
    }
    packById.set(pack.id, pack);
    inputIndexByPackId.set(pack.id, index);
  });

  if (!packs.some((pack) => pack.layer === "base")) {
    pushIssue(
      issues,
      ["packs"],
      "missing_base_pack",
      "A compiled ruleset must include at least one base-layer pack.",
    );
  }

  for (const pack of packs) {
    const packIndex = inputIndexByPackId.get(pack.id) ?? 0;
    if (!pack.supportedRulesets.includes(options.ruleset)) {
      pushIssue(
        issues,
        ["packs", packIndex, "supportedRulesets"],
        "incompatible_ruleset",
        `Pack "${pack.id}" does not support ${options.ruleset}.`,
        { packId: pack.id },
      );
    }

    pack.dependencies.forEach((dependency, dependencyIndex) => {
      const dependencyPack = packById.get(dependency.id);
      const dependencyPath: Path = [
        "packs",
        packIndex,
        "dependencies",
        dependencyIndex,
      ];
      if (dependencyPack === undefined) {
        pushIssue(
          issues,
          [...dependencyPath, "id"],
          "missing_dependency",
          `Pack dependency "${dependency.id}" is missing.`,
          { packId: pack.id },
        );
        return;
      }
      if (dependency.version !== dependencyPack.version) {
        pushIssue(
          issues,
          [...dependencyPath, "version"],
          "dependency_version_mismatch",
          `Pack "${pack.id}" requires ${dependency.id} v${dependency.version}, but v${dependencyPack.version} was supplied.`,
          { packId: pack.id },
        );
      }
      if (layerRank(dependencyPack) > layerRank(pack)) {
        pushIssue(
          issues,
          dependencyPath,
          "dependency_layer_inversion",
          `Pack "${pack.id}" cannot depend on later-layer pack "${dependency.id}".`,
          { packId: pack.id },
        );
      }
      if (
        dependencyPack.layer === pack.layer &&
        dependencyPack.priority > pack.priority
      ) {
        pushIssue(
          issues,
          dependencyPath,
          "dependency_priority_inversion",
          `Pack "${pack.id}" cannot depend on a higher-priority pack in the same layer.`,
          { packId: pack.id },
        );
      }
    });
  }

  if (issues.length > 0) {
    throw new RulesCompilationError(issues);
  }

  const orderedPacks = orderPacks(packs, packById);
  if (orderedPacks === undefined) {
    const cyclicPackIds = packs
      .filter((pack) => pack.dependencies.some((dependency) => packById.has(dependency.id)))
      .map((pack) => pack.id)
      .sort();
    throw new RulesCompilationError([
      {
        path: ["packs"],
        code: "dependency_cycle",
        message: `Pack dependencies contain a cycle involving: ${cyclicPackIds.join(", ")}.`,
      },
    ]);
  }

  const definitions = new Map<string, DefinitionEntry>();
  for (const pack of orderedPacks) {
    const packIndex = inputIndexByPackId.get(pack.id) ?? 0;
    pack.operations.forEach((operation, operationIndex) => {
      const operationPath: Path = ["packs", packIndex, "operations", operationIndex];
      if (operation.op === "define") {
        const existing = definitions.get(operation.definition.id);
        if (existing !== undefined) {
          pushIssue(
            issues,
            [...operationPath, "definition", "id"],
            "duplicate_definition",
            `Definition "${operation.definition.id}" already exists from pack "${existing.sourcePackId}".`,
            { packId: pack.id, definitionId: operation.definition.id },
          );
          return;
        }
        definitions.set(operation.definition.id, {
          definition: operation.definition,
          sourcePackId: pack.id,
        });
        return;
      }

      const existing = definitions.get(operation.id);
      if (existing === undefined) {
        pushIssue(
          issues,
          [...operationPath, "id"],
          operation.op === "replace"
            ? "unknown_replacement_target"
            : "unknown_removal_target",
          `${operation.op === "replace" ? "Replacement" : "Removal"} target "${operation.id}" does not exist.`,
          { packId: pack.id, definitionId: operation.id },
        );
        return;
      }

      if (operation.op === "replace") {
        definitions.set(operation.id, {
          definition: operation.definition,
          sourcePackId: pack.id,
        });
      } else {
        definitions.delete(operation.id);
      }
    });
  }

  if (issues.length > 0) {
    throw new RulesCompilationError(issues);
  }
  if (definitions.size === 0) {
    throw new RulesCompilationError([
      {
        path: ["definitions"],
        code: "empty_ruleset",
        message: "Pack composition produced no definitions.",
      },
    ]);
  }

  const sortedEntries = [...definitions.values()].sort((left, right) =>
    compareIdentifiers(left.definition.id, right.definition.id),
  );
  for (const entry of sortedEntries) {
    validateDefinitionSemantics(entry, definitions, registry, issues);
  }

  const prerequisiteCycle = findPrerequisiteCycle(definitions);
  if (prerequisiteCycle !== undefined) {
    const definitionId = prerequisiteCycle[0];
    const sourcePackId = definitions.get(definitionId)?.sourcePackId;
    pushIssue(
      issues,
      ["definitions", definitionId, "prerequisites"],
      "prerequisite_cycle",
      `Definition prerequisites contain a cycle: ${prerequisiteCycle.join(" -> ")}.`,
      { packId: sourcePackId, definitionId },
    );
  }

  if (issues.length > 0) {
    throw new RulesCompilationError(issues);
  }

  const compiledDefinitions = sortedEntries.map((entry) => entry.definition);
  const definitionsById: Record<string, RulesDefinition> = {};
  const sourcePackByDefinition: Record<string, string> = {};
  const definitionIdsByKind = Object.fromEntries(
    RULES_DEFINITION_KINDS.map((kind) => [kind, [] as string[]]),
  ) as Record<RulesDefinitionKind, string[]>;

  for (const entry of sortedEntries) {
    const id = entry.definition.id;
    definitionsById[id] = entry.definition;
    sourcePackByDefinition[id] = entry.sourcePackId;
    definitionIdsByKind[entry.definition.kind].push(id);
  }

  const packOrder = orderedPacks.map((pack) => pack.id);
  const packHash = hashRulesValue({
    format: COMPILED_RULESET_FORMAT,
    version: RULES_PACK_VERSION,
    ruleset: options.ruleset,
    packs: orderedPacks.map((pack) => ({
      id: pack.id,
      version: pack.version,
      layer: pack.layer,
      priority: pack.priority,
    })),
    registry: sortedRegistryForHash(registry),
    definitions: sortedEntries.map((entry) => ({
      sourcePackId: entry.sourcePackId,
      definition: entry.definition,
    })),
  });

  return deepFreeze({
    format: COMPILED_RULESET_FORMAT,
    version: RULES_PACK_VERSION,
    ruleset: options.ruleset,
    packOrder,
    packHash,
    definitions: compiledDefinitions,
    definitionsById,
    definitionIdsByKind,
    sourcePackByDefinition,
  });
}
