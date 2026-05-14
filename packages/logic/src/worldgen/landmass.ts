import { createWorldgenSubstream } from "./random";
import { createPerlinNoise2D, fractalNoise2D, clampUnit, falloff } from "@civ/math";
import type { MapGenerationType, WorldgenSettings } from "@civ/types";

export interface Plate {
  readonly x: number;
  readonly y: number;
  readonly radiusX: number;
  readonly radiusY: number;
  readonly lift: number;
}

export const PLATE_TYPE_CONFIG = {
  continents: { minPlates: 3, maxPlates: 9, tilesPerPlateUnit: 7.5, plateScale: 1.0 },
  "small-continents": { minPlates: 4, maxPlates: 14, tilesPerPlateUnit: 4.5, plateScale: 0.6 },
} as const;

function smoothstep(min: number, max: number, value: number): number {
  if (min === max) return value < min ? 0 : 1;
  const t = Math.max(0, Math.min(1, (value - min) / (max - min)));
  return t * t * (3 - (2 * t));
}

function normalizeAxis(value: number, max: number): number {
  if (max <= 1) return 0;
  return ((value / (max - 1)) * 2) - 1;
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

  const rand = createWorldgenSubstream(seed, "landmass:plates");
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

export function deriveSecondaryEffectiveArea(options: Required<WorldgenSettings>): number {
  switch (options.landmassBlendMode) {
    case "none": return 0;
    case "west-east":
    case "north-south":
    case "quadrants": return 0.5 * options.landmassBlendStrength;
    default: return 0.5;
  }
}

export function resolveLandmassBlendWeight(
  column: number,
  row: number,
  width: number,
  height: number,
  options: Required<WorldgenSettings>,
): number {
  if (
    options.landmassBlendMode === "none"
    || options.landmassBlendStrength <= 0
    || options.secondaryMapType === options.mapType
  ) {
    return 0;
  }

  const x = width <= 1 ? 0.5 : column / Math.max(width - 1, 1);
  const y = height <= 1 ? 0.5 : row / Math.max(height - 1, 1);

  if (options.landmassBlendMode === "west-east") {
    return smoothstep(0.18, 0.82, x) * options.landmassBlendStrength;
  }

  if (options.landmassBlendMode === "north-south") {
    return smoothstep(0.18, 0.82, y) * options.landmassBlendStrength;
  }

  const horizontal = smoothstep(0.22, 0.78, x);
  const vertical = smoothstep(0.22, 0.78, y);
  const quadrantMix = (horizontal * (1 - vertical)) + ((1 - horizontal) * vertical);
  return quadrantMix * options.landmassBlendStrength;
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
  const x = normalizeAxis(q, width);
  const y = normalizeAxis(r, height);
  const macro = fractalNoise2D(macroNoise, q + 11.7, r - 8.9, {
    octaves: 4,
    frequency: 0.065,
    lacunarity: 2.1,
    gain: 0.56,
  });

  if (mapType === "pangaea") {
    const radialMask = falloff(Math.hypot(x, y) / 1.28);
    return {
      heightValue: clampUnit((radialMask * 0.82) + (macro * 0.42) - 0.08),
      tectonicPressure: clampUnit((macro - 0.45) * 1.25),
    };
  }

  if (mapType === "archipelago") {
    // High-frequency scatter noise — re-sample the same noise at a different offset/frequency
    const scatter = fractalNoise2D(macroNoise, q - 53.4, r + 37.2, {
      octaves: 3,
      frequency: 0.22,
      lacunarity: 2.3,
      gain: 0.55,
    });
    // Blend medium-frequency macro with high-frequency scatter, bias downward for ~27% land
    const combined = (macro * 0.65) + (scatter * 0.35);
    return {
      heightValue: clampUnit((combined * 0.88) - 0.28),
      tectonicPressure: 0,
    };
  }

  // "continents" and "small-continents" both use the plate field.
  // Plate size/count differ: small-continents gets smaller plates from buildContinentalPlates.
  const plateField = samplePlateField(x, y, plates, mountainUpliftFalloff);
  const upliftExponent = 0.95 + ((mountainUpliftFalloff - 1) * 0.35);
  const clusteredLift = clampUnit(
    plates.reduce((sum, plate) => {
      const dx = (x - plate.x) / (plate.radiusX * 0.98);
      const dy = (y - plate.y) / (plate.radiusY * 1.04);
      const distance = Math.hypot(dx, dy);
      return sum + (Math.pow(clampUnit(1 - distance), upliftExponent) * plate.lift);
    }, 0) / 1.45,
  );

  if (mapType === "small-continents") {
    // Island scatter: high-frequency pass of the same noise at a different coordinate offset
    const islandNoise = fractalNoise2D(macroNoise, q - 33.6, r + 28.4, {
      octaves: 3,
      frequency: 0.20,
      lacunarity: 2.2,
      gain: 0.52,
    });
    // 80% continental formula + 20% island scatter to produce coastal island fringing
    return {
      heightValue: clampUnit((clusteredLift * 1.38) + (macro * 0.22) + (islandNoise * 0.20) - 0.04),
      tectonicPressure: plateField.pressure,
    };
  }

  return {
    heightValue: clampUnit((clusteredLift * 1.72) + (macro * 0.28) - 0.02),
    tectonicPressure: plateField.pressure,
  };
}
