import type { WorldgenSettings } from "@civ/types";

export const WORLDGEN_PLAY_MIN_HEIGHT = 16;
export const WORLDGEN_PLAY_MAX_HEIGHT = 66;
export const WORLDGEN_PLAY_ASPECT_RATIO = 16 / 10;

export interface WorldgenViewportDimensions {
  readonly width: number;
  readonly height: number;
}

export function clampWorldgenViewportHeight(value: number): number {
  return Math.max(WORLDGEN_PLAY_MIN_HEIGHT, Math.min(WORLDGEN_PLAY_MAX_HEIGHT, Math.round(value)));
}

export function deriveWorldgenViewportDimensions(mapSize: number): WorldgenViewportDimensions {
  const height = clampWorldgenViewportHeight(mapSize);
  return {
    width: Math.round(height * WORLDGEN_PLAY_ASPECT_RATIO),
    height,
  };
}

export function normalizeWorldgenViewportSettings(
  worldgen: Required<WorldgenSettings>,
): Required<WorldgenSettings> {
  return {
    ...worldgen,
    mapSize: clampWorldgenViewportHeight(worldgen.mapSize),
  };
}
