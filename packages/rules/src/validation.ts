import {
  RULESET_IDS,
  RULES_DEFINITION_KINDS,
  RULES_PACK_FORMAT,
  RULES_PACK_LAYERS,
  RULES_PACK_VERSION,
} from "./types";
import type {
  ContentReference,
  EffectExpression,
  FormulaExpression,
  JsonObject,
  JsonValue,
  NamedFormula,
  PhaseRule,
  RequirementExpression,
  RngUse,
  RulesDefinition,
  RulesDefinitionKind,
  RulesPack,
  RulesPackDependency,
  RulesPackOperation,
  RulesPackValidationIssue,
  RulesPackValidationResult,
  RulesetId,
  TargetExpression,
  TriggerRule,
} from "./types";

export const RULES_VALIDATION_LIMITS = Object.freeze({
  maxStringLength: 20_000,
  maxCollectionLength: 20_000,
  maxOperations: 20_000,
  maxJsonDepth: 64,
  maxDslDepth: 32,
  maxRngDraws: 1_024,
});

const PACK_ID_PATTERN = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/;
const DEFINITION_ID_PATTERN = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*$/;
const HANDLER_ID_PATTERN = DEFINITION_ID_PATTERN;
const TAG_ID_PATTERN = /^[A-Z0-9]+(?:[_:-][A-Z0-9]+)*$/;
const RELATION_PATTERN = /^[a-z][a-z0-9]*(?:[_.:-][a-z0-9]+)*$/;
const CONTEXT_PATH_PATTERN = /^[A-Za-z][A-Za-z0-9]*(?:\.[A-Za-z0-9_]+)*$/;

type Path = readonly (string | number)[];
type MutableIssues = RulesPackValidationIssue[];

export class RulesPackValidationError extends Error {
  readonly issues: readonly RulesPackValidationIssue[];

  constructor(issues: readonly RulesPackValidationIssue[]) {
    super(formatValidationIssues(issues));
    this.name = "RulesPackValidationError";
    this.issues = issues;
  }
}

function formatPath(path: Path): string {
  return path.length === 0 ? "<root>" : path.map(String).join(".");
}

function formatValidationIssues(
  issues: readonly RulesPackValidationIssue[],
): string {
  return issues
    .map((issue) => `${formatPath(issue.path)}: ${issue.message}`)
    .join("; ");
}

function pushIssue(
  issues: MutableIssues,
  path: Path,
  code: string,
  message: string,
): void {
  issues.push({ path, code, message });
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function validateJsonSafety(
  value: unknown,
  path: Path,
  issues: MutableIssues,
  stack: WeakSet<object>,
  depth: number,
): void {
  if (depth > RULES_VALIDATION_LIMITS.maxJsonDepth) {
    pushIssue(
      issues,
      path,
      "json_depth_exceeded",
      `JSON nesting cannot exceed ${RULES_VALIDATION_LIMITS.maxJsonDepth} levels.`,
    );
    return;
  }

  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    if (
      typeof value === "string" &&
      value.length > RULES_VALIDATION_LIMITS.maxStringLength
    ) {
      pushIssue(
        issues,
        path,
        "string_too_long",
        `Strings cannot exceed ${RULES_VALIDATION_LIMITS.maxStringLength} characters.`,
      );
    }
    return;
  }

  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      pushIssue(
        issues,
        path,
        "non_json_number",
        "JSON numbers must be finite.",
      );
    }
    return;
  }

  if (typeof value !== "object") {
    pushIssue(
      issues,
      path,
      "non_json_value",
      `Values of type ${typeof value} are not JSON-safe.`,
    );
    return;
  }

  if (!Array.isArray(value) && !isPlainObject(value)) {
    pushIssue(
      issues,
      path,
      "non_json_object",
      "Only plain objects and arrays are allowed in rules packs.",
    );
    return;
  }

  if (stack.has(value)) {
    pushIssue(
      issues,
      path,
      "cyclic_json",
      "Rules packs cannot contain cyclic object references.",
    );
    return;
  }

  stack.add(value);

  if (Array.isArray(value)) {
    if (Object.getOwnPropertySymbols(value).length > 0) {
      pushIssue(
        issues,
        path,
        "symbol_property",
        "Symbol properties are not JSON-safe.",
      );
    }
    if (value.length > RULES_VALIDATION_LIMITS.maxCollectionLength) {
      pushIssue(
        issues,
        path,
        "collection_too_large",
        `Arrays cannot contain more than ${RULES_VALIDATION_LIMITS.maxCollectionLength} entries.`,
      );
    }

    const descriptors = Object.getOwnPropertyDescriptors(value);
    for (const key of Object.getOwnPropertyNames(value)) {
      if (key !== "length" && !/^(0|[1-9][0-9]*)$/.test(key)) {
        pushIssue(
          issues,
          [...path, key],
          "array_property",
          "Arrays cannot contain custom named properties.",
        );
      }
    }

    for (let index = 0; index < value.length; index += 1) {
      const descriptor = descriptors[String(index)];
      if (descriptor === undefined) {
        pushIssue(
          issues,
          [...path, index],
          "sparse_array",
          "Sparse arrays are not valid rules-pack data.",
        );
        continue;
      }
      if (descriptor.get !== undefined || descriptor.set !== undefined) {
        pushIssue(
          issues,
          [...path, index],
          "accessor_property",
          "Accessor properties are not inert JSON data.",
        );
        continue;
      }
      if (!descriptor.enumerable) {
        pushIssue(
          issues,
          [...path, index],
          "non_enumerable_property",
          "Rules-pack values cannot contain non-enumerable properties.",
        );
      }
      validateJsonSafety(
        descriptor.value,
        [...path, index],
        issues,
        stack,
        depth + 1,
      );
    }
  } else {
    if (Object.getOwnPropertySymbols(value).length > 0) {
      pushIssue(
        issues,
        path,
        "symbol_property",
        "Symbol properties are not JSON-safe.",
      );
    }

    const enumerableKeys = Object.keys(value);
    const propertyNames = Object.getOwnPropertyNames(value);
    const descriptors = Object.getOwnPropertyDescriptors(value);
    if (enumerableKeys.length !== propertyNames.length) {
      pushIssue(
        issues,
        path,
        "non_enumerable_property",
        "Rules-pack objects cannot contain non-enumerable properties.",
      );
    }

    if (enumerableKeys.length > RULES_VALIDATION_LIMITS.maxCollectionLength) {
      pushIssue(
        issues,
        path,
        "collection_too_large",
        `Objects cannot contain more than ${RULES_VALIDATION_LIMITS.maxCollectionLength} properties.`,
      );
    }

    for (const key of enumerableKeys) {
      const descriptor = descriptors[key];
      if (descriptor?.get !== undefined || descriptor?.set !== undefined) {
        pushIssue(
          issues,
          [...path, key],
          "accessor_property",
          "Accessor properties are not inert JSON data.",
        );
        continue;
      }
      validateJsonSafety(
        descriptor?.value,
        [...path, key],
        issues,
        stack,
        depth + 1,
      );
    }
  }

  stack.delete(value);
}

function cloneJsonValue(value: unknown): JsonValue {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((entry) => cloneJsonValue(entry));
  }

  const result = Object.create(null) as Record<string, JsonValue>;
  for (const key of Object.keys(value as Record<string, unknown>)) {
    result[key] = cloneJsonValue((value as Record<string, unknown>)[key]);
  }
  return result;
}

function checkUnknownKeys(
  value: Record<string, unknown>,
  allowedKeys: readonly string[],
  path: Path,
  issues: MutableIssues,
): void {
  const allowed = new Set(allowedKeys);
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) {
      pushIssue(
        issues,
        [...path, key],
        "unknown_property",
        `Unknown property "${key}".`,
      );
    }
  }
}

function readString(
  value: unknown,
  path: Path,
  issues: MutableIssues,
  options: {
    readonly label: string;
    readonly required?: boolean;
    readonly pattern?: RegExp;
    readonly maxLength?: number;
  },
): string | undefined {
  if (value === undefined) {
    if (options.required) {
      pushIssue(
        issues,
        path,
        "required_property",
        `${options.label} is required.`,
      );
    }
    return undefined;
  }

  if (typeof value !== "string") {
    pushIssue(issues, path, "invalid_type", `${options.label} must be a string.`);
    return undefined;
  }

  const normalized = options.pattern ? value : value.trim();
  if (normalized.length === 0) {
    pushIssue(issues, path, "invalid_value", `${options.label} cannot be empty.`);
    return undefined;
  }

  if (normalized.length > (options.maxLength ?? 240)) {
    pushIssue(
      issues,
      path,
      "string_too_long",
      `${options.label} is too long.`,
    );
    return undefined;
  }

  if (options.pattern && !options.pattern.test(normalized)) {
    pushIssue(
      issues,
      path,
      "invalid_identifier",
      `${options.label} has an invalid identifier format.`,
    );
    return undefined;
  }

  return normalized;
}

function readFiniteNumber(
  value: unknown,
  path: Path,
  issues: MutableIssues,
  label: string,
  required = true,
): number | undefined {
  if (value === undefined) {
    if (required) {
      pushIssue(issues, path, "required_property", `${label} is required.`);
    }
    return undefined;
  }

  if (typeof value !== "number" || !Number.isFinite(value)) {
    pushIssue(issues, path, "invalid_type", `${label} must be a finite number.`);
    return undefined;
  }
  return value;
}

function readInteger(
  value: unknown,
  path: Path,
  issues: MutableIssues,
  label: string,
  options: {
    readonly required?: boolean;
    readonly defaultValue?: number;
    readonly min?: number;
    readonly max?: number;
  } = {},
): number | undefined {
  if (value === undefined && options.defaultValue !== undefined) {
    return options.defaultValue;
  }

  const parsed = readFiniteNumber(
    value,
    path,
    issues,
    label,
    options.required ?? false,
  );
  if (parsed === undefined) {
    return undefined;
  }

  if (!Number.isInteger(parsed)) {
    pushIssue(issues, path, "invalid_value", `${label} must be an integer.`);
    return undefined;
  }
  if (options.min !== undefined && parsed < options.min) {
    pushIssue(
      issues,
      path,
      "invalid_value",
      `${label} must be at least ${options.min}.`,
    );
    return undefined;
  }
  if (options.max !== undefined && parsed > options.max) {
    pushIssue(
      issues,
      path,
      "invalid_value",
      `${label} cannot exceed ${options.max}.`,
    );
    return undefined;
  }
  return parsed;
}

function readBoolean(
  value: unknown,
  path: Path,
  issues: MutableIssues,
  label: string,
): boolean | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "boolean") {
    pushIssue(issues, path, "invalid_type", `${label} must be a boolean.`);
    return undefined;
  }
  return value;
}

function readEnum<T extends string>(
  value: unknown,
  allowedValues: readonly T[],
  path: Path,
  issues: MutableIssues,
  label: string,
  required = true,
): T | undefined {
  const parsed = readString(value, path, issues, { label, required });
  if (parsed === undefined) {
    return undefined;
  }
  if (!allowedValues.includes(parsed as T)) {
    pushIssue(
      issues,
      path,
      "invalid_value",
      `${label} must be one of: ${allowedValues.join(", ")}.`,
    );
    return undefined;
  }
  return parsed as T;
}

function readArray(
  value: unknown,
  path: Path,
  issues: MutableIssues,
  label: string,
  options: { readonly required?: boolean; readonly minLength?: number } = {},
): readonly unknown[] | undefined {
  if (value === undefined) {
    if (options.required) {
      pushIssue(issues, path, "required_property", `${label} is required.`);
    }
    return undefined;
  }
  if (!Array.isArray(value)) {
    pushIssue(issues, path, "invalid_type", `${label} must be an array.`);
    return undefined;
  }
  if (options.minLength !== undefined && value.length < options.minLength) {
    pushIssue(
      issues,
      path,
      "invalid_value",
      `${label} must contain at least ${options.minLength} entry.`,
    );
  }
  return value;
}

function reportDuplicate(
  seen: Set<string>,
  value: string,
  path: Path,
  issues: MutableIssues,
  label: string,
): void {
  if (seen.has(value)) {
    pushIssue(
      issues,
      path,
      "duplicate_identifier",
      `${label} "${value}" is duplicated.`,
    );
  }
  seen.add(value);
}

function parseReference(
  value: unknown,
  path: Path,
  issues: MutableIssues,
): ContentReference | undefined {
  if (!isPlainObject(value)) {
    pushIssue(issues, path, "invalid_type", "Content references must be objects.");
    return undefined;
  }
  checkUnknownKeys(value, ["id", "kind", "relation"], path, issues);

  const id = readString(value.id, [...path, "id"], issues, {
    label: "Reference id",
    required: true,
    pattern: DEFINITION_ID_PATTERN,
  });
  const kind = readEnum(
    value.kind,
    RULES_DEFINITION_KINDS,
    [...path, "kind"],
    issues,
    "Reference kind",
    false,
  );
  const relation = readString(value.relation, [...path, "relation"], issues, {
    label: "Reference relation",
    pattern: RELATION_PATTERN,
  });

  if (id === undefined) {
    return undefined;
  }
  return {
    id,
    ...(kind === undefined ? {} : { kind }),
    ...(relation === undefined ? {} : { relation }),
  };
}

function parseReferenceArray(
  value: unknown,
  path: Path,
  issues: MutableIssues,
  options: { readonly required?: boolean } = {},
): readonly ContentReference[] | undefined {
  const entries = readArray(value, path, issues, "Content references", options);
  if (entries === undefined) {
    return undefined;
  }
  const references = entries
    .map((entry, index) => parseReference(entry, [...path, index], issues))
    .filter((entry): entry is ContentReference => entry !== undefined);
  return references;
}

function parseRequirement(
  value: unknown,
  path: Path,
  issues: MutableIssues,
  depth: number,
): RequirementExpression | undefined {
  if (depth > RULES_VALIDATION_LIMITS.maxDslDepth) {
    pushIssue(
      issues,
      path,
      "dsl_depth_exceeded",
      `Requirement nesting cannot exceed ${RULES_VALIDATION_LIMITS.maxDslDepth} levels.`,
    );
    return undefined;
  }
  if (!isPlainObject(value)) {
    pushIssue(issues, path, "invalid_type", "Requirements must be objects.");
    return undefined;
  }

  const op = readString(value.op, [...path, "op"], issues, {
    label: "Requirement operator",
    required: true,
  });
  if (op === undefined) {
    return undefined;
  }

  if (op === "all" || op === "any") {
    checkUnknownKeys(value, ["op", "requirements"], path, issues);
    const entries = readArray(
      value.requirements,
      [...path, "requirements"],
      issues,
      "Nested requirements",
      { required: true, minLength: 1 },
    );
    if (entries === undefined) {
      return undefined;
    }
    const requirements = entries
      .map((entry, index) =>
        parseRequirement(
          entry,
          [...path, "requirements", index],
          issues,
          depth + 1,
        ),
      )
      .filter((entry): entry is RequirementExpression => entry !== undefined);
    return { op, requirements };
  }

  if (op === "not") {
    checkUnknownKeys(value, ["op", "requirement"], path, issues);
    const requirement = parseRequirement(
      value.requirement,
      [...path, "requirement"],
      issues,
      depth + 1,
    );
    return requirement === undefined ? undefined : { op, requirement };
  }

  if (op === "predicate") {
    checkUnknownKeys(
      value,
      ["op", "predicate", "args", "references"],
      path,
      issues,
    );
    const predicate = readString(
      value.predicate,
      [...path, "predicate"],
      issues,
      {
        label: "Requirement predicate",
        required: true,
        pattern: HANDLER_ID_PATTERN,
      },
    );
    const args = parseJsonObject(value.args, [...path, "args"], issues);
    const references = parseReferenceArray(
      value.references,
      [...path, "references"],
      issues,
    );
    if (predicate === undefined) {
      return undefined;
    }
    return {
      op,
      predicate,
      ...(args === undefined ? {} : { args }),
      ...(references === undefined ? {} : { references }),
    };
  }

  pushIssue(
    issues,
    [...path, "op"],
    "unknown_requirement_operator",
    `Unknown requirement operator "${op}".`,
  );
  return undefined;
}

function parseFormula(
  value: unknown,
  path: Path,
  issues: MutableIssues,
  depth: number,
): FormulaExpression | undefined {
  if (depth > RULES_VALIDATION_LIMITS.maxDslDepth) {
    pushIssue(
      issues,
      path,
      "dsl_depth_exceeded",
      `Formula nesting cannot exceed ${RULES_VALIDATION_LIMITS.maxDslDepth} levels.`,
    );
    return undefined;
  }
  if (!isPlainObject(value)) {
    pushIssue(issues, path, "invalid_type", "Formula expressions must be objects.");
    return undefined;
  }

  const op = readString(value.op, [...path, "op"], issues, {
    label: "Formula operator",
    required: true,
  });
  if (op === undefined) {
    return undefined;
  }

  if (op === "literal") {
    checkUnknownKeys(value, ["op", "value"], path, issues);
    const number = readFiniteNumber(
      value.value,
      [...path, "value"],
      issues,
      "Literal value",
    );
    return number === undefined ? undefined : { op, value: number };
  }

  if (op === "context") {
    checkUnknownKeys(value, ["op", "path"], path, issues);
    const contextPath = readString(value.path, [...path, "path"], issues, {
      label: "Context path",
      required: true,
      pattern: CONTEXT_PATH_PATTERN,
    });
    return contextPath === undefined ? undefined : { op, path: contextPath };
  }

  if (op === "add" || op === "multiply" || op === "min" || op === "max") {
    checkUnknownKeys(value, ["op", "values"], path, issues);
    const entries = readArray(
      value.values,
      [...path, "values"],
      issues,
      "Formula values",
      { required: true, minLength: 1 },
    );
    if (entries === undefined) {
      return undefined;
    }
    const values = entries
      .map((entry, index) =>
        parseFormula(entry, [...path, "values", index], issues, depth + 1),
      )
      .filter((entry): entry is FormulaExpression => entry !== undefined);
    return { op, values };
  }

  if (op === "subtract" || op === "divide") {
    checkUnknownKeys(value, ["op", "left", "right"], path, issues);
    const left = parseFormula(value.left, [...path, "left"], issues, depth + 1);
    const right = parseFormula(value.right, [...path, "right"], issues, depth + 1);
    return left === undefined || right === undefined
      ? undefined
      : { op, left, right };
  }

  if (op === "clamp") {
    checkUnknownKeys(value, ["op", "value", "min", "max"], path, issues);
    const expression = parseFormula(
      value.value,
      [...path, "value"],
      issues,
      depth + 1,
    );
    const min = parseFormula(value.min, [...path, "min"], issues, depth + 1);
    const max = parseFormula(value.max, [...path, "max"], issues, depth + 1);
    return expression === undefined || min === undefined || max === undefined
      ? undefined
      : { op, value: expression, min, max };
  }

  if (op === "floor" || op === "ceil" || op === "round") {
    checkUnknownKeys(value, ["op", "value"], path, issues);
    const expression = parseFormula(
      value.value,
      [...path, "value"],
      issues,
      depth + 1,
    );
    return expression === undefined ? undefined : { op, value: expression };
  }

  if (op === "conditional") {
    checkUnknownKeys(
      value,
      ["op", "condition", "whenTrue", "whenFalse"],
      path,
      issues,
    );
    const condition = parseRequirement(
      value.condition,
      [...path, "condition"],
      issues,
      depth + 1,
    );
    const whenTrue = parseFormula(
      value.whenTrue,
      [...path, "whenTrue"],
      issues,
      depth + 1,
    );
    const whenFalse = parseFormula(
      value.whenFalse,
      [...path, "whenFalse"],
      issues,
      depth + 1,
    );
    return condition === undefined ||
      whenTrue === undefined ||
      whenFalse === undefined
      ? undefined
      : { op, condition, whenTrue, whenFalse };
  }

  if (op === "lookup") {
    checkUnknownKeys(value, ["op", "table", "key", "fallback"], path, issues);
    const table = parseReference(value.table, [...path, "table"], issues);
    const key = parseFormula(value.key, [...path, "key"], issues, depth + 1);
    const fallback =
      value.fallback === undefined
        ? undefined
        : parseFormula(
            value.fallback,
            [...path, "fallback"],
            issues,
            depth + 1,
          );
    return table === undefined || key === undefined
      ? undefined
      : {
          op,
          table,
          key,
          ...(fallback === undefined ? {} : { fallback }),
        };
  }

  if (op === "random") {
    checkUnknownKeys(
      value,
      ["op", "stream", "min", "max", "integer"],
      path,
      issues,
    );
    const stream = readString(value.stream, [...path, "stream"], issues, {
      label: "RNG stream",
      required: true,
      pattern: HANDLER_ID_PATTERN,
    });
    const min = readFiniteNumber(value.min, [...path, "min"], issues, "RNG minimum");
    const max = readFiniteNumber(value.max, [...path, "max"], issues, "RNG maximum");
    const integer = readBoolean(
      value.integer,
      [...path, "integer"],
      issues,
      "RNG integer flag",
    );
    if (min !== undefined && max !== undefined && max < min) {
      pushIssue(
        issues,
        [...path, "max"],
        "invalid_range",
        "RNG maximum cannot be less than its minimum.",
      );
    }
    return stream === undefined || min === undefined || max === undefined
      ? undefined
      : { op, stream, min, max, ...(integer === undefined ? {} : { integer }) };
  }

  pushIssue(
    issues,
    [...path, "op"],
    "unknown_formula_operator",
    `Unknown formula operator "${op}".`,
  );
  return undefined;
}

function parseTarget(
  value: unknown,
  path: Path,
  issues: MutableIssues,
  depth: number,
): TargetExpression | undefined {
  if (!isPlainObject(value)) {
    pushIssue(issues, path, "invalid_type", "Target expressions must be objects.");
    return undefined;
  }
  checkUnknownKeys(value, ["selector", "args", "references", "where"], path, issues);
  const selector = readString(value.selector, [...path, "selector"], issues, {
    label: "Target selector",
    required: true,
    pattern: HANDLER_ID_PATTERN,
  });
  const args = parseJsonObject(value.args, [...path, "args"], issues);
  const references = parseReferenceArray(
    value.references,
    [...path, "references"],
    issues,
  );
  const where =
    value.where === undefined
      ? undefined
      : parseRequirement(value.where, [...path, "where"], issues, depth + 1);
  return selector === undefined
    ? undefined
    : {
        selector,
        ...(args === undefined ? {} : { args }),
        ...(references === undefined ? {} : { references }),
        ...(where === undefined ? {} : { where }),
      };
}

function parseRngUse(
  value: unknown,
  path: Path,
  issues: MutableIssues,
): RngUse | undefined {
  if (!isPlainObject(value)) {
    pushIssue(issues, path, "invalid_type", "RNG declarations must be objects.");
    return undefined;
  }
  checkUnknownKeys(value, ["stream", "draws"], path, issues);
  const stream = readString(value.stream, [...path, "stream"], issues, {
    label: "RNG stream",
    required: true,
    pattern: HANDLER_ID_PATTERN,
  });
  const draws = readInteger(value.draws, [...path, "draws"], issues, "RNG draws", {
    defaultValue: 1,
    min: 1,
    max: RULES_VALIDATION_LIMITS.maxRngDraws,
  });
  return stream === undefined || draws === undefined ? undefined : { stream, draws };
}

function parseEffect(
  value: unknown,
  path: Path,
  issues: MutableIssues,
  depth: number,
): EffectExpression | undefined {
  if (depth > RULES_VALIDATION_LIMITS.maxDslDepth) {
    pushIssue(
      issues,
      path,
      "dsl_depth_exceeded",
      `Effect nesting cannot exceed ${RULES_VALIDATION_LIMITS.maxDslDepth} levels.`,
    );
    return undefined;
  }
  if (!isPlainObject(value)) {
    pushIssue(issues, path, "invalid_type", "Effects must be objects.");
    return undefined;
  }
  checkUnknownKeys(
    value,
    ["handler", "target", "value", "args", "references", "rng"],
    path,
    issues,
  );
  const handler = readString(value.handler, [...path, "handler"], issues, {
    label: "Effect handler",
    required: true,
    pattern: HANDLER_ID_PATTERN,
  });
  const target =
    value.target === undefined
      ? undefined
      : parseTarget(value.target, [...path, "target"], issues, depth + 1);
  const formula =
    value.value === undefined
      ? undefined
      : parseFormula(value.value, [...path, "value"], issues, depth + 1);
  const args = parseJsonObject(value.args, [...path, "args"], issues);
  const references = parseReferenceArray(
    value.references,
    [...path, "references"],
    issues,
  );
  const rng =
    value.rng === undefined
      ? undefined
      : parseRngUse(value.rng, [...path, "rng"], issues);
  return handler === undefined
    ? undefined
    : {
        handler,
        ...(target === undefined ? {} : { target }),
        ...(formula === undefined ? {} : { value: formula }),
        ...(args === undefined ? {} : { args }),
        ...(references === undefined ? {} : { references }),
        ...(rng === undefined ? {} : { rng }),
      };
}

function parseEffects(
  value: unknown,
  path: Path,
  issues: MutableIssues,
  options: { readonly required?: boolean; readonly minLength?: number } = {},
): readonly EffectExpression[] | undefined {
  const entries = readArray(value, path, issues, "Effects", options);
  if (entries === undefined) {
    return undefined;
  }
  return entries
    .map((entry, index) => parseEffect(entry, [...path, index], issues, 0))
    .filter((entry): entry is EffectExpression => entry !== undefined);
}

function parseNamedFormulas(
  value: unknown,
  path: Path,
  issues: MutableIssues,
): readonly NamedFormula[] | undefined {
  const entries = readArray(value, path, issues, "Named formulas");
  if (entries === undefined) {
    return undefined;
  }
  const seen = new Set<string>();
  return entries
    .map((entry, index): NamedFormula | undefined => {
      const entryPath = [...path, index];
      if (!isPlainObject(entry)) {
        pushIssue(issues, entryPath, "invalid_type", "Named formulas must be objects.");
        return undefined;
      }
      checkUnknownKeys(entry, ["id", "expression"], entryPath, issues);
      const id = readString(entry.id, [...entryPath, "id"], issues, {
        label: "Formula id",
        required: true,
        pattern: DEFINITION_ID_PATTERN,
      });
      const expression = parseFormula(
        entry.expression,
        [...entryPath, "expression"],
        issues,
        0,
      );
      if (id === undefined || expression === undefined) {
        return undefined;
      }
      reportDuplicate(seen, id, [...entryPath, "id"], issues, "Formula id");
      return { id, expression };
    })
    .filter((entry): entry is NamedFormula => entry !== undefined);
}

function parseTriggers(
  value: unknown,
  path: Path,
  issues: MutableIssues,
): readonly TriggerRule[] | undefined {
  const entries = readArray(value, path, issues, "Triggers");
  if (entries === undefined) {
    return undefined;
  }
  const seen = new Set<string>();
  return entries
    .map((entry, index): TriggerRule | undefined => {
      const entryPath = [...path, index];
      if (!isPlainObject(entry)) {
        pushIssue(issues, entryPath, "invalid_type", "Triggers must be objects.");
        return undefined;
      }
      checkUnknownKeys(
        entry,
        ["id", "event", "priority", "requirements", "effects"],
        entryPath,
        issues,
      );
      const id = readString(entry.id, [...entryPath, "id"], issues, {
        label: "Trigger id",
        required: true,
        pattern: DEFINITION_ID_PATTERN,
      });
      const event = readString(entry.event, [...entryPath, "event"], issues, {
        label: "Trigger event",
        required: true,
        pattern: HANDLER_ID_PATTERN,
      });
      const priority = readInteger(
        entry.priority,
        [...entryPath, "priority"],
        issues,
        "Trigger priority",
        { defaultValue: 0, min: -10_000, max: 10_000 },
      );
      const requirements =
        entry.requirements === undefined
          ? undefined
          : parseRequirement(
              entry.requirements,
              [...entryPath, "requirements"],
              issues,
              0,
            );
      const effects = parseEffects(
        entry.effects,
        [...entryPath, "effects"],
        issues,
        { required: true, minLength: 1 },
      );
      if (
        id === undefined ||
        event === undefined ||
        priority === undefined ||
        effects === undefined
      ) {
        return undefined;
      }
      reportDuplicate(seen, id, [...entryPath, "id"], issues, "Trigger id");
      return {
        id,
        event,
        priority,
        ...(requirements === undefined ? {} : { requirements }),
        effects,
      };
    })
    .filter((entry): entry is TriggerRule => entry !== undefined);
}

function parsePhases(
  value: unknown,
  path: Path,
  issues: MutableIssues,
): readonly PhaseRule[] | undefined {
  const entries = readArray(value, path, issues, "Phase rules");
  if (entries === undefined) {
    return undefined;
  }
  const seen = new Set<string>();
  return entries
    .map((entry, index): PhaseRule | undefined => {
      const entryPath = [...path, index];
      if (!isPlainObject(entry)) {
        pushIssue(issues, entryPath, "invalid_type", "Phase rules must be objects.");
        return undefined;
      }
      checkUnknownKeys(
        entry,
        ["id", "phase", "order", "requirements", "effects"],
        entryPath,
        issues,
      );
      const id = readString(entry.id, [...entryPath, "id"], issues, {
        label: "Phase rule id",
        required: true,
        pattern: DEFINITION_ID_PATTERN,
      });
      const phase = readString(entry.phase, [...entryPath, "phase"], issues, {
        label: "Phase id",
        required: true,
        pattern: HANDLER_ID_PATTERN,
      });
      const order = readInteger(
        entry.order,
        [...entryPath, "order"],
        issues,
        "Phase order",
        { required: true, min: -100_000, max: 100_000 },
      );
      const requirements =
        entry.requirements === undefined
          ? undefined
          : parseRequirement(
              entry.requirements,
              [...entryPath, "requirements"],
              issues,
              0,
            );
      const effects = parseEffects(
        entry.effects,
        [...entryPath, "effects"],
        issues,
        { required: true, minLength: 1 },
      );
      if (
        id === undefined ||
        phase === undefined ||
        order === undefined ||
        effects === undefined
      ) {
        return undefined;
      }
      reportDuplicate(seen, id, [...entryPath, "id"], issues, "Phase rule id");
      return {
        id,
        phase,
        order,
        ...(requirements === undefined ? {} : { requirements }),
        effects,
      };
    })
    .filter((entry): entry is PhaseRule => entry !== undefined);
}

function parseJsonObject(
  value: unknown,
  path: Path,
  issues: MutableIssues,
): JsonObject | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (!isPlainObject(value)) {
    pushIssue(issues, path, "invalid_type", "This value must be a JSON object.");
    return undefined;
  }
  return cloneJsonValue(value) as JsonObject;
}

function parseDefinition(
  value: unknown,
  path: Path,
  issues: MutableIssues,
): RulesDefinition | undefined {
  if (!isPlainObject(value)) {
    pushIssue(issues, path, "invalid_type", "Definitions must be objects.");
    return undefined;
  }
  checkUnknownKeys(
    value,
    [
      "id",
      "kind",
      "name",
      "description",
      "tags",
      "prerequisites",
      "references",
      "requirements",
      "target",
      "formulas",
      "effects",
      "triggers",
      "phases",
      "data",
    ],
    path,
    issues,
  );
  const id = readString(value.id, [...path, "id"], issues, {
    label: "Definition id",
    required: true,
    pattern: DEFINITION_ID_PATTERN,
  });
  const kind = readEnum(
    value.kind,
    RULES_DEFINITION_KINDS,
    [...path, "kind"],
    issues,
    "Definition kind",
  );
  const name = readString(value.name, [...path, "name"], issues, {
    label: "Definition name",
    required: true,
  });
  const description = readString(
    value.description,
    [...path, "description"],
    issues,
    { label: "Definition description", maxLength: 10_000 },
  );
  const tags = parseIdentifierArray(
    value.tags,
    [...path, "tags"],
    issues,
    "Definition tags",
    TAG_ID_PATTERN,
  );
  const prerequisites = parseReferenceArray(
    value.prerequisites,
    [...path, "prerequisites"],
    issues,
  );
  const references = parseReferenceArray(
    value.references,
    [...path, "references"],
    issues,
  );
  const requirements =
    value.requirements === undefined
      ? undefined
      : parseRequirement(value.requirements, [...path, "requirements"], issues, 0);
  const target =
    value.target === undefined
      ? undefined
      : parseTarget(value.target, [...path, "target"], issues, 0);
  const formulas = parseNamedFormulas(value.formulas, [...path, "formulas"], issues);
  const effects = parseEffects(value.effects, [...path, "effects"], issues);
  const triggers = parseTriggers(value.triggers, [...path, "triggers"], issues);
  const phases = parsePhases(value.phases, [...path, "phases"], issues);
  const data = parseJsonObject(value.data, [...path, "data"], issues);

  if (id === undefined || kind === undefined || name === undefined) {
    return undefined;
  }
  return {
    id,
    kind,
    name,
    ...(description === undefined ? {} : { description }),
    ...(tags === undefined ? {} : { tags }),
    ...(prerequisites === undefined ? {} : { prerequisites }),
    ...(references === undefined ? {} : { references }),
    ...(requirements === undefined ? {} : { requirements }),
    ...(target === undefined ? {} : { target }),
    ...(formulas === undefined ? {} : { formulas }),
    ...(effects === undefined ? {} : { effects }),
    ...(triggers === undefined ? {} : { triggers }),
    ...(phases === undefined ? {} : { phases }),
    ...(data === undefined ? {} : { data }),
  };
}

function parseIdentifierArray(
  value: unknown,
  path: Path,
  issues: MutableIssues,
  label: string,
  pattern: RegExp,
  options: { readonly required?: boolean; readonly minLength?: number } = {},
): readonly string[] | undefined {
  const entries = readArray(value, path, issues, label, options);
  if (entries === undefined) {
    return undefined;
  }
  const seen = new Set<string>();
  return entries
    .map((entry, index) => {
      const id = readString(entry, [...path, index], issues, {
        label: `${label} entry`,
        required: true,
        pattern,
      });
      if (id !== undefined) {
        reportDuplicate(seen, id, [...path, index], issues, `${label} entry`);
      }
      return id;
    })
    .filter((entry): entry is string => entry !== undefined);
}

function parseRulesets(
  value: unknown,
  path: Path,
  issues: MutableIssues,
): readonly RulesetId[] | undefined {
  const entries = readArray(value, path, issues, "Supported rulesets", {
    required: true,
    minLength: 1,
  });
  if (entries === undefined) {
    return undefined;
  }
  const seen = new Set<string>();
  return entries
    .map((entry, index) => {
      const ruleset = readEnum(
        entry,
        RULESET_IDS,
        [...path, index],
        issues,
        "Ruleset id",
      );
      if (ruleset !== undefined) {
        reportDuplicate(seen, ruleset, [...path, index], issues, "Ruleset id");
      }
      return ruleset;
    })
    .filter((entry): entry is RulesetId => entry !== undefined);
}

function parseDependencies(
  value: unknown,
  path: Path,
  issues: MutableIssues,
): readonly RulesPackDependency[] {
  if (value === undefined) {
    return [];
  }
  const entries = readArray(value, path, issues, "Pack dependencies");
  if (entries === undefined) {
    return [];
  }
  const seen = new Set<string>();
  return entries
    .map((entry, index): RulesPackDependency | undefined => {
      const entryPath = [...path, index];
      if (!isPlainObject(entry)) {
        pushIssue(issues, entryPath, "invalid_type", "Dependencies must be objects.");
        return undefined;
      }
      checkUnknownKeys(entry, ["id", "version"], entryPath, issues);
      const id = readString(entry.id, [...entryPath, "id"], issues, {
        label: "Dependency id",
        required: true,
        pattern: PACK_ID_PATTERN,
      });
      const version = readInteger(
        entry.version,
        [...entryPath, "version"],
        issues,
        "Dependency version",
        { required: true, min: RULES_PACK_VERSION, max: RULES_PACK_VERSION },
      );
      if (id === undefined || version !== RULES_PACK_VERSION) {
        return undefined;
      }
      reportDuplicate(seen, id, [...entryPath, "id"], issues, "Dependency id");
      return { id, version };
    })
    .filter((entry): entry is RulesPackDependency => entry !== undefined);
}

function parseOperations(
  value: unknown,
  path: Path,
  issues: MutableIssues,
): readonly RulesPackOperation[] | undefined {
  const entries = readArray(value, path, issues, "Pack operations", {
    required: true,
    minLength: 1,
  });
  if (entries === undefined) {
    return undefined;
  }
  if (entries.length > RULES_VALIDATION_LIMITS.maxOperations) {
    pushIssue(
      issues,
      path,
      "too_many_operations",
      `A pack cannot contain more than ${RULES_VALIDATION_LIMITS.maxOperations} operations.`,
    );
  }

  return entries
    .map((entry, index): RulesPackOperation | undefined => {
      const entryPath = [...path, index];
      if (!isPlainObject(entry)) {
        pushIssue(issues, entryPath, "invalid_type", "Pack operations must be objects.");
        return undefined;
      }
      const op = readString(entry.op, [...entryPath, "op"], issues, {
        label: "Pack operation",
        required: true,
      });
      if (op === "define") {
        checkUnknownKeys(entry, ["op", "definition"], entryPath, issues);
        const definition = parseDefinition(
          entry.definition,
          [...entryPath, "definition"],
          issues,
        );
        return definition === undefined ? undefined : { op, definition };
      }
      if (op === "replace") {
        checkUnknownKeys(entry, ["op", "id", "definition"], entryPath, issues);
        const id = readString(entry.id, [...entryPath, "id"], issues, {
          label: "Replacement target id",
          required: true,
          pattern: DEFINITION_ID_PATTERN,
        });
        const definition = parseDefinition(
          entry.definition,
          [...entryPath, "definition"],
          issues,
        );
        if (id !== undefined && definition !== undefined && id !== definition.id) {
          pushIssue(
            issues,
            [...entryPath, "definition", "id"],
            "replacement_id_mismatch",
            `Replacement definition id "${definition.id}" must match target "${id}".`,
          );
        }
        return id === undefined || definition === undefined
          ? undefined
          : { op, id, definition };
      }
      if (op === "remove") {
        checkUnknownKeys(entry, ["op", "id"], entryPath, issues);
        const id = readString(entry.id, [...entryPath, "id"], issues, {
          label: "Removal target id",
          required: true,
          pattern: DEFINITION_ID_PATTERN,
        });
        return id === undefined ? undefined : { op, id };
      }
      if (op !== undefined) {
        pushIssue(
          issues,
          [...entryPath, "op"],
          "unknown_operation",
          `Unknown pack operation "${op}".`,
        );
      }
      return undefined;
    })
    .filter((entry): entry is RulesPackOperation => entry !== undefined);
}

export function validateRulesPack(input: unknown): RulesPackValidationResult {
  const issues: MutableIssues = [];
  validateJsonSafety(input, [], issues, new WeakSet<object>(), 0);
  if (issues.length > 0) {
    return { ok: false, issues };
  }
  if (!isPlainObject(input)) {
    pushIssue(issues, [], "invalid_type", "A rules pack must be a JSON object.");
    return { ok: false, issues };
  }

  checkUnknownKeys(
    input,
    [
      "format",
      "version",
      "id",
      "name",
      "description",
      "layer",
      "priority",
      "supportedRulesets",
      "dependencies",
      "operations",
    ],
    [],
    issues,
  );

  const format = readString(input.format, ["format"], issues, {
    label: "Pack format",
    required: true,
  });
  if (format !== undefined && format !== RULES_PACK_FORMAT) {
    pushIssue(
      issues,
      ["format"],
      "unsupported_format",
      `Pack format must be "${RULES_PACK_FORMAT}".`,
    );
  }
  const version = readInteger(input.version, ["version"], issues, "Pack version", {
    required: true,
    min: RULES_PACK_VERSION,
    max: RULES_PACK_VERSION,
  });
  const id = readString(input.id, ["id"], issues, {
    label: "Pack id",
    required: true,
    pattern: PACK_ID_PATTERN,
  });
  const name = readString(input.name, ["name"], issues, {
    label: "Pack name",
    required: true,
  });
  const description = readString(input.description, ["description"], issues, {
    label: "Pack description",
    maxLength: 10_000,
  });
  const layer = readEnum(
    input.layer,
    RULES_PACK_LAYERS,
    ["layer"],
    issues,
    "Pack layer",
  );
  const priority = readInteger(
    input.priority,
    ["priority"],
    issues,
    "Pack priority",
    { defaultValue: 0, min: -10_000, max: 10_000 },
  );
  const supportedRulesets = parseRulesets(
    input.supportedRulesets,
    ["supportedRulesets"],
    issues,
  );
  const dependencies = parseDependencies(
    input.dependencies,
    ["dependencies"],
    issues,
  );
  const operations = parseOperations(input.operations, ["operations"], issues);

  if (
    issues.length > 0 ||
    format !== RULES_PACK_FORMAT ||
    version !== RULES_PACK_VERSION ||
    id === undefined ||
    name === undefined ||
    layer === undefined ||
    priority === undefined ||
    supportedRulesets === undefined ||
    operations === undefined
  ) {
    return { ok: false, issues };
  }

  const pack: RulesPack = {
    format,
    version,
    id,
    name,
    ...(description === undefined ? {} : { description }),
    layer,
    priority,
    supportedRulesets,
    dependencies,
    operations,
  };
  return { ok: true, pack, issues: [] };
}

export function parseRulesPack(input: unknown): RulesPack {
  const result = validateRulesPack(input);
  if (!result.ok) {
    throw new RulesPackValidationError(result.issues);
  }
  return result.pack;
}

export function isRulesetId(value: unknown): value is RulesetId {
  return (
    typeof value === "string" &&
    RULESET_IDS.includes(value as RulesetId)
  );
}

export function isRulesDefinitionKind(
  value: unknown,
): value is RulesDefinitionKind {
  return (
    typeof value === "string" &&
    RULES_DEFINITION_KINDS.includes(value as RulesDefinitionKind)
  );
}

export function isRulesHandlerId(value: unknown): value is string {
  return typeof value === "string" && HANDLER_ID_PATTERN.test(value);
}
