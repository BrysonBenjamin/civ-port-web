import {
  RULESET_IDS,
  type RulesetId,
  type CompiledRuleset,
} from "@civ/rules/types";
import { stableRulesStringify } from "@civ/rules/compiler";
import type { HexCoordinate, ImprovementType } from "@civ/types";
import { normalizeWorldgenRecipe } from "../worldgen/recipe";
import {
  GAME_RULES_BINDING_FORMAT,
  GAME_RULES_BINDING_VERSION,
  type Command,
  type DistrictType,
  type GameRulesMetadata,
  type SlottedCard,
} from "../types";
import { replayGameSave } from "./session";
import {
  GAME_SAVE_FORMAT,
  GAME_SAVE_VERSION,
  MAX_GAME_MAP_DIMENSION,
  MAX_GAME_MAP_TILES,
  type GameMapDimensions,
  type GameSave,
  type GameSaveValidationIssue,
  type GameSession,
} from "./types";

const MAX_SAVE_CHARACTERS = 10_000_000;
const MAX_SAVE_COMMANDS = 100_000;
const HASH_PATTERN = /^fnv1a64-utf16:[0-9a-f]{16}$/;
const HEX_ID_PATTERN = /^-?[0-9]+,-?[0-9]+$/;
const PACK_ID_PATTERN = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/;
const LEGACY_GAME_SAVE_VERSION = 1;

const IMPROVEMENT_TYPES: readonly ImprovementType[] = [
  "farm",
  "mine",
  "quarry",
  "solar_array",
  "data_hub",
  "trading_post",
  "camp",
  "pasture",
  "fishing_boats",
  "plantation",
  "lumber_mill",
  "oil_well",
];

const DISTRICT_TYPES: readonly DistrictType[] = [
  "CITY_CENTER",
  "CAMPUS",
  "ENCAMPMENT",
  "COMMERCIAL_HUB",
  "HARBOR",
  "AQUEDUCT",
  "HOLY_SITE",
  "INDUSTRIAL_ZONE",
];

const POLICY_SLOT_TYPES = [
  "MILITARY",
  "ECONOMIC",
  "DIPLOMATIC",
  "WILDCARD",
] as const;

const SAVE_COMMAND_KEYS = {
  MOVE_UNIT: ["type", "unit_id", "target_hex"],
  FOUND_CITY: ["type", "unit_id", "city_name"],
  ATTACK: ["type", "attacker_id", "target_id"],
  END_TURN: ["type"],
  BUILD_IMPROVEMENT: ["type", "hex_id", "improvement_type"],
  ADD_TAG: ["type", "unit_id", "tag"],
  SET_GLOBAL_MODIFIER: ["type", "key", "value"],
  PLACE_DISTRICT: ["type", "playerId", "cityId", "districtType", "targetHex"],
  SWAP_POLICIES: ["type", "playerId", "slottedCards"],
  SET_RESEARCH: ["type", "tree", "nodeId"],
  IMPROVE_TILE: ["type", "unit_id", "hex_id", "improvement_type"],
  HARVEST_FEATURE: ["type", "unit_id", "hex_id"],
  HARVEST_RESOURCE: ["type", "unit_id", "hex_id"],
  DECLARE_WAR: ["type", "targetPlayerId", "warType"],
  QUEUE_PRODUCTION: ["type", "cityId", "item"],
  SET_WORKED_TILES: ["type", "cityId", "workedTileIds"],
} as const satisfies Record<Command["type"], readonly string[]>;

type Path = readonly (string | number)[];

export class GameSaveValidationError extends Error {
  readonly issues: readonly GameSaveValidationIssue[];

  constructor(issues: readonly GameSaveValidationIssue[]) {
    super(
      issues
        .map((issue) => `${issue.path.map(String).join(".") || "<root>"}: ${issue.message}`)
        .join("; "),
    );
    this.name = "GameSaveValidationError";
    this.issues = issues;
  }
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

function pushIssue(
  issues: GameSaveValidationIssue[],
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

function checkKeys(
  value: Record<string, unknown>,
  allowedKeys: readonly string[],
  path: Path,
  issues: GameSaveValidationIssue[],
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

function isSaveCommandType(value: string): value is Command["type"] {
  return Object.prototype.hasOwnProperty.call(SAVE_COMMAND_KEYS, value);
}

function readString(
  value: unknown,
  path: Path,
  issues: GameSaveValidationIssue[],
  label: string,
  pattern?: RegExp,
): string | undefined {
  if (typeof value !== "string" || value.length === 0 || value.length > 20_000) {
    pushIssue(
      issues,
      path,
      "invalid_string",
      `${label} must be a non-empty bounded string.`,
    );
    return undefined;
  }
  if (pattern !== undefined && !pattern.test(value)) {
    pushIssue(
      issues,
      path,
      "invalid_string",
      `${label} has an invalid format.`,
    );
    return undefined;
  }
  return value;
}

function readInteger(
  value: unknown,
  path: Path,
  issues: GameSaveValidationIssue[],
  label: string,
): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value) || !Number.isInteger(value)) {
    pushIssue(issues, path, "invalid_integer", `${label} must be a finite integer.`);
    return undefined;
  }
  return value;
}

function readEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  path: Path,
  issues: GameSaveValidationIssue[],
  label: string,
): T | undefined {
  const parsed = readString(value, path, issues, label);
  if (parsed === undefined) {
    return undefined;
  }
  if (!allowed.includes(parsed as T)) {
    pushIssue(
      issues,
      path,
      "invalid_enum",
      `${label} must be one of: ${allowed.join(", ")}.`,
    );
    return undefined;
  }
  return parsed as T;
}

function parseHexCoordinate(
  value: unknown,
  path: Path,
  issues: GameSaveValidationIssue[],
): HexCoordinate | undefined {
  if (!isPlainObject(value)) {
    pushIssue(issues, path, "invalid_object", "Hex coordinate must be an object.");
    return undefined;
  }
  checkKeys(value, ["q", "r"], path, issues);
  const q = readInteger(value.q, [...path, "q"], issues, "Hex q");
  const r = readInteger(value.r, [...path, "r"], issues, "Hex r");
  return q === undefined || r === undefined ? undefined : { q, r };
}

function parseSlottedCards(
  value: unknown,
  path: Path,
  issues: GameSaveValidationIssue[],
): readonly SlottedCard[] | undefined {
  if (!Array.isArray(value)) {
    pushIssue(issues, path, "invalid_array", "slottedCards must be an array.");
    return undefined;
  }
  if (value.length > 64) {
    pushIssue(issues, path, "array_too_large", "slottedCards cannot exceed 64 entries.");
  }
  return value
    .map((entry, index): SlottedCard | undefined => {
      const entryPath = [...path, index];
      if (!isPlainObject(entry)) {
        pushIssue(issues, entryPath, "invalid_object", "Slotted cards must be objects.");
        return undefined;
      }
      checkKeys(entry, ["slot", "cardId"], entryPath, issues);
      const slot = readEnum(
        entry.slot,
        POLICY_SLOT_TYPES,
        [...entryPath, "slot"],
        issues,
        "Policy slot",
      );
      const cardId = readString(
        entry.cardId,
        [...entryPath, "cardId"],
        issues,
        "Policy card id",
      );
      return slot === undefined || cardId === undefined
        ? undefined
        : { slot, cardId };
    })
    .filter((entry): entry is SlottedCard => entry !== undefined);
}

function parseCommand(
  value: unknown,
  path: Path,
  issues: GameSaveValidationIssue[],
): Command | undefined {
  if (!isPlainObject(value)) {
    pushIssue(issues, path, "invalid_command", "Commands must be objects.");
    return undefined;
  }
  const type = readString(value.type, [...path, "type"], issues, "Command type");
  if (type === undefined) {
    return undefined;
  }
  if (!isSaveCommandType(type)) {
    pushIssue(
      issues,
      [...path, "type"],
      "unknown_command",
      `Unknown command type "${type}".`,
    );
    return undefined;
  }

  if (type === "END_TURN") {
    checkKeys(value, ["type"], path, issues);
    return { type };
  }
  if (type === "MOVE_UNIT") {
    checkKeys(value, ["type", "unit_id", "target_hex"], path, issues);
    const unit_id = readString(value.unit_id, [...path, "unit_id"], issues, "Unit id");
    const target_hex = readString(
      value.target_hex,
      [...path, "target_hex"],
      issues,
      "Target hex",
      HEX_ID_PATTERN,
    );
    return unit_id === undefined || target_hex === undefined
      ? undefined
      : { type, unit_id, target_hex };
  }
  if (type === "FOUND_CITY") {
    checkKeys(value, ["type", "unit_id", "city_name"], path, issues);
    const unit_id = readString(value.unit_id, [...path, "unit_id"], issues, "Unit id");
    const city_name = readString(
      value.city_name,
      [...path, "city_name"],
      issues,
      "City name",
    );
    return unit_id === undefined || city_name === undefined
      ? undefined
      : { type, unit_id, city_name };
  }
  if (type === "ATTACK") {
    checkKeys(value, ["type", "attacker_id", "target_id"], path, issues);
    const attacker_id = readString(
      value.attacker_id,
      [...path, "attacker_id"],
      issues,
      "Attacker id",
    );
    const target_id = readString(
      value.target_id,
      [...path, "target_id"],
      issues,
      "Target id",
    );
    return attacker_id === undefined || target_id === undefined
      ? undefined
      : { type, attacker_id, target_id };
  }
  if (type === "BUILD_IMPROVEMENT" || type === "IMPROVE_TILE") {
    checkKeys(
      value,
      type === "IMPROVE_TILE"
        ? ["type", "unit_id", "hex_id", "improvement_type"]
        : ["type", "hex_id", "improvement_type"],
      path,
      issues,
    );
    const hex_id = readString(
      value.hex_id,
      [...path, "hex_id"],
      issues,
      "Hex id",
      HEX_ID_PATTERN,
    );
    const improvement_type = readEnum(
      value.improvement_type,
      IMPROVEMENT_TYPES,
      [...path, "improvement_type"],
      issues,
      "Improvement type",
    );
    if (type === "BUILD_IMPROVEMENT") {
      return hex_id === undefined || improvement_type === undefined
        ? undefined
        : { type, hex_id, improvement_type };
    }
    const unit_id = readString(value.unit_id, [...path, "unit_id"], issues, "Unit id");
    return unit_id === undefined || hex_id === undefined || improvement_type === undefined
      ? undefined
      : { type, unit_id, hex_id, improvement_type };
  }
  if (type === "ADD_TAG") {
    checkKeys(value, ["type", "unit_id", "tag"], path, issues);
    const unit_id = readString(value.unit_id, [...path, "unit_id"], issues, "Unit id");
    const tag = readString(value.tag, [...path, "tag"], issues, "Unit tag");
    return unit_id === undefined || tag === undefined
      ? undefined
      : { type, unit_id, tag };
  }
  if (type === "SET_GLOBAL_MODIFIER") {
    checkKeys(value, ["type", "key", "value"], path, issues);
    const key = readString(value.key, [...path, "key"], issues, "Modifier key");
    const modifierValue = value.value;
    if (
      typeof modifierValue !== "boolean" &&
      (typeof modifierValue !== "number" || !Number.isFinite(modifierValue))
    ) {
      pushIssue(
        issues,
        [...path, "value"],
        "invalid_modifier_value",
        "Modifier value must be a boolean or finite number.",
      );
      return undefined;
    }
    return key === undefined
      ? undefined
      : { type, key, value: modifierValue };
  }
  if (type === "PLACE_DISTRICT") {
    checkKeys(
      value,
      ["type", "playerId", "cityId", "districtType", "targetHex"],
      path,
      issues,
    );
    const playerId = readString(
      value.playerId,
      [...path, "playerId"],
      issues,
      "Player id",
    );
    const cityId = readString(value.cityId, [...path, "cityId"], issues, "City id");
    const districtType = readEnum(
      value.districtType,
      DISTRICT_TYPES,
      [...path, "districtType"],
      issues,
      "District type",
    );
    const targetHex = parseHexCoordinate(
      value.targetHex,
      [...path, "targetHex"],
      issues,
    );
    return playerId === undefined ||
      cityId === undefined ||
      districtType === undefined ||
      targetHex === undefined
      ? undefined
      : { type, playerId, cityId, districtType, targetHex };
  }
  if (type === "SWAP_POLICIES") {
    checkKeys(value, ["type", "playerId", "slottedCards"], path, issues);
    const playerId = readString(
      value.playerId,
      [...path, "playerId"],
      issues,
      "Player id",
    );
    const slottedCards = parseSlottedCards(
      value.slottedCards,
      [...path, "slottedCards"],
      issues,
    );
    return playerId === undefined || slottedCards === undefined
      ? undefined
      : { type, playerId, slottedCards };
  }
  if (type === "SET_RESEARCH") {
    checkKeys(value, ["type", "tree", "nodeId"], path, issues);
    const tree = readEnum(
      value.tree,
      ["science", "culture"] as const,
      [...path, "tree"],
      issues,
      "Research tree",
    );
    const nodeId = readString(value.nodeId, [...path, "nodeId"], issues, "Node id");
    return tree === undefined || nodeId === undefined
      ? undefined
      : { type, tree, nodeId };
  }
  if (type === "HARVEST_FEATURE" || type === "HARVEST_RESOURCE") {
    checkKeys(value, ["type", "unit_id", "hex_id"], path, issues);
    const unit_id = readString(value.unit_id, [...path, "unit_id"], issues, "Unit id");
    const hex_id = readString(
      value.hex_id,
      [...path, "hex_id"],
      issues,
      "Hex id",
      HEX_ID_PATTERN,
    );
    return unit_id === undefined || hex_id === undefined
      ? undefined
      : { type, unit_id, hex_id };
  }
  if (type === "DECLARE_WAR") {
    checkKeys(value, ["type", "targetPlayerId", "warType"], path, issues);
    const targetPlayerId = readString(
      value.targetPlayerId,
      [...path, "targetPlayerId"],
      issues,
      "Target player id",
    );
    const warType = readEnum(
      value.warType,
      ["SURPRISE", "FORMAL"] as const,
      [...path, "warType"],
      issues,
      "War type",
    );
    return targetPlayerId === undefined || warType === undefined
      ? undefined
      : { type, targetPlayerId, warType };
  }
  if (type === "QUEUE_PRODUCTION") {
    checkKeys(value, ["type", "cityId", "item"], path, issues);
    const cityId = readString(value.cityId, [...path, "cityId"], issues, "City id");
    if (!isPlainObject(value.item)) {
      pushIssue(
        issues,
        [...path, "item"],
        "invalid_object",
        "Production item must be an object.",
      );
      return undefined;
    }
    checkKeys(value.item, ["type_id", "kind"], [...path, "item"], issues);
    const type_id = readString(
      value.item.type_id,
      [...path, "item", "type_id"],
      issues,
      "Production type id",
    );
    const kind = readEnum(
      value.item.kind,
      ["unit", "building"] as const,
      [...path, "item", "kind"],
      issues,
      "Production kind",
    );
    return cityId === undefined || type_id === undefined || kind === undefined
      ? undefined
      : { type, cityId, item: { type_id, kind } };
  }
  if (type === "SET_WORKED_TILES") {
    checkKeys(value, ["type", "cityId", "workedTileIds"], path, issues);
    const cityId = readString(value.cityId, [...path, "cityId"], issues, "City id");
    if (!Array.isArray(value.workedTileIds) || value.workedTileIds.length > 64) {
      pushIssue(
        issues,
        [...path, "workedTileIds"],
        "invalid_worked_tiles",
        "Worked tile ids must be an array containing at most 64 entries.",
      );
      return undefined;
    }

    const workedTileIds: string[] = [];
    const seen = new Set<string>();
    value.workedTileIds.forEach((entry, index) => {
      const hexId = readString(
        entry,
        [...path, "workedTileIds", index],
        issues,
        "Worked tile id",
        HEX_ID_PATTERN,
      );
      if (hexId === undefined) return;
      if (seen.has(hexId)) {
        pushIssue(
          issues,
          [...path, "workedTileIds", index],
          "duplicate_worked_tile",
          `Worked tile "${hexId}" is duplicated.`,
        );
        return;
      }
      seen.add(hexId);
      workedTileIds.push(hexId);
    });

    return cityId === undefined ? undefined : { type, cityId, workedTileIds };
  }

  const unhandledCommandType: never = type;
  return unhandledCommandType;
}

function parseRulesMetadata(
  value: unknown,
  path: Path,
  issues: GameSaveValidationIssue[],
): GameRulesMetadata | undefined {
  if (!isPlainObject(value)) {
    pushIssue(issues, path, "invalid_object", "Save rules metadata must be an object.");
    return undefined;
  }
  checkKeys(value, ["format", "version", "ruleset", "packHash", "packIds"], path, issues);
  const format = readString(value.format, [...path, "format"], issues, "Rules format");
  if (format !== undefined && format !== GAME_RULES_BINDING_FORMAT) {
    pushIssue(
      issues,
      [...path, "format"],
      "unsupported_rules_format",
      `Rules format must be "${GAME_RULES_BINDING_FORMAT}".`,
    );
  }
  const version = readInteger(value.version, [...path, "version"], issues, "Rules version");
  if (version !== undefined && version !== GAME_RULES_BINDING_VERSION) {
    pushIssue(
      issues,
      [...path, "version"],
      "unsupported_rules_version",
      `Rules version must be ${GAME_RULES_BINDING_VERSION}.`,
    );
  }
  const ruleset = readEnum(
    value.ruleset,
    RULESET_IDS,
    [...path, "ruleset"],
    issues,
    "Ruleset",
  );
  const packHash = readString(
    value.packHash,
    [...path, "packHash"],
    issues,
    "Pack hash",
    HASH_PATTERN,
  );

  const packIds: string[] = [];
  if (!Array.isArray(value.packIds) || value.packIds.length === 0) {
    pushIssue(
      issues,
      [...path, "packIds"],
      "invalid_pack_ids",
      "packIds must be a non-empty array.",
    );
  } else {
    const seen = new Set<string>();
    value.packIds.forEach((packIdValue, index) => {
      const packId = readString(
        packIdValue,
        [...path, "packIds", index],
        issues,
        "Pack id",
        PACK_ID_PATTERN,
      );
      if (packId !== undefined) {
        if (seen.has(packId)) {
          pushIssue(
            issues,
            [...path, "packIds", index],
            "duplicate_pack_id",
            `Pack id "${packId}" is duplicated.`,
          );
        }
        seen.add(packId);
        packIds.push(packId);
      }
    });
  }

  if (
    format !== GAME_RULES_BINDING_FORMAT ||
    version !== GAME_RULES_BINDING_VERSION ||
    ruleset === undefined ||
    packHash === undefined ||
    packIds.length === 0
  ) {
    return undefined;
  }
  return {
    format,
    version,
    ruleset: ruleset as RulesetId,
    packHash,
    packIds,
  };
}

function parseMapDimensions(
  value: unknown,
  path: Path,
  issues: GameSaveValidationIssue[],
): GameMapDimensions | undefined {
  if (!isPlainObject(value)) {
    pushIssue(issues, path, "invalid_object", "Map dimensions must be an object.");
    return undefined;
  }
  checkKeys(value, ["width", "height"], path, issues);
  const width = readInteger(value.width, [...path, "width"], issues, "Map width");
  const height = readInteger(value.height, [...path, "height"], issues, "Map height");
  if (width === undefined || height === undefined) {
    return undefined;
  }
  if (
    width < 1
    || height < 1
    || width > MAX_GAME_MAP_DIMENSION
    || height > MAX_GAME_MAP_DIMENSION
    || width * height > MAX_GAME_MAP_TILES
  ) {
    pushIssue(
      issues,
      path,
      "invalid_map_dimensions",
      `Map dimensions must be positive integers no larger than ${MAX_GAME_MAP_DIMENSION} per axis and ${MAX_GAME_MAP_TILES} total tiles.`,
    );
    return undefined;
  }
  return { width, height };
}

export function serializeGameSave(save: GameSave): string {
  return stableRulesStringify(save);
}

export function deserializeGameSave(serialized: string): GameSave {
  if (typeof serialized !== "string" || serialized.length === 0) {
    throw new GameSaveValidationError([
      {
        path: [],
        code: "invalid_serialized_save",
        message: "Serialized save must be a non-empty JSON string.",
      },
    ]);
  }
  if (serialized.length > MAX_SAVE_CHARACTERS) {
    throw new GameSaveValidationError([
      {
        path: [],
        code: "save_too_large",
        message: `Serialized save cannot exceed ${MAX_SAVE_CHARACTERS} characters.`,
      },
    ]);
  }

  let input: unknown;
  try {
    input = JSON.parse(serialized) as unknown;
  } catch {
    throw new GameSaveValidationError([
      {
        path: [],
        code: "invalid_json",
        message: "Serialized save is not valid JSON.",
      },
    ]);
  }

  const issues: GameSaveValidationIssue[] = [];
  if (!isPlainObject(input)) {
    throw new GameSaveValidationError([
      {
        path: [],
        code: "invalid_save",
        message: "Save payload must be an object.",
      },
    ]);
  }
  checkKeys(
    input,
    ["format", "version", "rules", "initial", "commands", "stateHash"],
    [],
    issues,
  );

  const format = readString(input.format, ["format"], issues, "Save format");
  if (format !== undefined && format !== GAME_SAVE_FORMAT) {
    pushIssue(
      issues,
      ["format"],
      "unsupported_save_format",
      `Save format must be "${GAME_SAVE_FORMAT}".`,
    );
  }
  const version = readInteger(input.version, ["version"], issues, "Save version");
  if (
    version !== undefined
    && version !== LEGACY_GAME_SAVE_VERSION
    && version !== GAME_SAVE_VERSION
  ) {
    pushIssue(
      issues,
      ["version"],
      "unsupported_save_version",
      `Save version must be ${LEGACY_GAME_SAVE_VERSION} or ${GAME_SAVE_VERSION}.`,
    );
  }
  const rules = parseRulesMetadata(input.rules, ["rules"], issues);

  let worldgenRecipe: GameSave["initial"]["worldgenRecipe"] | undefined;
  let mapDimensions: GameMapDimensions | undefined;
  if (!isPlainObject(input.initial)) {
    pushIssue(issues, ["initial"], "invalid_object", "Save initial config must be an object.");
  } else {
    checkKeys(
      input.initial,
      version === LEGACY_GAME_SAVE_VERSION
        ? ["worldgenRecipe"]
        : ["worldgenRecipe", "mapDimensions"],
      ["initial"],
      issues,
    );
    const result = normalizeWorldgenRecipe(input.initial.worldgenRecipe);
    if (!result.ok || result.recipe === undefined) {
      for (const issue of result.issues ?? []) {
        pushIssue(
          issues,
          ["initial", "worldgenRecipe", ...issue.path],
          `worldgen_${issue.code}`,
          issue.message,
        );
      }
    } else {
      worldgenRecipe = result.recipe;
      mapDimensions = parseMapDimensions(
        version === LEGACY_GAME_SAVE_VERSION
          ? {
              width: result.recipe.worldgen.mapSize,
              height: result.recipe.worldgen.mapSize,
            }
          : input.initial.mapDimensions,
        ["initial", "mapDimensions"],
        issues,
      );
    }
  }

  const commands: Command[] = [];
  if (!Array.isArray(input.commands)) {
    pushIssue(issues, ["commands"], "invalid_array", "Save commands must be an array.");
  } else if (input.commands.length > MAX_SAVE_COMMANDS) {
    pushIssue(
      issues,
      ["commands"],
      "too_many_commands",
      `Save commands cannot exceed ${MAX_SAVE_COMMANDS} entries.`,
    );
  } else {
    input.commands.forEach((command, index) => {
      const parsed = parseCommand(command, ["commands", index], issues);
      if (parsed !== undefined) {
        commands.push(parsed);
      }
    });
  }

  const stateHash = readString(
    input.stateHash,
    ["stateHash"],
    issues,
    "State hash",
    HASH_PATTERN,
  );

  if (
    issues.length > 0 ||
    format !== GAME_SAVE_FORMAT ||
    (version !== LEGACY_GAME_SAVE_VERSION && version !== GAME_SAVE_VERSION) ||
    rules === undefined ||
    worldgenRecipe === undefined ||
    mapDimensions === undefined ||
    stateHash === undefined
  ) {
    throw new GameSaveValidationError(issues);
  }

  return Object.freeze({
    format,
    version: GAME_SAVE_VERSION,
    rules: Object.freeze({ ...rules, packIds: Object.freeze([...rules.packIds]) }),
    initial: Object.freeze({
      worldgenRecipe: deepFreeze(worldgenRecipe),
      mapDimensions: Object.freeze({ ...mapDimensions }),
    }),
    commands: Object.freeze(commands.map((command) => deepFreeze(command))),
    stateHash,
  });
}

export function restoreGameSession(
  serialized: string,
  compiledRuleset: CompiledRuleset,
): GameSession {
  return replayGameSave(deserializeGameSave(serialized), compiledRuleset);
}
