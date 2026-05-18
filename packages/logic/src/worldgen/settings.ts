import type { WorldgenSettings } from "@civ/types";

export const DEFAULT_WORLDGEN_SETTINGS: Required<WorldgenSettings> = {
  mapType: "pangaea",
  secondaryMapType: "pangaea",
  seed: 42,
  isWrapped: false,
  riverDensity: 1,
  mapSize: 48,
  landmassBlendMode: "none",
  landmassBlendStrength: 0,
  equatorThickness: 1,
  rainforestDensity: 1,
  tropicalRainforestBias: 1,
  tectonicPlateDensity: 1,
  mountainUpliftFalloff: 1,
  inlandLakeDensity: 1,
  inlandLakeVariation: 0,
  zones: [],
};

function clampSetting(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function clampUnit(value: number): number {
  return clampSetting(value, 0, 1);
}

export function shapeLatitudeForClimate(
  latitude: number,
  equatorThickness: number,
): number {
  return Math.pow(clampUnit(latitude), clampSetting(equatorThickness, 0.55, 2.2));
}

export function resolveWorldgenSettings(
  settings: WorldgenSettings = {},
): Required<WorldgenSettings> {
  const mapType = settings.mapType ?? DEFAULT_WORLDGEN_SETTINGS.mapType;

  return {
    mapType,
    secondaryMapType: settings.secondaryMapType ?? mapType,
    seed: settings.seed ?? DEFAULT_WORLDGEN_SETTINGS.seed,
    isWrapped: settings.isWrapped ?? DEFAULT_WORLDGEN_SETTINGS.isWrapped,
    riverDensity: clampSetting(
      settings.riverDensity ?? DEFAULT_WORLDGEN_SETTINGS.riverDensity,
      0.2,
      3,
    ),
    mapSize: Math.max(1, Math.floor(settings.mapSize ?? DEFAULT_WORLDGEN_SETTINGS.mapSize)),
    landmassBlendMode: settings.landmassBlendMode ?? DEFAULT_WORLDGEN_SETTINGS.landmassBlendMode,
    landmassBlendStrength: clampUnit(
      settings.landmassBlendStrength ?? DEFAULT_WORLDGEN_SETTINGS.landmassBlendStrength,
    ),
    equatorThickness: clampSetting(
      settings.equatorThickness ?? DEFAULT_WORLDGEN_SETTINGS.equatorThickness,
      0.55,
      2.2,
    ),
    rainforestDensity: clampSetting(
      settings.rainforestDensity ?? DEFAULT_WORLDGEN_SETTINGS.rainforestDensity,
      0.35,
      1.85,
    ),
    tropicalRainforestBias: clampSetting(
      settings.tropicalRainforestBias ?? DEFAULT_WORLDGEN_SETTINGS.tropicalRainforestBias,
      0,
      2,
    ),
    tectonicPlateDensity: clampSetting(
      settings.tectonicPlateDensity ?? DEFAULT_WORLDGEN_SETTINGS.tectonicPlateDensity,
      0.45,
      2.5,
    ),
    mountainUpliftFalloff: clampSetting(
      settings.mountainUpliftFalloff ?? DEFAULT_WORLDGEN_SETTINGS.mountainUpliftFalloff,
      0.8,
      3.5,
    ),
    inlandLakeDensity: clampSetting(
      settings.inlandLakeDensity ?? DEFAULT_WORLDGEN_SETTINGS.inlandLakeDensity,
      0.3,
      2.2,
    ),
    inlandLakeVariation: clampSetting(
      settings.inlandLakeVariation ?? DEFAULT_WORLDGEN_SETTINGS.inlandLakeVariation,
      0,
      1.8,
    ),
    zones: settings.zones ?? DEFAULT_WORLDGEN_SETTINGS.zones,
  };
}
