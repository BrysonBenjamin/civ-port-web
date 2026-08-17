import {
  COMPILED_RULESET_FORMAT,
  RULES_PACK_VERSION,
} from "@civ/rules/types";
import type { CompiledRuleset, RulesDefinition } from "@civ/rules/types";
import {
  GAME_RULES_BINDING_FORMAT,
  GAME_RULES_BINDING_VERSION,
} from "../types";
import type {
  GameRulesMetadata,
  UnitLayer,
  UnitTemplate,
} from "../types";
import {
  CANONICAL_YIELD_IDS,
  CANONICAL_YIELD_KEYS,
} from "./runtimeContent";
import type {
  CanonicalYieldId,
  PackBuildingDefinition,
  PackCanonicalYield,
  PackImprovementDefinition,
  PackRuntimeContent,
  PackYieldChanges,
} from "./runtimeContent";

export const STANDARD_START_PROFILE_ID = "SCENARIO_STANDARD_START" as const;

const UNIT_LAYERS: readonly UnitLayer[] = [
  "MILITARY",
  "CIVILIAN",
  "SUPPORT",
  "TRADE",
];

export type StandardStartSpawnRole = "PRIMARY" | "ESCORT";

export interface RulesRuntimeBindingIssue {
  readonly path: readonly (string | number)[];
  readonly code: string;
  readonly message: string;
}

export interface StandardStartingUnit {
  readonly definitionId: string;
  readonly spawnRole: StandardStartSpawnRole;
  readonly template: UnitTemplate;
}

export interface PackBootstrapBinding {
  readonly metadata: GameRulesMetadata;
  readonly runtimeContent: PackRuntimeContent;
  readonly startingUnits: readonly StandardStartingUnit[];
}

export class RulesRuntimeBindingError extends Error {
  readonly issues: readonly RulesRuntimeBindingIssue[];

  constructor(issues: readonly RulesRuntimeBindingIssue[]) {
    super(
      issues
        .map((issue) => `${issue.path.map(String).join(".")}: ${issue.message}`)
        .join("; "),
    );
    this.name = "RulesRuntimeBindingError";
    this.issues = issues;
  }
}

function pushIssue(
  issues: RulesRuntimeBindingIssue[],
  path: readonly (string | number)[],
  code: string,
  message: string,
): void {
  issues.push({ path, code, message });
}

function checkRuntimeKeys(
  value: Record<string, unknown>,
  allowedKeys: readonly string[],
  path: readonly (string | number)[],
  issues: RulesRuntimeBindingIssue[],
): void {
  const allowed = new Set(allowedKeys);
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) {
      pushIssue(
        issues,
        [...path, key],
        "unknown_runtime_field",
        `Unknown runtime binding field "${key}".`,
      );
    }
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function readString(
  value: unknown,
  path: readonly (string | number)[],
  issues: RulesRuntimeBindingIssue[],
  label: string,
): string | undefined {
  if (typeof value !== "string" || value.length === 0) {
    pushIssue(issues, path, "invalid_runtime_field", `${label} must be a non-empty string.`);
    return undefined;
  }
  return value;
}

function readNumber(
  value: unknown,
  path: readonly (string | number)[],
  issues: RulesRuntimeBindingIssue[],
  label: string,
  minimum: number,
  exclusiveMinimum = false,
): number | undefined {
  const belowMinimum =
    typeof value === "number" &&
    (exclusiveMinimum ? value <= minimum : value < minimum);
  if (typeof value !== "number" || !Number.isFinite(value) || belowMinimum) {
    pushIssue(
      issues,
      path,
      "invalid_runtime_field",
      `${label} must be a finite number ${exclusiveMinimum ? "greater than" : "at least"} ${minimum}.`,
    );
    return undefined;
  }
  return value;
}

function requireDefinition(
  compiled: CompiledRuleset,
  id: string,
  expectedKind: RulesDefinition["kind"],
  issues: RulesRuntimeBindingIssue[],
): RulesDefinition | undefined {
  const definition = compiled.definitionsById[id];
  if (definition === undefined) {
    pushIssue(
      issues,
      ["definitions", id],
      "missing_runtime_definition",
      `Required ${expectedKind} definition "${id}" is missing.`,
    );
    return undefined;
  }
  if (definition.kind !== expectedKind) {
    pushIssue(
      issues,
      ["definitions", id, "kind"],
      "runtime_definition_kind_mismatch",
      `Definition "${id}" must be ${expectedKind}, not ${definition.kind}.`,
    );
    return undefined;
  }
  return definition;
}

function requireReference(
  definition: RulesDefinition,
  id: string,
  kind: RulesDefinition["kind"],
  relation: string,
  issues: RulesRuntimeBindingIssue[],
): void {
  const matches = definition.references?.filter(
    (reference) =>
      reference.id === id &&
      reference.kind === kind &&
      reference.relation === relation,
  ) ?? [];
  if (matches.length !== 1) {
    pushIssue(
      issues,
      ["definitions", definition.id, "references"],
      matches.length === 0
        ? "missing_runtime_reference"
        : "duplicate_runtime_reference",
      `Definition "${definition.id}" must reference ${kind} "${id}" exactly once with relation "${relation}".`,
    );
  }
}

function resolveYieldChanges(
  value: unknown,
  path: readonly (string | number)[],
  issues: RulesRuntimeBindingIssue[],
): PackYieldChanges | undefined {
  if (!isPlainObject(value)) {
    pushIssue(
      issues,
      path,
      "invalid_runtime_field",
      "yieldChanges must be an object keyed by canonical yield id.",
    );
    return undefined;
  }
  checkRuntimeKeys(value, CANONICAL_YIELD_IDS, path, issues);

  const changes: Record<(typeof CANONICAL_YIELD_KEYS)[number], number> = {
    food: 0,
    production: 0,
    gold: 0,
    science: 0,
    culture: 0,
    faith: 0,
  };
  let valid = true;
  CANONICAL_YIELD_IDS.forEach((yieldId, index) => {
    const raw = value[yieldId];
    if (raw === undefined) return;
    const amount = readNumber(
      raw,
      [...path, yieldId],
      issues,
      yieldId,
      0,
    );
    if (amount === undefined) {
      valid = false;
      return;
    }
    changes[CANONICAL_YIELD_KEYS[index]] = amount;
  });
  return valid ? Object.freeze(changes) : undefined;
}

function requireFoodOnlyBonus(
  changes: PackYieldChanges,
  definitionId: string,
  issues: RulesRuntimeBindingIssue[],
): void {
  if (
    changes.food !== 1 ||
    changes.production !== 0 ||
    changes.gold !== 0 ||
    changes.science !== 0 ||
    changes.culture !== 0 ||
    changes.faith !== 0
  ) {
    pushIssue(
      issues,
      ["definitions", definitionId, "data", "yieldChanges"],
      "invalid_canonical_yield_changes",
      `${definitionId} must grant exactly +1 Food and no other canonical yield.`,
    );
  }
}

function resolveCanonicalYields(
  compiled: CompiledRuleset,
  issues: RulesRuntimeBindingIssue[],
): Readonly<Record<CanonicalYieldId, PackCanonicalYield>> {
  const result: Partial<Record<CanonicalYieldId, PackCanonicalYield>> = {};
  CANONICAL_YIELD_IDS.forEach((id, index) => {
    const definition = requireDefinition(compiled, id, "YIELD", issues);
    if (definition === undefined) return;
    const root = ["definitions", id, "data"] as const;
    if (!isPlainObject(definition.data)) {
      pushIssue(
        issues,
        root,
        "missing_runtime_data",
        `Canonical yield "${id}" needs runtime data.`,
      );
      return;
    }
    checkRuntimeKeys(definition.data, ["canonicalOrder"], root, issues);
    const canonicalOrder = readNumber(
      definition.data.canonicalOrder,
      [...root, "canonicalOrder"],
      issues,
      "canonicalOrder",
      0,
    );
    if (canonicalOrder === undefined) return;
    if (!Number.isInteger(canonicalOrder) || canonicalOrder !== index) {
      pushIssue(
        issues,
        [...root, "canonicalOrder"],
        "invalid_canonical_yield_order",
        `Canonical yield "${id}" must have canonicalOrder ${index}.`,
      );
      return;
    }
    result[id] = Object.freeze({
      definitionId: id,
      key: CANONICAL_YIELD_KEYS[index],
      canonicalOrder,
    });
  });
  return Object.freeze(
    result as Record<CanonicalYieldId, PackCanonicalYield>,
  );
}

function resolveFarm(
  compiled: CompiledRuleset,
  issues: RulesRuntimeBindingIssue[],
): PackImprovementDefinition | undefined {
  const definition = requireDefinition(
    compiled,
    "IMPROVEMENT_FARM",
    "IMPROVEMENT",
    issues,
  );
  if (definition === undefined) return undefined;
  const root = ["definitions", definition.id, "data"] as const;
  if (!isPlainObject(definition.data)) {
    pushIssue(
      issues,
      root,
      "missing_runtime_data",
      "IMPROVEMENT_FARM needs runtime data.",
    );
    return undefined;
  }
  checkRuntimeKeys(definition.data, ["runtimeTypeId", "yieldChanges"], root, issues);
  const runtimeTypeId = readString(
    definition.data.runtimeTypeId,
    [...root, "runtimeTypeId"],
    issues,
    "runtimeTypeId",
  );
  const yieldChanges = resolveYieldChanges(
    definition.data.yieldChanges,
    [...root, "yieldChanges"],
    issues,
  );
  requireReference(definition, "YIELD_FOOD", "YIELD", "modifies", issues);
  if (runtimeTypeId !== undefined && runtimeTypeId !== "farm") {
    pushIssue(
      issues,
      [...root, "runtimeTypeId"],
      "invalid_farm_runtime_id",
      'IMPROVEMENT_FARM runtimeTypeId must be "farm".',
    );
  }
  if (yieldChanges !== undefined) {
    requireFoodOnlyBonus(yieldChanges, definition.id, issues);
  }
  if (runtimeTypeId !== "farm" || yieldChanges === undefined) return undefined;
  return Object.freeze({ definitionId: definition.id, yieldChanges });
}

function resolveGranary(
  compiled: CompiledRuleset,
  issues: RulesRuntimeBindingIssue[],
): PackBuildingDefinition | undefined {
  const definition = requireDefinition(
    compiled,
    "BUILDING_GRANARY",
    "BUILDING",
    issues,
  );
  requireDefinition(compiled, "DISTRICT_CITY_CENTER", "DISTRICT", issues);
  if (definition === undefined) return undefined;
  const root = ["definitions", definition.id, "data"] as const;
  if (!isPlainObject(definition.data)) {
    pushIssue(
      issues,
      root,
      "missing_runtime_data",
      "BUILDING_GRANARY needs runtime data.",
    );
    return undefined;
  }
  checkRuntimeKeys(definition.data, ["cost", "housing", "yieldChanges"], root, issues);
  const cost = readNumber(
    definition.data.cost,
    [...root, "cost"],
    issues,
    "cost",
    0,
    true,
  );
  const housing = readNumber(
    definition.data.housing,
    [...root, "housing"],
    issues,
    "housing",
    0,
  );
  const yieldChanges = resolveYieldChanges(
    definition.data.yieldChanges,
    [...root, "yieldChanges"],
    issues,
  );
  requireReference(
    definition,
    "DISTRICT_CITY_CENTER",
    "DISTRICT",
    "requires",
    issues,
  );
  requireReference(definition, "YIELD_FOOD", "YIELD", "modifies", issues);
  if (cost !== undefined && !Number.isInteger(cost)) {
    pushIssue(
      issues,
      [...root, "cost"],
      "invalid_runtime_field",
      "Granary cost must be an integer.",
    );
  }
  if (housing !== undefined && !Number.isInteger(housing)) {
    pushIssue(
      issues,
      [...root, "housing"],
      "invalid_runtime_field",
      "Granary housing must be an integer.",
    );
  }
  if (yieldChanges !== undefined) {
    requireFoodOnlyBonus(yieldChanges, definition.id, issues);
  }
  if (cost === undefined || housing === undefined || yieldChanges === undefined) {
    return undefined;
  }
  return Object.freeze({
    definitionId: definition.id,
    cost,
    housing,
    yieldChanges,
    requiredDistrictId: "DISTRICT_CITY_CENTER",
  });
}

function resolveRuntimeContent(
  compiled: CompiledRuleset,
  issues: RulesRuntimeBindingIssue[],
): PackRuntimeContent {
  const canonicalYields = resolveCanonicalYields(compiled, issues);
  const farm = resolveFarm(compiled, issues);
  const granary = resolveGranary(compiled, issues);
  const improvements: Record<string, PackImprovementDefinition> = {};
  const buildings: Record<string, PackBuildingDefinition> = {};
  if (farm !== undefined) improvements.farm = farm;
  if (granary !== undefined) buildings.BUILDING_GRANARY = granary;
  return Object.freeze({
    canonicalYields,
    improvements: Object.freeze(improvements),
    buildings: Object.freeze(buildings),
  });
}

function resolveUnitTemplate(
  definition: RulesDefinition,
  issues: RulesRuntimeBindingIssue[],
): UnitTemplate | undefined {
  const root = ["definitions", definition.id, "data"] as const;
  if (!isPlainObject(definition.data)) {
    pushIssue(
      issues,
      root,
      "missing_runtime_data",
      `Unit "${definition.id}" needs runtime bootstrap data.`,
    );
    return undefined;
  }
  checkRuntimeKeys(
    definition.data,
    [
      "cost",
      "runtimeTypeId",
      "unitLayer",
      "maxHealth",
      "movement",
      "combat",
      "runtimeTags",
      "maxCharges",
      "populationCost",
    ],
    root,
    issues,
  );

  const runtimeTypeId = readString(
    definition.data.runtimeTypeId,
    [...root, "runtimeTypeId"],
    issues,
    "runtimeTypeId",
  );
  const unitLayerValue = readString(
    definition.data.unitLayer,
    [...root, "unitLayer"],
    issues,
    "unitLayer",
  );
  const maxHealth = readNumber(
    definition.data.maxHealth,
    [...root, "maxHealth"],
    issues,
    "maxHealth",
    0,
    true,
  );
  const movement = readNumber(
    definition.data.movement,
    [...root, "movement"],
    issues,
    "movement",
    0,
  );
  const combat = readNumber(
    definition.data.combat,
    [...root, "combat"],
    issues,
    "combat",
    0,
  );

  let unitLayer: UnitLayer | undefined;
  if (
    unitLayerValue !== undefined &&
    UNIT_LAYERS.includes(unitLayerValue as UnitLayer)
  ) {
    unitLayer = unitLayerValue as UnitLayer;
  } else if (unitLayerValue !== undefined) {
    pushIssue(
      issues,
      [...root, "unitLayer"],
      "invalid_unit_layer",
      `Unknown unit layer "${unitLayerValue}".`,
    );
  }

  const runtimeTagsValue = definition.data.runtimeTags;
  const runtimeTags: string[] = [];
  if (!Array.isArray(runtimeTagsValue)) {
    pushIssue(
      issues,
      [...root, "runtimeTags"],
      "invalid_runtime_field",
      "runtimeTags must be an array of strings.",
    );
  } else {
    runtimeTagsValue.forEach((tag, index) => {
      if (typeof tag !== "string") {
        pushIssue(
          issues,
          [...root, "runtimeTags", index],
          "invalid_runtime_field",
          "Runtime unit tags must be strings.",
        );
      } else {
        runtimeTags.push(tag);
      }
    });
  }

  let maxCharges: number | undefined;
  if (definition.data.maxCharges !== undefined) {
    maxCharges = readNumber(
      definition.data.maxCharges,
      [...root, "maxCharges"],
      issues,
      "maxCharges",
      0,
    );
    if (maxCharges !== undefined && !Number.isInteger(maxCharges)) {
      pushIssue(
        issues,
        [...root, "maxCharges"],
        "invalid_runtime_field",
        "maxCharges must be an integer.",
      );
      maxCharges = undefined;
    }
  }

  if (
    runtimeTypeId === undefined ||
    unitLayer === undefined ||
    maxHealth === undefined ||
    movement === undefined ||
    combat === undefined ||
    !Array.isArray(runtimeTagsValue)
  ) {
    return undefined;
  }

  return Object.freeze({
    type_id: runtimeTypeId,
    unit_layer: unitLayer,
    max_health: maxHealth,
    base_strength: combat,
    max_movement: movement,
    tags: Object.freeze(runtimeTags),
    ...(maxCharges === undefined ? {} : { max_charges: maxCharges }),
  });
}

function resolveStandardStart(
  compiled: CompiledRuleset,
  issues: RulesRuntimeBindingIssue[],
): readonly StandardStartingUnit[] {
  const profile = requireDefinition(
    compiled,
    STANDARD_START_PROFILE_ID,
    "SCENARIO",
    issues,
  );
  if (profile === undefined || !isPlainObject(profile.data)) {
    if (profile !== undefined) {
      pushIssue(
        issues,
        ["definitions", STANDARD_START_PROFILE_ID, "data"],
        "missing_start_profile_data",
        "The standard start profile needs a data object.",
      );
    }
    return [];
  }
  checkRuntimeKeys(
    profile.data,
    ["startingUnits"],
    ["definitions", STANDARD_START_PROFILE_ID, "data"],
    issues,
  );

  const startingUnits = profile.data.startingUnits;
  if (!Array.isArray(startingUnits) || startingUnits.length !== 2) {
    pushIssue(
      issues,
      ["definitions", STANDARD_START_PROFILE_ID, "data", "startingUnits"],
      "invalid_starting_units",
      "The standard start profile must define exactly two starting units.",
    );
    return [];
  }

  const result: StandardStartingUnit[] = [];
  const seenRoles = new Set<StandardStartSpawnRole>();
  startingUnits.forEach((entry, index) => {
    const root = [
      "definitions",
      STANDARD_START_PROFILE_ID,
      "data",
      "startingUnits",
      index,
    ] as const;
    if (!isPlainObject(entry)) {
      pushIssue(
        issues,
        root,
        "invalid_starting_unit",
        "Starting-unit entries must be objects.",
      );
      return;
    }
    checkRuntimeKeys(
      entry,
      ["definitionId", "spawnRole"],
      root,
      issues,
    );

    const definitionId = readString(
      entry.definitionId,
      [...root, "definitionId"],
      issues,
      "definitionId",
    );
    const spawnRoleValue = readString(
      entry.spawnRole,
      [...root, "spawnRole"],
      issues,
      "spawnRole",
    );
    const spawnRole =
      spawnRoleValue === "PRIMARY" || spawnRoleValue === "ESCORT"
        ? spawnRoleValue
        : undefined;
    if (spawnRoleValue !== undefined && spawnRole === undefined) {
      pushIssue(
        issues,
        [...root, "spawnRole"],
        "invalid_spawn_role",
        `Unknown standard-start spawn role "${spawnRoleValue}".`,
      );
    }
    if (spawnRole !== undefined && seenRoles.has(spawnRole)) {
      pushIssue(
        issues,
        [...root, "spawnRole"],
        "duplicate_spawn_role",
        `Spawn role "${spawnRole}" may only appear once.`,
      );
    }

    if (definitionId === undefined || spawnRole === undefined) {
      return;
    }
    seenRoles.add(spawnRole);

    if (!profile.references?.some((reference) => reference.id === definitionId)) {
      pushIssue(
        issues,
        [...root, "definitionId"],
        "undeclared_starting_unit_reference",
        `Starting unit "${definitionId}" must also be an explicit profile reference.`,
      );
    }
    const definition = requireDefinition(compiled, definitionId, "UNIT", issues);
    if (definition === undefined) {
      return;
    }
    const template = resolveUnitTemplate(definition, issues);
    if (template !== undefined) {
      result.push(Object.freeze({ definitionId, spawnRole, template }));
    }
  });

  for (const requiredRole of ["PRIMARY", "ESCORT"] as const) {
    if (!seenRoles.has(requiredRole)) {
      pushIssue(
        issues,
        ["definitions", STANDARD_START_PROFILE_ID, "data", "startingUnits"],
        "missing_spawn_role",
        `The standard start profile is missing role "${requiredRole}".`,
      );
    }
  }
  return Object.freeze(result);
}

export function createGameRulesMetadata(
  compiled: CompiledRuleset,
): GameRulesMetadata {
  return Object.freeze({
    format: GAME_RULES_BINDING_FORMAT,
    version: GAME_RULES_BINDING_VERSION,
    ruleset: compiled.ruleset,
    packHash: compiled.packHash,
    packIds: Object.freeze([...compiled.packOrder]),
  });
}

export function resolvePackBootstrapBinding(
  compiled: CompiledRuleset,
): PackBootstrapBinding {
  const issues: RulesRuntimeBindingIssue[] = [];
  if (
    compiled.format !== COMPILED_RULESET_FORMAT ||
    compiled.version !== RULES_PACK_VERSION
  ) {
    pushIssue(
      issues,
      ["compiledRuleset"],
      "unsupported_compiled_ruleset",
      `Runtime bootstrap requires ${COMPILED_RULESET_FORMAT} version ${RULES_PACK_VERSION}.`,
    );
  }
  if (!/^fnv1a64-utf16:[0-9a-f]{16}$/.test(compiled.packHash)) {
    pushIssue(
      issues,
      ["compiledRuleset", "packHash"],
      "invalid_pack_hash",
      "Compiled ruleset packHash is malformed.",
    );
  }
  if (compiled.packOrder.length === 0) {
    pushIssue(
      issues,
      ["compiledRuleset", "packOrder"],
      "missing_pack_order",
      "Compiled ruleset packOrder cannot be empty.",
    );
  }

  const runtimeContent = resolveRuntimeContent(compiled, issues);
  const startingUnits = resolveStandardStart(compiled, issues);

  if (issues.length > 0) {
    throw new RulesRuntimeBindingError(issues);
  }
  return Object.freeze({
    metadata: createGameRulesMetadata(compiled),
    runtimeContent,
    startingUnits,
  });
}

export function rulesMetadataMatches(
  left: GameRulesMetadata,
  right: GameRulesMetadata,
): boolean {
  return (
    left.format === right.format &&
    left.version === right.version &&
    left.ruleset === right.ruleset &&
    left.packHash === right.packHash &&
    left.packIds.length === right.packIds.length &&
    left.packIds.every((packId, index) => packId === right.packIds[index])
  );
}
