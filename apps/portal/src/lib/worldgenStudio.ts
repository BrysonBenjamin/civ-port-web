import {
  resolveWorldgenSettings,
  WORLDGEN_PRESET_DEFINITIONS,
  normalizeWorldgenRecipe,
} from "@civ/logic";
import type {
  WorldgenRecipe,
  WorldgenRecipePass,
  WorldgenRecipePresetId,
  WorldgenRecipeValidationIssue,
  WorldgenSettings,
  WorldgenStageName,
} from "@civ/types";
import { WORLDGEN_RECIPE_VERSION } from "@civ/types";

export const WORLDGEN_SAVED_GENERATORS_STORAGE_KEY = "civ.worldgen.saved-generators.v1";
export const WORLDGEN_STUDIO_MODE_STORAGE_KEY = "civ.worldgen.studio-mode.v1";

export type WorldgenStudioMode = "basic" | "expert";

export interface WorldgenSavedGenerator {
  readonly id: string;
  readonly name: string;
  readonly recipeText: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface WorldgenRecipeParseResult {
  readonly ok: true;
  readonly recipe: WorldgenRecipe;
  readonly canonicalText: string;
}

export interface WorldgenRecipeParseError {
  readonly ok: false;
  readonly issues: readonly WorldgenRecipeValidationIssue[];
}

export type WorldgenRecipeParseOutcome =
  | WorldgenRecipeParseResult
  | WorldgenRecipeParseError;

interface BuildRecipeOptions {
  readonly name?: string;
  readonly presetId?: WorldgenRecipePresetId | null;
  readonly captureStages?: readonly WorldgenStageName[];
}

interface SavedGeneratorsStore {
  readonly version: number;
  readonly entries: readonly WorldgenSavedGenerator[];
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function uniqueStages(stages: readonly WorldgenStageName[]): readonly WorldgenStageName[] {
  return Array.from(new Set(stages));
}

function nearlyEqual(left: number, right: number): boolean {
  return Math.abs(left - right) < 0.001;
}

export function findMatchingWorldgenPreset(
  worldgen: Required<WorldgenSettings>,
): WorldgenRecipePresetId | null {
  for (const preset of WORLDGEN_PRESET_DEFINITIONS) {
    const presetWorldgen = resolveWorldgenSettings(preset.worldgen);
    const hasActiveBlend = worldgen.landmassBlendMode !== "none" || worldgen.landmassBlendStrength > 0;
    const hasMatchingComposer = !hasActiveBlend || (
      presetWorldgen.landmassBlendMode === worldgen.landmassBlendMode
      && nearlyEqual(presetWorldgen.landmassBlendStrength, worldgen.landmassBlendStrength)
      && presetWorldgen.secondaryMapType === worldgen.secondaryMapType
    );

    const hasMatchingCore = (
      presetWorldgen.mapType === worldgen.mapType
      && presetWorldgen.isWrapped === worldgen.isWrapped
      && nearlyEqual(presetWorldgen.riverDensity, worldgen.riverDensity)
      && nearlyEqual(presetWorldgen.equatorThickness, worldgen.equatorThickness)
      && nearlyEqual(presetWorldgen.rainforestDensity, worldgen.rainforestDensity)
      && nearlyEqual(presetWorldgen.tectonicPlateDensity, worldgen.tectonicPlateDensity)
      && nearlyEqual(presetWorldgen.mountainUpliftFalloff, worldgen.mountainUpliftFalloff)
      && nearlyEqual(presetWorldgen.inlandLakeDensity, worldgen.inlandLakeDensity)
      && nearlyEqual(presetWorldgen.inlandLakeVariation, worldgen.inlandLakeVariation)
    );

    if (hasMatchingCore && hasMatchingComposer) {
      return preset.id;
    }
  }

  return null;
}

export function buildWorldgenRecipeFromWorldgen(
  worldgen: Required<WorldgenSettings>,
  options: BuildRecipeOptions = {},
): WorldgenRecipe {
  const presetId = options.presetId === undefined
    ? findMatchingWorldgenPreset(worldgen)
    : options.presetId;

  const passes: WorldgenRecipePass[] = [];
  if (presetId) {
    passes.push({
      id: "preset",
      options: { presetId },
    });
  }

  passes.push({
    id: "settings",
    options: worldgen,
  });

  const captureStages = options.captureStages ? uniqueStages(options.captureStages) : [];
  if (captureStages.length > 0) {
    passes.push({
      id: "capture",
      options: { captureStages },
    });
  }

  const rawRecipe = {
    version: WORLDGEN_RECIPE_VERSION,
    ...(options.name ? { name: options.name } : {}),
    ...(presetId ? { presetId } : {}),
    worldgen,
    passes,
  };

  const validation = normalizeWorldgenRecipe(rawRecipe);
  if (!validation.ok || !validation.recipe) {
    throw new Error("Generated worldgen recipe did not validate.");
  }

  return validation.recipe;
}

export function serializeWorldgenRecipe(recipe: WorldgenRecipe): string {
  return JSON.stringify(recipe, null, 2);
}

export function buildWorldgenRecipeTextFromWorldgen(
  worldgen: Required<WorldgenSettings>,
  options: BuildRecipeOptions = {},
): string {
  return serializeWorldgenRecipe(buildWorldgenRecipeFromWorldgen(worldgen, options));
}

export function getWorldgenRecipeCaptureStages(
  recipe: WorldgenRecipe,
): readonly WorldgenStageName[] {
  const capturePass = recipe.passes.find(
    (pass): pass is Extract<WorldgenRecipePass, { id: "capture" }> => pass.id === "capture",
  );
  return capturePass?.options.captureStages ?? [];
}

export function parseWorldgenRecipeText(text: string): WorldgenRecipeParseOutcome {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return {
      ok: false,
      issues: [
        {
          path: [],
          code: "invalid_json",
          message: "Recipe text must be valid JSON.",
        },
      ],
    };
  }

  const validation = normalizeWorldgenRecipe(parsed);
  if (!validation.ok || !validation.recipe) {
    return {
      ok: false,
      issues: validation.issues ?? [],
    };
  }

  return {
    ok: true,
    recipe: validation.recipe,
    canonicalText: serializeWorldgenRecipe(validation.recipe),
  };
}

export function loadSavedWorldgenGenerators(): WorldgenSavedGenerator[] {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(WORLDGEN_SAVED_GENERATORS_STORAGE_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw) as Partial<SavedGeneratorsStore>;
    if (!isPlainObject(parsed) || parsed.version !== 1 || !Array.isArray(parsed.entries)) {
      return [];
    }

    return parsed.entries.flatMap((entry): WorldgenSavedGenerator[] => {
      if (
        !isPlainObject(entry)
        || typeof entry.id !== "string"
        || typeof entry.name !== "string"
        || typeof entry.recipeText !== "string"
        || typeof entry.createdAt !== "string"
        || typeof entry.updatedAt !== "string"
      ) {
        return [];
      }

      const parsedRecipe = parseWorldgenRecipeText(entry.recipeText);
      if (!parsedRecipe.ok) {
        return [];
      }

      return [{
        id: entry.id,
        name: entry.name,
        recipeText: parsedRecipe.canonicalText,
        createdAt: entry.createdAt,
        updatedAt: entry.updatedAt,
      }];
    });
  } catch {
    return [];
  }
}

export function saveSavedWorldgenGenerators(entries: readonly WorldgenSavedGenerator[]): void {
  if (typeof window === "undefined") {
    return;
  }

  const store: SavedGeneratorsStore = {
    version: 1,
    entries,
  };

  window.localStorage.setItem(
    WORLDGEN_SAVED_GENERATORS_STORAGE_KEY,
    JSON.stringify(store),
  );
}

export function createSavedWorldgenGenerator(
  name: string,
  recipeText: string,
): WorldgenSavedGenerator {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    name,
    recipeText,
    createdAt: now,
    updatedAt: now,
  };
}

export function updateSavedWorldgenGeneratorName(
  generator: WorldgenSavedGenerator,
  name: string,
): WorldgenSavedGenerator {
  return {
    ...generator,
    name,
    updatedAt: new Date().toISOString(),
  };
}

export function duplicateSavedWorldgenGenerator(
  generator: WorldgenSavedGenerator,
): WorldgenSavedGenerator {
  return createSavedWorldgenGenerator(`${generator.name} Copy`, generator.recipeText);
}

export function getStageDescription(stage: WorldgenStageName): string {
  switch (stage) {
    case "landmass":
      return "Tectonics, coastlines, and raw landmass emergence.";
    case "climate":
      return "Temperature and moisture bands before rivers settle.";
    case "hydrology":
      return "River paths, lakes, sinks, and floodplain shaping.";
    case "assembly":
      return "Final terrain, features, resources, and spawn-ready map.";
  }
}
