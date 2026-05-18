import { createPerlinNoise2D, fractalNoise2D, clampUnit, falloff } from "@civ/math";
import type { MapGenerationType } from "@civ/types";
import { createWorldgenSubstream } from "./random";
import { WORLDGEN_SUBSTREAM } from "./substreams";

export interface Plate {
  readonly x: number;
  readonly y: number;
  readonly radiusX: number;
  readonly radiusY: number;
  readonly lift: number;
}

interface NoiseFieldProfile {
  readonly offsetQ: number;
  readonly offsetR: number;
  readonly octaves: number;
  readonly frequency: number;
  readonly lacunarity: number;
  readonly gain: number;
}

interface BaseLandmassProfile {
  readonly mapType: MapGenerationType;
  readonly macro: NoiseFieldProfile;
}

interface RadialLandmassProfile extends BaseLandmassProfile {
  readonly kind: "radial";
  readonly radialDivisor: number;
  readonly heightScale: number;
  readonly macroWeight: number;
  readonly heightBias: number;
  readonly tectonicThreshold: number;
  readonly tectonicScale: number;
}

interface ScatterLandmassProfile extends BaseLandmassProfile {
  readonly kind: "scatter";
  readonly scatter: NoiseFieldProfile;
  readonly macroWeight: number;
  readonly scatterWeight: number;
  readonly scatterExponent: number;
  readonly scatterThreshold?: number;
  readonly scatterGain?: number;
  readonly heightBias: number;
}

interface PlateLandmassProfile extends BaseLandmassProfile {
  readonly kind: "plate";
  readonly upliftScale: number;
  readonly macroWeight: number;
  readonly heightBias: number;
  readonly scatter?: {
    readonly field: NoiseFieldProfile;
    readonly weight: number;
  };
}

export type LandmassProfile =
  | RadialLandmassProfile
  | ScatterLandmassProfile
  | PlateLandmassProfile;

const BASE_MACRO_FIELD: NoiseFieldProfile = {
  offsetQ: 11.7,
  offsetR: -8.9,
  octaves: 4,
  frequency: 0.065,
  lacunarity: 2.1,
  gain: 0.56,
};

export const PLATE_TYPE_CONFIG = {
  continents: { minPlates: 3, maxPlates: 9, tilesPerPlateUnit: 7.5, plateScale: 1.0 },
  "small-continents": { minPlates: 4, maxPlates: 14, tilesPerPlateUnit: 4.5, plateScale: 0.6 },
} as const;

export const LANDMASS_PROFILES: Record<MapGenerationType, LandmassProfile> = {
  pangaea: {
    kind: "radial",
    mapType: "pangaea",
    macro: BASE_MACRO_FIELD,
    radialDivisor: 1.28,
    heightScale: 0.82,
    macroWeight: 0.42,
    heightBias: -0.08,
    tectonicThreshold: 0.45,
    tectonicScale: 1.25,
  },
  continents: {
    kind: "plate",
    mapType: "continents",
    macro: BASE_MACRO_FIELD,
    upliftScale: 1.72,
    macroWeight: 0.28,
    heightBias: -0.02,
  },
  "small-continents": {
    kind: "plate",
    mapType: "small-continents",
    macro: BASE_MACRO_FIELD,
    upliftScale: 1.58,
    macroWeight: 0.32,
    heightBias: -0.01,
    scatter: {
      field: {
        offsetQ: -33.6,
        offsetR: 28.4,
        octaves: 3,
        frequency: 0.2,
        lacunarity: 2.2,
        gain: 0.52,
      },
      weight: 0.22,
    },
  },
  archipelago: {
    kind: "scatter",
    mapType: "archipelago",
    macro: BASE_MACRO_FIELD,
    scatter: {
      offsetQ: -53.4,
      offsetR: 37.2,
      octaves: 4,
      frequency: 0.23,
      lacunarity: 2.35,
      gain: 0.54,
    },
    macroWeight: 0.18,
    scatterWeight: 0.94,
    scatterExponent: 1.15,
    scatterThreshold: 0.32,
    scatterGain: 1.9,
    heightBias: -0.02,
  },
};

function normalizeAxis(value: number, max: number): number {
  if (max <= 1) return 0;
  return ((value / (max - 1)) * 2) - 1;
}

function sampleNoiseField(
  noise: ReturnType<typeof createPerlinNoise2D>,
  q: number,
  r: number,
  profile: NoiseFieldProfile,
): number {
  return fractalNoise2D(noise, q + profile.offsetQ, r + profile.offsetR, {
    octaves: profile.octaves,
    frequency: profile.frequency,
    lacunarity: profile.lacunarity,
    gain: profile.gain,
  });
}

function samplePlateField(
  x: number,
  y: number,
  plates: readonly Plate[],
  upliftFalloff: number,
): { lift: number; pressure: number } {
  let nearest = Number.POSITIVE_INFINITY;
  let secondNearest = Number.POSITIVE_INFINITY;
  let closestPlate: Plate | null = null;

  for (const plate of plates) {
    const dx = (x - plate.x) / plate.radiusX;
    const dy = (y - plate.y) / plate.radiusY;
    const distance = Math.hypot(dx, dy);

    if (distance < nearest) {
      secondNearest = nearest;
      nearest = distance;
      closestPlate = plate;
    } else if (distance < secondNearest) {
      secondNearest = distance;
    }
  }

  const lift = closestPlate
    ? clampUnit((1 - Math.min(nearest, 1.35)) * closestPlate.lift)
    : 0;
  const boundaryGap = Math.abs(secondNearest - nearest);
  const collisionBand = clampUnit(1 - Math.min(boundaryGap * 3.2, 1));
  const pressure = Math.pow(
    clampUnit(collisionBand * clampUnit(1.1 - nearest)),
    upliftFalloff,
  );

  return { lift, pressure };
}

function sampleClusteredPlateLift(
  x: number,
  y: number,
  plates: readonly Plate[],
  upliftFalloff: number,
): number {
  const upliftExponent = 0.95 + ((upliftFalloff - 1) * 0.35);
  return clampUnit(
    plates.reduce((sum, plate) => {
      const dx = (x - plate.x) / (plate.radiusX * 0.98);
      const dy = (y - plate.y) / (plate.radiusY * 1.04);
      const distance = Math.hypot(dx, dy);
      return sum + (Math.pow(clampUnit(1 - distance), upliftExponent) * plate.lift);
    }, 0) / 1.45,
  );
}

function composeRadialLandmass(
  profile: RadialLandmassProfile,
  x: number,
  y: number,
  macro: number,
): { heightValue: number; tectonicPressure: number } {
  const radialMask = falloff(Math.hypot(x, y) / profile.radialDivisor);
  return {
    heightValue: clampUnit(
      (radialMask * profile.heightScale)
      + (macro * profile.macroWeight)
      + profile.heightBias,
    ),
    tectonicPressure: clampUnit((macro - profile.tectonicThreshold) * profile.tectonicScale),
  };
}

function composeScatterLandmass(
  profile: ScatterLandmassProfile,
  macroNoise: ReturnType<typeof createPerlinNoise2D>,
  q: number,
  r: number,
  macro: number,
): { heightValue: number; tectonicPressure: number } {
  const scatter = sampleNoiseField(macroNoise, q, r, profile.scatter);
  const shapedScatter = profile.scatterThreshold !== undefined || profile.scatterGain !== undefined
    ? clampUnit((scatter - (profile.scatterThreshold ?? 0)) * (profile.scatterGain ?? 1))
    : scatter;
  return {
    heightValue: clampUnit(
      (macro * profile.macroWeight)
      + (Math.pow(shapedScatter, profile.scatterExponent) * profile.scatterWeight)
      + profile.heightBias,
    ),
    tectonicPressure: 0,
  };
}

function composePlateLandmass(
  profile: PlateLandmassProfile,
  macroNoise: ReturnType<typeof createPerlinNoise2D>,
  plates: readonly Plate[],
  q: number,
  r: number,
  x: number,
  y: number,
  macro: number,
  upliftFalloff: number,
): { heightValue: number; tectonicPressure: number } {
  const plateField = samplePlateField(x, y, plates, upliftFalloff);
  const clusteredLift = sampleClusteredPlateLift(x, y, plates, upliftFalloff);
  const scatterContribution = profile.scatter
    ? sampleNoiseField(macroNoise, q, r, profile.scatter.field) * profile.scatter.weight
    : 0;

  return {
    heightValue: clampUnit(
      (clusteredLift * profile.upliftScale)
      + (macro * profile.macroWeight)
      + scatterContribution
      + profile.heightBias,
    ),
    tectonicPressure: plateField.pressure,
  };
}

export function resolveLandmassProfile(mapType: MapGenerationType): LandmassProfile {
  return LANDMASS_PROFILES[mapType];
}

export function isPlateDrivenMapType(mapType: MapGenerationType): boolean {
  return resolveLandmassProfile(mapType).kind === "plate";
}

export function sampleMacroField(
  q: number,
  r: number,
  macroNoise: ReturnType<typeof createPerlinNoise2D>,
  mapType: MapGenerationType,
): number {
  return sampleNoiseField(macroNoise, q, r, resolveLandmassProfile(mapType).macro);
}

export function sampleIslandScatterField(
  q: number,
  r: number,
  macroNoise: ReturnType<typeof createPerlinNoise2D>,
  mapType: Extract<MapGenerationType, "archipelago" | "small-continents">,
): number {
  const profile = resolveLandmassProfile(mapType);
  if (profile.kind === "scatter") {
    return sampleNoiseField(macroNoise, q, r, profile.scatter);
  }

  if (profile.kind === "plate" && profile.scatter) {
    return sampleNoiseField(macroNoise, q, r, profile.scatter.field);
  }

  return 0;
}

export function buildContinentalPlates(
  seed: number,
  width: number,
  height: number,
  plateDensity: number,
  mapType: MapGenerationType,
  effectiveAreaFraction = 1.0,
): Plate[] {
  const cfg = PLATE_TYPE_CONFIG[mapType as keyof typeof PLATE_TYPE_CONFIG] ?? PLATE_TYPE_CONFIG.continents;
  const { minPlates, maxPlates, tilesPerPlateUnit, plateScale } = cfg;

  const rand = createWorldgenSubstream(seed, WORLDGEN_SUBSTREAM.LANDMASS_PLATES);
  const effectiveGeomMean = Math.sqrt(width * height * Math.max(0.01, effectiveAreaFraction));
  const plateCount = Math.max(
    minPlates,
    Math.min(maxPlates, Math.round((effectiveGeomMean / tilesPerPlateUnit) * plateDensity)),
  );

  const anchors: Plate[] = [
    { x: -0.58, y: -0.56, radiusX: 0.32 * plateScale, radiusY: 0.52 * plateScale, lift: 0.96 },
    { x: 0.46, y: -0.08, radiusX: 0.3 * plateScale, radiusY: 0.48 * plateScale, lift: 0.92 },
    { x: -0.24, y: 0.14, radiusX: 0.34 * plateScale, radiusY: 0.56 * plateScale, lift: 0.9 },
    { x: 0.42, y: 0.62, radiusX: 0.3 * plateScale, radiusY: 0.5 * plateScale, lift: 0.94 },
  ];
  const basePlates = anchors
    .slice()
    .sort(() => rand() - 0.5)
    .slice(0, Math.min(anchors.length, plateCount))
    .map((anchor) => ({
      x: anchor.x + ((rand() - 0.5) * 0.16),
      y: anchor.y + ((rand() - 0.5) * 0.18),
      radiusX: anchor.radiusX + ((rand() - 0.5) * 0.06 * plateScale),
      radiusY: anchor.radiusY + ((rand() - 0.5) * 0.08 * plateScale),
      lift: anchor.lift + ((rand() - 0.5) * 0.08),
    }));

  while (basePlates.length < plateCount) {
    const edgeBias = rand();
    basePlates.push({
      x: edgeBias < 0.5 ? -0.62 + (rand() * 1.24) : -0.24 + ((rand() - 0.5) * 0.88),
      y: -0.7 + (rand() * 1.4),
      radiusX: (0.2 + (rand() * 0.08)) * plateScale,
      radiusY: (0.34 + (rand() * 0.14)) * plateScale,
      lift: 0.78 + (rand() * 0.12),
    });
  }

  return basePlates;
}

export function sampleLandmassField(
  q: number,
  r: number,
  width: number,
  height: number,
  mapType: MapGenerationType,
  macroNoise: ReturnType<typeof createPerlinNoise2D>,
  plates: readonly Plate[],
  mountainUpliftFalloff: number,
): { heightValue: number; tectonicPressure: number } {
  const profile = resolveLandmassProfile(mapType);
  const x = normalizeAxis(q, width);
  const y = normalizeAxis(r, height);
  const macro = sampleMacroField(q, r, macroNoise, mapType);

  switch (profile.kind) {
    case "radial":
      return composeRadialLandmass(profile, x, y, macro);

    case "scatter":
      return composeScatterLandmass(profile, macroNoise, q, r, macro);

    case "plate":
      return composePlateLandmass(
        profile,
        macroNoise,
        plates,
        q,
        r,
        x,
        y,
        macro,
        mountainUpliftFalloff,
      );
  }
}
