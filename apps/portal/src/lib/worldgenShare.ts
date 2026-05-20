import { normalizeWorldgenRecipe } from "@civ/logic";
import type { WorldgenRecipe, WorldgenSettings } from "@civ/types";
import { clampWorldgenViewportHeight } from "./worldgenViewport";

export const WORLDGEN_SEARCH_UPDATED_EVENT = "civ:worldgen-search-updated";

interface BuildWorldgenUrlOptions {
  readonly baseUrl?: string;
  readonly pathname?: string;
  readonly recipe?: string;
  readonly renderProfile?: string;
}

interface WorldgenSearchParseResult {
  readonly settings: WorldgenSettings | null;
  readonly recipe: WorldgenRecipe | null;
  readonly renderProfile: string | null;
}

function formatRiverDensity(value: number): string {
  const normalized = Math.round(value * 1000) / 1000;
  return Number.isInteger(normalized) ? String(normalized) : `${normalized}`;
}

function encodeBase64Url(text: string): string {
  if (typeof window === "undefined" && typeof Buffer !== "undefined") {
    return Buffer.from(text, "utf8")
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/g, "");
  }

  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decodeBase64Url(text: string): string | null {
  try {
    if (typeof window === "undefined" && typeof Buffer !== "undefined") {
      const normalized = text.replace(/-/g, "+").replace(/_/g, "/");
      const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
      return Buffer.from(padded, "base64").toString("utf8");
    }

    const normalized = text.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

function parseRecipeFromSearch(params: URLSearchParams): WorldgenRecipe | null {
  const rawRecipe = params.get("recipe");
  if (!rawRecipe) {
    return null;
  }

  const decoded = decodeBase64Url(rawRecipe);
  if (!decoded) {
    return null;
  }

  try {
    const parsed = JSON.parse(decoded);
    const validation = normalizeWorldgenRecipe(parsed);
    return validation.ok && validation.recipe ? validation.recipe : null;
  } catch {
    return null;
  }
}

export function parseWorldgenSearch(search: string): WorldgenSearchParseResult {
  const params = new URLSearchParams(search);
  const recipe = parseRecipeFromSearch(params);
  const renderProfile = params.get("renderProfile");

  const seedParam = params.get("seed");
  const mapTypeParam = params.get("mapType");
  const wrappedParam = params.get("wrapped");
  const riverDensityParam = params.get("riverDensity");
  const mapSizeParam = params.get("mapSize");
  const seed = seedParam === null ? undefined : Number(seedParam);
  const riverDensity = riverDensityParam === null ? undefined : Number(riverDensityParam);
  const mapSizeParsed = mapSizeParam === null ? undefined : Number(mapSizeParam);
  const mapSize = mapSizeParsed !== undefined && Number.isInteger(mapSizeParsed) && Number.isFinite(mapSizeParsed)
    ? clampWorldgenViewportHeight(mapSizeParsed)
    : undefined;
  const mapType = mapTypeParam === "pangaea" || mapTypeParam === "continents" || mapTypeParam === "small-continents" || mapTypeParam === "archipelago"
    ? mapTypeParam
    : undefined;
  const isWrapped = wrappedParam === "1"
    ? true
    : wrappedParam === null
      ? undefined
      : false;

  if (recipe) {
    return {
      recipe,
      renderProfile,
      settings: {
        ...recipe.worldgen,
        ...(mapType ? { mapType } : {}),
        ...(seed !== undefined && Number.isInteger(seed) && Number.isFinite(seed) ? { seed } : {}),
        ...(isWrapped !== undefined ? { isWrapped } : {}),
        ...(riverDensity !== undefined && Number.isFinite(riverDensity) && riverDensity > 0 ? { riverDensity } : {}),
        ...(mapSize !== undefined ? { mapSize } : {}),
      },
    };
  }

  if (seedParam !== null && (!Number.isInteger(seed) || !Number.isFinite(seed))) {
    return {
      recipe: null,
      renderProfile,
      settings: mapType ? { mapType } : null,
    };
  }

  if (
    riverDensityParam !== null
    && (typeof riverDensity !== "number" || !Number.isFinite(riverDensity) || riverDensity <= 0)
  ) {
    return {
      recipe: null,
      renderProfile,
      settings: {
        ...(mapType ? { mapType } : {}),
        ...(seed !== undefined ? { seed } : {}),
      },
    };
  }

  if (seed === undefined && mapType === undefined && isWrapped === undefined && riverDensity === undefined && mapSize === undefined) {
    return {
      recipe: null,
      renderProfile,
      settings: null,
    };
  }

  return {
    recipe: null,
    renderProfile,
    settings: {
      ...(mapType ? { mapType } : {}),
      ...(seed !== undefined ? { seed } : {}),
      ...(isWrapped !== undefined ? { isWrapped } : {}),
      ...(riverDensity !== undefined ? { riverDensity } : {}),
      ...(mapSize !== undefined ? { mapSize } : {}),
    },
  };
}

export function parseWorldgenSettingsFromSearch(search: string): WorldgenSettings | null {
  return parseWorldgenSearch(search).settings;
}

export function buildWorldgenSearchParams(
  worldgen: Required<WorldgenSettings>,
  options: BuildWorldgenUrlOptions = {},
): URLSearchParams {
  const params = new URLSearchParams();
  params.set("v", "1");
  params.set("mapType", worldgen.mapType);
  params.set("seed", String(worldgen.seed));
  params.set("riverDensity", formatRiverDensity(worldgen.riverDensity));
  params.set("mapSize", String(worldgen.mapSize));
  params.set("wrapped", worldgen.isWrapped ? "1" : "0");

  if (options.recipe) {
    params.set("recipe", encodeBase64Url(options.recipe));
  }

  if (options.renderProfile) {
    params.set("renderProfile", options.renderProfile);
  }

  return params;
}

export function buildWorldgenShareUrl(
  worldgen: Required<WorldgenSettings>,
  options: BuildWorldgenUrlOptions = {},
): string {
  const baseUrl = options.baseUrl ?? "http://localhost:3000";
  const pathname = options.pathname ?? "/play";
  const query = buildWorldgenSearchParams(worldgen, options).toString();
  return `${baseUrl.replace(/\/$/, "")}${pathname}${query ? `?${query}` : ""}`;
}

export function encodeWorldgenRecipeForUrl(recipeText: string): string {
  return encodeBase64Url(recipeText);
}

export function decodeWorldgenRecipeFromUrl(encodedRecipe: string): string | null {
  return decodeBase64Url(encodedRecipe);
}
