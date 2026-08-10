export const RULES_PACK_FORMAT = "civ-rules-pack" as const;
export const RULES_PACK_VERSION = 1 as const;
export const COMPILED_RULESET_FORMAT = "civ-rules-compiled" as const;

export const RULESET_IDS = [
  "STANDARD",
  "RISE_AND_FALL",
  "GATHERING_STORM",
] as const;

export type RulesetId = (typeof RULESET_IDS)[number];

export const RULES_PACK_LAYERS = [
  "base",
  "ruleset",
  "content",
  "persona",
  "mode",
  "scenario",
  "user",
] as const;

export type RulesPackLayer = (typeof RULES_PACK_LAYERS)[number];

/**
 * Version-1 content families. They are deliberately broad enough to model the
 * base game, both expansion rulesets, DLC packs, personas, modes, and scenarios
 * without making arbitrary JSON blobs the primary reference surface.
 */
export const RULES_DEFINITION_KINDS = [
  "YIELD",
  "TERRAIN",
  "FEATURE",
  "RESOURCE",
  "IMPROVEMENT",
  "DISTRICT",
  "BUILDING",
  "UNIT",
  "UNIT_CLASS",
  "UNIT_PROMOTION",
  "TECHNOLOGY",
  "CIVIC",
  "GOVERNMENT",
  "POLICY_CARD",
  "CIVILIZATION",
  "LEADER",
  "LEADER_PERSONA",
  "ABILITY",
  "AGENDA",
  "GOVERNOR",
  "GOVERNOR_PROMOTION",
  "RELIGION",
  "BELIEF",
  "PANTHEON",
  "GREAT_PERSON",
  "GREAT_PERSON_CLASS",
  "PROJECT",
  "VICTORY",
  "CITY_STATE",
  "ALLIANCE_TYPE",
  "DIFFICULTY",
  "GAME_SPEED",
  "MAP_SIZE",
  "ERA",
  "HISTORIC_MOMENT",
  "DEDICATION",
  "DIPLOMATIC_RESOLUTION",
  "EMERGENCY",
  "COMPETITION",
  "ESPIONAGE_MISSION",
  "TRADE_ROUTE_RULE",
  "DISASTER",
  "GAME_MODE",
  "SCENARIO",
  "QUEST",
  "GOODY_HUT_REWARD",
  "BARBARIAN_CLAN_RULE",
  "WORLDGEN_RULE",
  "MAP_SCRIPT",
  "MODIFIER",
  "ACTION",
  "SYSTEM",
  "MECHANIC",
] as const;

export type RulesDefinitionKind = (typeof RULES_DEFINITION_KINDS)[number];

export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonObject | readonly JsonValue[];

export interface JsonObject {
  readonly [key: string]: JsonValue;
}

export interface ContentReference {
  readonly id: string;
  readonly kind?: RulesDefinitionKind;
  readonly relation?: string;
}

export type FormulaExpression =
  | {
      readonly op: "literal";
      readonly value: number;
    }
  | {
      readonly op: "context";
      readonly path: string;
    }
  | {
      readonly op: "add" | "multiply" | "min" | "max";
      readonly values: readonly FormulaExpression[];
    }
  | {
      readonly op: "subtract" | "divide";
      readonly left: FormulaExpression;
      readonly right: FormulaExpression;
    }
  | {
      readonly op: "clamp";
      readonly value: FormulaExpression;
      readonly min: FormulaExpression;
      readonly max: FormulaExpression;
    }
  | {
      readonly op: "floor" | "ceil" | "round";
      readonly value: FormulaExpression;
    }
  | {
      readonly op: "conditional";
      readonly condition: RequirementExpression;
      readonly whenTrue: FormulaExpression;
      readonly whenFalse: FormulaExpression;
    }
  | {
      readonly op: "lookup";
      readonly table: ContentReference;
      readonly key: FormulaExpression;
      readonly fallback?: FormulaExpression;
    }
  | {
      readonly op: "random";
      readonly stream: string;
      readonly min: number;
      readonly max: number;
      readonly integer?: boolean;
    };

export type RequirementExpression =
  | {
      readonly op: "all" | "any";
      readonly requirements: readonly RequirementExpression[];
    }
  | {
      readonly op: "not";
      readonly requirement: RequirementExpression;
    }
  | {
      readonly op: "predicate";
      readonly predicate: string;
      readonly args?: JsonObject;
      readonly references?: readonly ContentReference[];
    };

export interface TargetExpression {
  readonly selector: string;
  readonly args?: JsonObject;
  readonly references?: readonly ContentReference[];
  readonly where?: RequirementExpression;
}

export interface RngUse {
  readonly stream: string;
  readonly draws: number;
}

export interface EffectExpression {
  readonly handler: string;
  readonly target?: TargetExpression;
  readonly value?: FormulaExpression;
  readonly args?: JsonObject;
  readonly references?: readonly ContentReference[];
  readonly rng?: RngUse;
}

export interface NamedFormula {
  readonly id: string;
  readonly expression: FormulaExpression;
}

export interface TriggerRule {
  readonly id: string;
  readonly event: string;
  readonly priority: number;
  readonly requirements?: RequirementExpression;
  readonly effects: readonly EffectExpression[];
}

export interface PhaseRule {
  readonly id: string;
  readonly phase: string;
  readonly order: number;
  readonly requirements?: RequirementExpression;
  readonly effects: readonly EffectExpression[];
}

export interface RulesDefinition {
  readonly id: string;
  readonly kind: RulesDefinitionKind;
  readonly name: string;
  readonly description?: string;
  readonly tags?: readonly string[];
  readonly prerequisites?: readonly ContentReference[];
  readonly references?: readonly ContentReference[];
  readonly requirements?: RequirementExpression;
  readonly target?: TargetExpression;
  readonly formulas?: readonly NamedFormula[];
  readonly effects?: readonly EffectExpression[];
  readonly triggers?: readonly TriggerRule[];
  readonly phases?: readonly PhaseRule[];
  readonly data?: JsonObject;
}

export interface RulesPackDependency {
  readonly id: string;
  readonly version: typeof RULES_PACK_VERSION;
}

export type RulesPackOperation =
  | {
      readonly op: "define";
      readonly definition: RulesDefinition;
    }
  | {
      readonly op: "replace";
      readonly id: string;
      readonly definition: RulesDefinition;
    }
  | {
      readonly op: "remove";
      readonly id: string;
    };

export interface RulesPack {
  readonly format: typeof RULES_PACK_FORMAT;
  readonly version: typeof RULES_PACK_VERSION;
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly layer: RulesPackLayer;
  readonly priority: number;
  readonly supportedRulesets: readonly RulesetId[];
  readonly dependencies: readonly RulesPackDependency[];
  readonly operations: readonly RulesPackOperation[];
}

/**
 * Identifier catalog owned by the runtime. Pack files may only name handlers
 * that the selected runtime explicitly declares.
 */
export interface RulesRuntimeRegistry {
  readonly requirementPredicates: readonly string[];
  readonly targetSelectors: readonly string[];
  readonly effectHandlers: readonly string[];
  readonly eventTypes: readonly string[];
  readonly phaseIds: readonly string[];
  readonly rngStreams: readonly string[];
}

export interface RulesPackValidationIssue {
  readonly path: readonly (string | number)[];
  readonly code: string;
  readonly message: string;
}

export type RulesPackValidationResult =
  | {
      readonly ok: true;
      readonly pack: RulesPack;
      readonly issues: readonly [];
    }
  | {
      readonly ok: false;
      readonly issues: readonly RulesPackValidationIssue[];
    };

export interface RulesCompilationIssue extends RulesPackValidationIssue {
  readonly packId?: string;
  readonly definitionId?: string;
}

export interface RulesCompileOptions {
  readonly ruleset: RulesetId;
  readonly registry: RulesRuntimeRegistry;
}

export interface CompiledRuleset {
  readonly format: typeof COMPILED_RULESET_FORMAT;
  readonly version: typeof RULES_PACK_VERSION;
  readonly ruleset: RulesetId;
  readonly packOrder: readonly string[];
  readonly packHash: string;
  readonly definitions: readonly RulesDefinition[];
  readonly definitionsById: Readonly<Record<string, RulesDefinition>>;
  readonly definitionIdsByKind: Readonly<
    Record<RulesDefinitionKind, readonly string[]>
  >;
  readonly sourcePackByDefinition: Readonly<Record<string, string>>;
}
