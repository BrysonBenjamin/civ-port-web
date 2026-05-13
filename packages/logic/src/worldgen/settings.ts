import type { WorldgenSettings } from "@civ/types";

export const DEFAULT_WORLDGEN_SETTINGS: Required<WorldgenSettings> = {
  mapType: "pangaea",
  seed: 42,
  isWrapped: false,
  riverDensity: 1,
  mapSize: 48,
};

export function resolveWorldgenSettings(
  settings: WorldgenSettings = {},
): Required<WorldgenSettings> {
  return {
    mapType: settings.mapType ?? DEFAULT_WORLDGEN_SETTINGS.mapType,
    seed: settings.seed ?? DEFAULT_WORLDGEN_SETTINGS.seed,
    isWrapped: settings.isWrapped ?? DEFAULT_WORLDGEN_SETTINGS.isWrapped,
    riverDensity: settings.riverDensity ?? DEFAULT_WORLDGEN_SETTINGS.riverDensity,
    mapSize: settings.mapSize ?? DEFAULT_WORLDGEN_SETTINGS.mapSize,
  };
}
