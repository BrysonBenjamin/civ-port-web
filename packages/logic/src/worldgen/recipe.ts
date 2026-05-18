import {
  WORLDGEN_RECIPE_VERSION,
  WORLDGEN_STAGE_NAMES,
} from "@civ/types";
import type {
  MapGenerationType,
  WorldgenCaptureRequest,
  WorldgenRecipe,
  WorldgenRecipePass,
  WorldgenRecipePassId,
  WorldgenRecipePresetId,
  WorldgenRecipeValidationIssue,
  WorldgenRecipeValidationResult,
  WorldgenSettings,
  WorldgenStageName,
  WorldgenZone,
  WorldgenZoneWeightDescriptor,
} from "@civ/types";
import { generateWorldSnapshot } from "../state/initial";
import { DEFAULT_WORLDGEN_SETTINGS, resolveWorldgenSettings } from "./settings";
import type { GeneratedWorldSnapshot } from "./types";

export interface WorldgenRecipePresetDefinition {
  readonly id: WorldgenRecipePresetId;
  readonly label: string;
  readonly description: string;
  readonly worldgen: Partial<WorldgenSettings>;
}

export interface WorldgenRecipeCompilationResult {
  readonly recipe: WorldgenRecipe;
  readonly worldgen: Required<WorldgenSettings>;
  readonly capture: WorldgenCaptureRequest;
  readonly passIds: readonly WorldgenRecipePassId[];
}

export class WorldgenRecipeValidationError extends Error {
  readonly issues: readonly WorldgenRecipeValidationIssue[];

  constructor(issues: readonly WorldgenRecipeValidationIssue[]) {
    super(buildWorldgenRecipeValidationMessage(issues));
    this.name = "WorldgenRecipeValidationError";
    this.issues = issues;
  }
}

const WORLDGEN_MAP_TYPES: readonly MapGenerationType[] = ["pangaea", "continents", "archipelago", "small-continents"];
const WORLDGEN_RECIPE_TOP_LEVEL_KEYS = ["version", "name", "presetId", "worldgen", "passes"] as const;
const WORLDGEN_RECIPE_PASS_KEYS = ["id", "options"] as const;
const WORLDGEN_BLEND_MODES = ["none", "west-east", "north-south", "quadrants"] as const;
const WORLDGEN_WORLDGEN_KEYS = [
  "mapType",
  "secondaryMapType",
  "seed",
  "isWrapped",
  "riverDensity",
  "mapSize",
  "landmassBlendMode",
  "landmassBlendStrength",
  "equatorThickness",
  "rainforestDensity",
  "tropicalRainforestBias",
  "tectonicPlateDensity",
  "mountainUpliftFalloff",
  "inlandLakeDensity",
  "inlandLakeVariation",
  "zones",
] as const;
export const WORLDGEN_PRESET_DEFINITIONS: readonly WorldgenRecipePresetDefinition[] = [
  {
    id: "balanced-pangaea",
    label: "Balanced Pangaea",
    description: "A single dominant landmass with moderate rivers and stable start positions.",
    worldgen: {
      mapType: "pangaea",
      riverDensity: 1,
      isWrapped: false,
    },
  },
  {
    id: "fragmented-continents",
    label: "Fragmented Continents",
    description: "A split-continent baseline with slightly more coastline and river breaks.",
    worldgen: {
      mapType: "continents",
      riverDensity: 1,
      isWrapped: false,
    },
  },
  {
    id: "wet-world",
    label: "Wet World",
    description: "A moisture-heavy preset with denser rivers and broader fertile bands.",
    worldgen: {
      mapType: "continents",
      riverDensity: 1.35,
      isWrapped: false,
    },
  },
  {
    id: "dry-world",
    label: "Dry World",
    description: "A low-river preset with larger interior dry regions and sparser sources.",
    worldgen: {
      mapType: "pangaea",
      riverDensity: 0.72,
      isWrapped: false,
    },
  },
  {
    id: "island-archipelago",
    label: "Island Archipelago",
    description: "A scattered ocean world of small islands with no dominant continent. ~25–35% land.",
    worldgen: {
      mapType: "archipelago",
      riverDensity: 0.75,
      isWrapped: false,
    },
  },
  {
    id: "small-continents-islands",
    label: "Small Continents & Islands",
    description: "Several modest continents ringed by coastal island chains. ~40–45% land.",
    worldgen: {
      mapType: "small-continents",
      riverDensity: 0.9,
      isWrapped: false,
    },
  },
] as const;

const WORLDGEN_PRESET_DEFINITION_BY_ID: Record<WorldgenRecipePresetId, WorldgenRecipePresetDefinition> =
  Object.fromEntries(
    WORLDGEN_PRESET_DEFINITIONS.map((definition) => [definition.id, definition]),
  ) as Record<WorldgenRecipePresetId, WorldgenRecipePresetDefinition>;

interface WorldgenRecipeInput {
  readonly version?: unknown;
  readonly name?: unknown;
  readonly presetId?: unknown;
  readonly worldgen?: unknown;
  readonly passes?: unknown;
}

interface WorldgenSettingsDraft {
  mapType?: MapGenerationType;
  secondaryMapType?: MapGenerationType;
  seed?: number;
  isWrapped?: boolean;
  riverDensity?: number;
  mapSize?: number;
  landmassBlendMode?: WorldgenSettings["landmassBlendMode"];
  landmassBlendStrength?: number;
  equatorThickness?: number;
  rainforestDensity?: number;
  tropicalRainforestBias?: number;
  tectonicPlateDensity?: number;
  mountainUpliftFalloff?: number;
  inlandLakeDensity?: number;
  inlandLakeVariation?: number;
  zones?: readonly WorldgenZone[];
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function pushIssue(
  issues: WorldgenRecipeValidationIssue[],
  path: readonly (string | number)[],
  code: string,
  message: string,
): void {
  issues.push({
    path,
    code,
    message,
  });
}

function formatIssuePath(path: readonly (string | number)[]): string {
  return path.length > 0 ? path.map((segment) => String(segment)).join(".") : "<root>";
}

function buildWorldgenRecipeValidationMessage(
  issues: readonly WorldgenRecipeValidationIssue[],
): string {
  return issues
    .map((issue) => `${formatIssuePath(issue.path)}: ${issue.message}`)
    .join("; ");
}

function normalizeName(value: unknown, issues: WorldgenRecipeValidationIssue[]): string | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string") {
    pushIssue(issues, ["name"], "invalid_type", "Recipe name must be a string.");
    return undefined;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    pushIssue(issues, ["name"], "invalid_value", "Recipe name cannot be empty.");
    return undefined;
  }

  return trimmed;
}

function normalizePresetId(
  value: unknown,
  path: readonly (string | number)[],
  issues: WorldgenRecipeValidationIssue[],
): WorldgenRecipePresetId | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string") {
    pushIssue(issues, path, "invalid_type", "Preset id must be a string.");
    return undefined;
  }

  if (!(WORLDGEN_PRESET_DEFINITION_BY_ID as Record<string, WorldgenRecipePresetDefinition>)[value]) {
    pushIssue(
      issues,
      path,
      "invalid_value",
      `Unknown preset id "${value}".`,
    );
    return undefined;
  }

  return value as WorldgenRecipePresetId;
}

function normalizeWorldgenSettingsInput(
  input: unknown,
  path: readonly (string | number)[],
  issues: WorldgenRecipeValidationIssue[],
): WorldgenSettingsDraft {
  if (input === undefined) {
    return {};
  }

  if (!isPlainObject(input)) {
    pushIssue(issues, path, "invalid_type", "Worldgen settings must be an object.");
    return {};
  }

  const result: WorldgenSettingsDraft = {};
  const allowedKeys = new Set<string>(WORLDGEN_WORLDGEN_KEYS);

  for (const key of Object.keys(input)) {
    if (!allowedKeys.has(key)) {
      pushIssue(issues, [...path, key], "unknown_property", `Unknown worldgen setting "${key}".`);
    }
  }

  if ("mapType" in input) {
    const value = input.mapType;
    if (typeof value !== "string" || !WORLDGEN_MAP_TYPES.includes(value as MapGenerationType)) {
      pushIssue(issues, [...path, "mapType"], "invalid_value", `mapType must be one of: ${WORLDGEN_MAP_TYPES.map((t) => `"${t}"`).join(", ")}.`);
    } else {
      result.mapType = value as MapGenerationType;
    }
  }

  if ("secondaryMapType" in input) {
    const value = input.secondaryMapType;
    if (typeof value !== "string" || !WORLDGEN_MAP_TYPES.includes(value as MapGenerationType)) {
      pushIssue(issues, [...path, "secondaryMapType"], "invalid_value", `secondaryMapType must be one of: ${WORLDGEN_MAP_TYPES.map((t) => `"${t}"`).join(", ")}.`);
    } else {
      result.secondaryMapType = value as MapGenerationType;
    }
  }

  if ("seed" in input) {
    const value = input.seed;
    if (typeof value !== "number" || !Number.isFinite(value)) {
      pushIssue(issues, [...path, "seed"], "invalid_value", "Seed must be a finite number.");
    } else {
      result.seed = Math.trunc(value) | 0;
    }
  }

  if ("isWrapped" in input) {
    const value = input.isWrapped;
    if (typeof value !== "boolean") {
      pushIssue(issues, [...path, "isWrapped"], "invalid_value", "isWrapped must be a boolean.");
    } else {
      result.isWrapped = value;
    }
  }

  if ("riverDensity" in input) {
    const value = input.riverDensity;
    if (typeof value !== "number" || !Number.isFinite(value)) {
      pushIssue(issues, [...path, "riverDensity"], "invalid_value", "riverDensity must be a finite number.");
    } else {
      result.riverDensity = Math.max(0.2, value);
    }
  }

  if ("mapSize" in input) {
    const value = input.mapSize;
    if (typeof value !== "number" || !Number.isFinite(value)) {
      pushIssue(issues, [...path, "mapSize"], "invalid_value", "mapSize must be a finite number.");
    } else {
      result.mapSize = Math.max(1, Math.floor(value));
    }
  }

  if ("landmassBlendMode" in input) {
    const value = input.landmassBlendMode;
    if (typeof value !== "string" || !WORLDGEN_BLEND_MODES.includes(value as (typeof WORLDGEN_BLEND_MODES)[number])) {
      pushIssue(issues, [...path, "landmassBlendMode"], "invalid_value", "landmassBlendMode must be \"none\", \"west-east\", \"north-south\", or \"quadrants\".");
    } else {
      result.landmassBlendMode = value as WorldgenSettings["landmassBlendMode"];
    }
  }

  if ("landmassBlendStrength" in input) {
    const value = input.landmassBlendStrength;
    if (typeof value !== "number" || !Number.isFinite(value)) {
      pushIssue(issues, [...path, "landmassBlendStrength"], "invalid_value", "landmassBlendStrength must be a finite number.");
    } else {
      result.landmassBlendStrength = Math.max(0, Math.min(1, value));
    }
  }

  if ("equatorThickness" in input) {
    const value = input.equatorThickness;
    if (typeof value !== "number" || !Number.isFinite(value)) {
      pushIssue(issues, [...path, "equatorThickness"], "invalid_value", "equatorThickness must be a finite number.");
    } else {
      result.equatorThickness = Math.max(0.55, Math.min(2.2, value));
    }
  }

  if ("rainforestDensity" in input) {
    const value = input.rainforestDensity;
    if (typeof value !== "number" || !Number.isFinite(value)) {
      pushIssue(issues, [...path, "rainforestDensity"], "invalid_value", "rainforestDensity must be a finite number.");
    } else {
      result.rainforestDensity = Math.max(0.35, Math.min(1.85, value));
    }
  }

  if ("tropicalRainforestBias" in input) {
    const value = input.tropicalRainforestBias;
    if (typeof value !== "number" || !Number.isFinite(value)) {
      pushIssue(issues, [...path, "tropicalRainforestBias"], "invalid_value", "tropicalRainforestBias must be a finite number.");
    } else {
      result.tropicalRainforestBias = Math.max(0, Math.min(2, value));
    }
  }

  if ("tectonicPlateDensity" in input) {
    const value = input.tectonicPlateDensity;
    if (typeof value !== "number" || !Number.isFinite(value)) {
      pushIssue(issues, [...path, "tectonicPlateDensity"], "invalid_value", "tectonicPlateDensity must be a finite number.");
    } else {
      result.tectonicPlateDensity = Math.max(0.45, Math.min(2.5, value));
    }
  }

  if ("mountainUpliftFalloff" in input) {
    const value = input.mountainUpliftFalloff;
    if (typeof value !== "number" || !Number.isFinite(value)) {
      pushIssue(issues, [...path, "mountainUpliftFalloff"], "invalid_value", "mountainUpliftFalloff must be a finite number.");
    } else {
      result.mountainUpliftFalloff = Math.max(0.8, Math.min(3.5, value));
    }
  }

  if ("inlandLakeDensity" in input) {
    const value = input.inlandLakeDensity;
    if (typeof value !== "number" || !Number.isFinite(value)) {
      pushIssue(issues, [...path, "inlandLakeDensity"], "invalid_value", "inlandLakeDensity must be a finite number.");
    } else {
      result.inlandLakeDensity = Math.max(0.3, Math.min(2.2, value));
    }
  }

  if ("inlandLakeVariation" in input) {
    const value = input.inlandLakeVariation;
    if (typeof value !== "number" || !Number.isFinite(value)) {
      pushIssue(issues, [...path, "inlandLakeVariation"], "invalid_value", "inlandLakeVariation must be a finite number.");
    } else {
      result.inlandLakeVariation = Math.max(0, Math.min(1.8, value));
    }
  }

  if ("zones" in input) {
    const zonesValue = input.zones;
    if (zonesValue !== undefined) {
      if (!Array.isArray(zonesValue)) {
        pushIssue(issues, [...path, "zones"], "invalid_type", "zones must be an array.");
      } else {
        const validated: WorldgenZone[] = [];
        for (const [i, zone] of (zonesValue as unknown[]).entries()) {
          if (!isPlainObject(zone)) {
            pushIssue(issues, [...path, "zones", i], "invalid_type", "Each zone must be an object.");
            continue;
          }
          const zoneMapType = zone.mapType;
          if (typeof zoneMapType !== "string" || !WORLDGEN_MAP_TYPES.includes(zoneMapType as MapGenerationType)) {
            pushIssue(issues, [...path, "zones", i, "mapType"], "invalid_value", `Zone mapType must be one of: ${WORLDGEN_MAP_TYPES.map((t) => `"${t}"`).join(", ")}.`);
            continue;
          }
          const weightDescriptor = normalizeZoneWeightDescriptor(zone.weight, [...path, "zones", i, "weight"], issues);
          if (weightDescriptor) {
            validated.push({ mapType: zoneMapType as MapGenerationType, weight: weightDescriptor });
          }
        }
        result.zones = validated;
      }
    }
  }

  return result;
}

const ZONE_WEIGHT_TYPES = ["fill", "gradient", "band", "radial", "diagonal"] as const;

function normalizeZoneWeightDescriptor(
  input: unknown,
  path: readonly (string | number)[],
  issues: WorldgenRecipeValidationIssue[],
): WorldgenZoneWeightDescriptor | null {
  if (!isPlainObject(input)) {
    pushIssue(issues, path, "invalid_type", "Zone weight must be an object.");
    return null;
  }

  const type = input.type;
  if (typeof type !== "string" || !ZONE_WEIGHT_TYPES.includes(type as typeof ZONE_WEIGHT_TYPES[number])) {
    pushIssue(issues, [...path, "type"], "invalid_value", `Zone weight type must be one of: ${ZONE_WEIGHT_TYPES.map((t) => `"${t}"`).join(", ")}.`);
    return null;
  }

  if (type === "fill") {
    return { type: "fill" };
  }

  if (type === "gradient") {
    const axis = input.axis;
    const direction = input.direction;
    if (axis !== "x" && axis !== "y") {
      pushIssue(issues, [...path, "axis"], "invalid_value", "gradient axis must be \"x\" or \"y\".");
      return null;
    }
    if (direction !== "positive" && direction !== "negative") {
      pushIssue(issues, [...path, "direction"], "invalid_value", "gradient direction must be \"positive\" or \"negative\".");
      return null;
    }
    const softness = typeof input.edgeSoftness === "number" ? Math.max(0, Math.min(0.49, input.edgeSoftness)) : undefined;
    return { type: "gradient", axis, direction, ...(softness !== undefined ? { edgeSoftness: softness } : {}) };
  }

  if (type === "band") {
    const axis = input.axis;
    const from = input.from;
    const to = input.to;
    if (axis !== "x" && axis !== "y") {
      pushIssue(issues, [...path, "axis"], "invalid_value", "band axis must be \"x\" or \"y\".");
      return null;
    }
    if (typeof from !== "number" || !Number.isFinite(from) || typeof to !== "number" || !Number.isFinite(to)) {
      pushIssue(issues, [...path, "from"], "invalid_value", "band from/to must be finite numbers.");
      return null;
    }
    const softness = typeof input.edgeSoftness === "number" ? Math.max(0, Math.min(0.25, input.edgeSoftness)) : undefined;
    return { type: "band", axis, from: Math.max(0, Math.min(1, from)), to: Math.max(0, Math.min(1, to)), ...(softness !== undefined ? { edgeSoftness: softness } : {}) };
  }

  if (type === "radial") {
    const cx = input.cx;
    const cy = input.cy;
    const innerRadius = input.innerRadius;
    const outerRadius = input.outerRadius;
    if (
      typeof cx !== "number" || !Number.isFinite(cx) ||
      typeof cy !== "number" || !Number.isFinite(cy) ||
      typeof innerRadius !== "number" || !Number.isFinite(innerRadius) ||
      typeof outerRadius !== "number" || !Number.isFinite(outerRadius)
    ) {
      pushIssue(issues, path, "invalid_value", "radial weight requires finite numeric cx, cy, innerRadius, outerRadius.");
      return null;
    }
    return {
      type: "radial",
      cx: Math.max(0, Math.min(1, cx)),
      cy: Math.max(0, Math.min(1, cy)),
      innerRadius: Math.max(0, innerRadius),
      outerRadius: Math.max(0, outerRadius),
    };
  }

  if (type === "diagonal") {
    const angleDeg = input.angleDeg;
    if (typeof angleDeg !== "number" || !Number.isFinite(angleDeg)) {
      pushIssue(issues, [...path, "angleDeg"], "invalid_value", "diagonal angleDeg must be a finite number.");
      return null;
    }
    const midpoint = typeof input.midpoint === "number" ? Math.max(0, Math.min(1, input.midpoint)) : undefined;
    const width = typeof input.width === "number" ? Math.max(0.01, input.width) : undefined;
    const softness = typeof input.edgeSoftness === "number" ? Math.max(0, Math.min(0.25, input.edgeSoftness)) : undefined;
    return {
      type: "diagonal",
      angleDeg,
      ...(midpoint !== undefined ? { midpoint } : {}),
      ...(width !== undefined ? { width } : {}),
      ...(softness !== undefined ? { edgeSoftness: softness } : {}),
    };
  }

  return null;
}

function normalizeCaptureStages(
  input: unknown,
  path: readonly (string | number)[],
  issues: WorldgenRecipeValidationIssue[],
): readonly WorldgenStageName[] {
  if (input === undefined) {
    return [];
  }

  if (!Array.isArray(input)) {
    pushIssue(issues, path, "invalid_type", "captureStages must be an array.");
    return [];
  }

  const stages: WorldgenStageName[] = [];
  const seen = new Set<WorldgenStageName>();

  for (const [index, value] of input.entries()) {
    if (typeof value !== "string") {
      pushIssue(issues, [...path, index], "invalid_value", "Capture stage names must be strings.");
      continue;
    }

    if (!WORLDGEN_STAGE_NAMES.includes(value as WorldgenStageName)) {
      pushIssue(issues, [...path, index], "invalid_value", `Unknown capture stage "${value}".`);
      continue;
    }

    const stage = value as WorldgenStageName;
    if (seen.has(stage)) {
      continue;
    }

    seen.add(stage);
    stages.push(stage);
  }

  return stages;
}

function normalizeRecipePass(
  pass: unknown,
  index: number,
  issues: WorldgenRecipeValidationIssue[],
): WorldgenRecipePass | null {
  const path = ["passes", index] as const;

  if (!isPlainObject(pass)) {
    pushIssue(issues, path, "invalid_type", "Each recipe pass must be an object.");
    return null;
  }

  const allowedKeys = new Set<string>(WORLDGEN_RECIPE_PASS_KEYS);
  for (const key of Object.keys(pass)) {
    if (!allowedKeys.has(key)) {
      pushIssue(issues, [...path, key], "unknown_property", `Unknown pass property "${key}".`);
    }
  }

  if (typeof pass.id !== "string") {
    pushIssue(issues, [...path, "id"], "invalid_type", "Each pass must include a string id.");
    return null;
  }

  if (pass.id === "preset") {
    const options = isPlainObject(pass.options) ? pass.options : {};
    if (!isPlainObject(pass.options)) {
      pushIssue(issues, [...path, "options"], "invalid_type", "Preset pass options must be an object.");
    }

    const presetId = normalizePresetId(options.presetId, [...path, "options", "presetId"], issues);
    if (!presetId) {
      return null;
    }

    return {
      id: "preset",
      options: {
        presetId,
      },
    };
  }

  if (pass.id === "settings") {
    const options = normalizeWorldgenSettingsInput(pass.options, [...path, "options"], issues);
    return {
      id: "settings",
      options,
    };
  }

  if (pass.id === "capture") {
    const options = isPlainObject(pass.options) ? pass.options : {};
    if (!isPlainObject(pass.options)) {
      pushIssue(issues, [...path, "options"], "invalid_type", "Capture pass options must be an object.");
    }

    const captureStages = normalizeCaptureStages(options.captureStages, [...path, "options", "captureStages"], issues);
    return {
      id: "capture",
      options: {
        captureStages,
      },
    };
  }

  pushIssue(issues, [...path, "id"], "invalid_value", `Unknown recipe pass id "${pass.id}".`);
  return null;
}

function normalizeRecipePasses(
  input: unknown,
  issues: WorldgenRecipeValidationIssue[],
): readonly WorldgenRecipePass[] | null {
  if (input === undefined) {
    return [];
  }

  if (!Array.isArray(input)) {
    pushIssue(issues, ["passes"], "invalid_type", "Recipe passes must be an array.");
    return null;
  }

  const passes: WorldgenRecipePass[] = [];
  const seen = new Set<WorldgenRecipePassId>();

  for (const [index, pass] of input.entries()) {
    const normalized = normalizeRecipePass(pass, index, issues);
    if (!normalized) {
      continue;
    }

    if (seen.has(normalized.id)) {
      pushIssue(
        issues,
        ["passes", index, "id"],
        "duplicate_pass",
        `Pass id "${normalized.id}" may only appear once.`,
      );
      continue;
    }

    seen.add(normalized.id);
    passes.push(normalized);
  }

  return passes;
}

export function normalizeWorldgenRecipe(input: unknown): WorldgenRecipeValidationResult {
  const issues: WorldgenRecipeValidationIssue[] = [];

  if (!isPlainObject(input)) {
    pushIssue(issues, [], "invalid_type", "Recipe payload must be an object.");
    return { ok: false, issues };
  }

  const recipeInput = input as WorldgenRecipeInput;
  for (const key of Object.keys(recipeInput)) {
    if (!WORLDGEN_RECIPE_TOP_LEVEL_KEYS.includes(key as (typeof WORLDGEN_RECIPE_TOP_LEVEL_KEYS)[number])) {
      pushIssue(issues, [key], "unknown_property", `Unknown recipe property "${key}".`);
    }
  }

  if (recipeInput.version !== WORLDGEN_RECIPE_VERSION) {
    pushIssue(
      issues,
      ["version"],
      "invalid_value",
      `Worldgen recipes must use version ${WORLDGEN_RECIPE_VERSION}.`,
    );
  }

  const name = normalizeName(recipeInput.name, issues);
  const topLevelPresetId = normalizePresetId(recipeInput.presetId, ["presetId"], issues);
  const topLevelWorldgen = normalizeWorldgenSettingsInput(recipeInput.worldgen, ["worldgen"], issues);
  const passes = normalizeRecipePasses(recipeInput.passes, issues);

  if (passes === null) {
    return { ok: false, issues };
  }

  let presetId = topLevelPresetId;
  const settingsOverrides: WorldgenSettingsDraft = { ...topLevelWorldgen };
  let captureStages: readonly WorldgenStageName[] = [];

  for (const pass of passes) {
    if (pass.id === "preset") {
      if (presetId && presetId !== pass.options.presetId) {
        pushIssue(
          issues,
          ["passes"],
          "conflict",
          `Preset id "${pass.options.presetId}" does not match top-level preset "${presetId}".`,
        );
      }
      presetId = pass.options.presetId;
      continue;
    }

    if (pass.id === "settings") {
      Object.assign(settingsOverrides, pass.options);
      continue;
    }

    if (pass.id === "capture") {
      captureStages = pass.options.captureStages;
    }
  }

  const presetSettings = presetId
    ? WORLDGEN_PRESET_DEFINITION_BY_ID[presetId].worldgen
    : {};
  const resolvedWorldgen = resolveWorldgenSettings({
    ...DEFAULT_WORLDGEN_SETTINGS,
    ...presetSettings,
    ...settingsOverrides,
  });

  const canonicalPasses: WorldgenRecipePass[] = [];
  if (presetId) {
    canonicalPasses.push({
      id: "preset",
      options: {
        presetId,
      },
    });
  }
  canonicalPasses.push({
    id: "settings",
    options: resolvedWorldgen,
  });
  if (captureStages.length > 0) {
    canonicalPasses.push({
      id: "capture",
      options: {
        captureStages,
      },
    });
  }

  if (issues.length > 0) {
    return { ok: false, issues };
  }

  return {
    ok: true,
    recipe: {
      version: WORLDGEN_RECIPE_VERSION,
      ...(name ? { name } : {}),
      ...(presetId ? { presetId } : {}),
      worldgen: resolvedWorldgen,
      passes: canonicalPasses,
    },
  };
}

export const validateWorldgenRecipe = normalizeWorldgenRecipe;

export function compileWorldgenRecipe(recipe: WorldgenRecipe): WorldgenRecipeCompilationResult {
  const capturePass = recipe.passes.find((pass) => pass.id === "capture");
  const captureStages = capturePass?.options.captureStages ?? [];

  return {
    recipe,
    worldgen: resolveWorldgenSettings(recipe.worldgen),
    capture: captureStages.length > 0 ? { captureStages } : {},
    passIds: recipe.passes.map((pass) => pass.id),
  };
}

export function generateWorldSnapshotFromRecipe(
  width: number,
  height: number,
  recipe: unknown,
): GeneratedWorldSnapshot {
  const validation = normalizeWorldgenRecipe(recipe);
  if (!validation.ok || !validation.recipe) {
    throw new WorldgenRecipeValidationError(validation.issues ?? []);
  }

  const compiled = compileWorldgenRecipe(validation.recipe);
  return generateWorldSnapshot(width, height, compiled.worldgen, compiled.capture);
}
