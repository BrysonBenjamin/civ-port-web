import { createPerlinNoise2D } from "@civ/math";
import type {
  MapGenerationType,
  WorldgenBlendMode,
  WorldgenZone,
  WorldgenZoneWeightDescriptor,
  WorldgenSettings,
} from "@civ/types";
import {
  type Plate,
  buildContinentalPlates,
  isPlateDrivenMapType,
} from "./landmass";
import { deriveWorldgenSubstreamSeed } from "./random";
import { getWorldgenZoneSubstream, WORLDGEN_SUBSTREAM } from "./substreams";

function smoothstep(min: number, max: number, value: number): number {
  if (min === max) return value < min ? 0 : 1;
  const t = Math.max(0, Math.min(1, (value - min) / (max - min)));
  return t * t * (3 - (2 * t));
}

function nearlyEqual(left: number, right: number): boolean {
  return Math.abs(left - right) < 0.001;
}

export interface WorldgenCompositionPlan {
  readonly source: "legacy" | "zones";
  readonly kind: "single" | "legacy-blend" | "zones";
  readonly zones: readonly WorldgenZone[];
  readonly legacyBlendMode?: Exclude<WorldgenBlendMode, "none">;
  readonly legacyBlendStrength?: number;
}

export interface ResolvedWorldgenZone {
  readonly mapType: MapGenerationType;
  readonly weight: WorldgenZoneWeightDescriptor;
  readonly seed: number;
  readonly macroNoise: ReturnType<typeof createPerlinNoise2D>;
  readonly plates: readonly Plate[];
  readonly effectiveArea: number;
}

export interface ResolvedWorldgenComposition {
  readonly source: "legacy" | "zones";
  readonly kind: "single" | "legacy-blend" | "zones";
  readonly zones: readonly ResolvedWorldgenZone[];
  readonly legacyBlendMode?: Exclude<WorldgenBlendMode, "none">;
  readonly legacyBlendStrength?: number;
}

function hasActiveLegacyBlend(settings: Required<WorldgenSettings>): boolean {
  return (
    settings.landmassBlendMode !== "none"
    && settings.landmassBlendStrength > 0
    && settings.secondaryMapType !== settings.mapType
  );
}

export function hasExplicitWorldgenZones(
  settings: Pick<Required<WorldgenSettings>, "zones">,
): boolean {
  return settings.zones.length > 0;
}

export function evaluateZoneWeight(
  descriptor: WorldgenZoneWeightDescriptor,
  x: number,
  y: number,
): number {
  switch (descriptor.type) {
    case "fill":
      return 1.0;

    case "gradient": {
      const softness = descriptor.edgeSoftness ?? 0.18;
      const v = descriptor.axis === "x" ? x : y;
      return descriptor.direction === "positive"
        ? smoothstep(softness, 1 - softness, v)
        : smoothstep(1 - softness, softness, v);
    }

    case "band": {
      const softness = descriptor.edgeSoftness ?? 0.05;
      const v = descriptor.axis === "x" ? x : y;
      return (
        smoothstep(descriptor.from - softness, descriptor.from + softness, v) *
        (1 - smoothstep(descriptor.to - softness, descriptor.to + softness, v))
      );
    }

    case "radial": {
      const dist = Math.hypot(x - descriptor.cx, y - descriptor.cy);
      return smoothstep(descriptor.outerRadius, descriptor.innerRadius, dist);
    }

    case "diagonal": {
      const angleRad = (descriptor.angleDeg * Math.PI) / 180;
      const cos = Math.cos(angleRad);
      const sin = Math.sin(angleRad);
      const midpoint = descriptor.midpoint ?? 0.5;
      const halfWidth = (descriptor.width ?? 0.5) / 2;
      const softness = descriptor.edgeSoftness ?? 0.05;
      const proj = (x - 0.5) * cos + (y - 0.5) * sin + midpoint;
      const lo = midpoint - halfWidth;
      const hi = midpoint + halfWidth;
      return (
        smoothstep(lo - softness, lo + softness, proj) *
        (1 - smoothstep(hi - softness, hi + softness, proj))
      );
    }

    default:
      return 0;
  }
}

export function estimateZoneEffectiveArea(descriptor: WorldgenZoneWeightDescriptor): number {
  switch (descriptor.type) {
    case "fill":
      return 1.0;
    case "gradient":
      return 0.5;
    case "band":
      return Math.min(1.0, Math.max(0.01, descriptor.to - descriptor.from));
    case "radial":
      return Math.min(1.0, Math.PI * descriptor.outerRadius * descriptor.outerRadius);
    case "diagonal": {
      const width = descriptor.width ?? 0.5;
      const angleRad = (descriptor.angleDeg * Math.PI) / 180;
      return Math.min(1.0, Math.max(0.01, width * Math.abs(Math.cos(angleRad))));
    }
    default:
      return 0.5;
  }
}

export function legacySettingsToZones(settings: Required<WorldgenSettings>): readonly WorldgenZone[] {
  const { mapType, secondaryMapType, landmassBlendMode, landmassBlendStrength } = settings;

  if (!hasActiveLegacyBlend(settings)) {
    return [{ mapType, weight: { type: "fill" } }];
  }

  const softness = 0.18;

  if (landmassBlendMode === "west-east") {
    return [
      { mapType, weight: { type: "gradient", axis: "x", direction: "negative", edgeSoftness: softness } },
      {
        mapType: secondaryMapType,
        weight: { type: "gradient", axis: "x", direction: "positive", edgeSoftness: softness },
      },
    ];
  }

  if (landmassBlendMode === "north-south") {
    return [
      { mapType, weight: { type: "gradient", axis: "y", direction: "negative", edgeSoftness: softness } },
      {
        mapType: secondaryMapType,
        weight: { type: "gradient", axis: "y", direction: "positive", edgeSoftness: softness },
      },
    ];
  }

  if (landmassBlendMode === "quadrants") {
    return [
      { mapType, weight: { type: "fill" } },
      {
        mapType: secondaryMapType,
        weight: { type: "diagonal", angleDeg: 45, midpoint: 0.5, width: 0.48, edgeSoftness: 0.06 },
      },
      {
        mapType: secondaryMapType,
        weight: { type: "diagonal", angleDeg: 135, midpoint: 0.5, width: 0.48, edgeSoftness: 0.06 },
      },
    ];
  }

  return landmassBlendStrength <= 0
    ? [{ mapType, weight: { type: "fill" } }]
    : [
        { mapType, weight: { type: "fill" } },
        { mapType: secondaryMapType, weight: { type: "fill" } },
      ];
}

function estimateLegacySecondaryEffectiveArea(settings: Required<WorldgenSettings>): number {
  switch (settings.landmassBlendMode) {
    case "none":
      return 0;
    case "west-east":
    case "north-south":
    case "quadrants":
      return 0.5 * settings.landmassBlendStrength;
    default:
      return 0.5;
  }
}

function resolveZoneSeed(
  baseSeed: number,
  source: "legacy" | "zones",
  kind: WorldgenCompositionPlan["kind"],
  index: number,
): number {
  if (source === "zones") {
    return deriveWorldgenSubstreamSeed(baseSeed, getWorldgenZoneSubstream(index));
  }

  if (kind === "legacy-blend" && index === 1) {
    return deriveWorldgenSubstreamSeed(baseSeed, WORLDGEN_SUBSTREAM.LANDMASS_SECONDARY);
  }

  return baseSeed;
}

function resolveZoneMacroNoiseSeed(
  baseSeed: number,
  source: "legacy" | "zones",
  kind: WorldgenCompositionPlan["kind"],
  zoneSeed: number,
  index: number,
): number {
  if (source === "zones") {
    return deriveWorldgenSubstreamSeed(zoneSeed, WORLDGEN_SUBSTREAM.LANDMASS_MACRO);
  }

  if (kind === "legacy-blend" && index === 1) {
    return deriveWorldgenSubstreamSeed(baseSeed, WORLDGEN_SUBSTREAM.LANDMASS_MACRO_SECONDARY);
  }

  return deriveWorldgenSubstreamSeed(baseSeed, WORLDGEN_SUBSTREAM.LANDMASS_MACRO);
}

function resolveZoneEffectiveArea(
  settings: Required<WorldgenSettings>,
  kind: WorldgenCompositionPlan["kind"],
  zone: WorldgenZone,
  index: number,
): number {
  if (kind === "zones") {
    return estimateZoneEffectiveArea(zone.weight);
  }

  if (kind === "legacy-blend" && index === 1) {
    return estimateLegacySecondaryEffectiveArea(settings);
  }

  return 1.0;
}

function resolveZoneDefinition(
  zone: WorldgenZone,
  zoneSeed: number,
  macroNoiseSeed: number,
  width: number,
  height: number,
  settings: Required<WorldgenSettings>,
  effectiveArea: number,
): ResolvedWorldgenZone {
  const macroNoise = createPerlinNoise2D(macroNoiseSeed);
  const plates = isPlateDrivenMapType(zone.mapType)
    ? buildContinentalPlates(
        zoneSeed,
        width,
        height,
        settings.tectonicPlateDensity,
        zone.mapType,
        effectiveArea,
      )
    : [];

  return {
    mapType: zone.mapType,
    weight: zone.weight,
    seed: zoneSeed,
    macroNoise,
    plates,
    effectiveArea,
  };
}

function compareZoneWeightDescriptors(
  left: WorldgenZoneWeightDescriptor,
  right: WorldgenZoneWeightDescriptor,
): boolean {
  if (left.type !== right.type) {
    return false;
  }

  switch (left.type) {
    case "fill":
      return true;

    case "gradient":
      return (
        right.type === "gradient"
        && left.axis === right.axis
        && left.direction === right.direction
        && nearlyEqual(left.edgeSoftness ?? 0.18, right.edgeSoftness ?? 0.18)
      );

    case "band":
      return (
        right.type === "band"
        && left.axis === right.axis
        && nearlyEqual(left.from, right.from)
        && nearlyEqual(left.to, right.to)
        && nearlyEqual(left.edgeSoftness ?? 0.05, right.edgeSoftness ?? 0.05)
      );

    case "radial":
      return (
        right.type === "radial"
        && nearlyEqual(left.cx, right.cx)
        && nearlyEqual(left.cy, right.cy)
        && nearlyEqual(left.innerRadius, right.innerRadius)
        && nearlyEqual(left.outerRadius, right.outerRadius)
      );

    case "diagonal":
      return (
        right.type === "diagonal"
        && nearlyEqual(left.angleDeg, right.angleDeg)
        && nearlyEqual(left.midpoint ?? 0.5, right.midpoint ?? 0.5)
        && nearlyEqual(left.width ?? 0.5, right.width ?? 0.5)
        && nearlyEqual(left.edgeSoftness ?? 0.05, right.edgeSoftness ?? 0.05)
      );
  }
}

function compareZoneArrays(
  left: readonly WorldgenZone[],
  right: readonly WorldgenZone[],
): boolean {
  if (left.length !== right.length) {
    return false;
  }

  return left.every((zone, index) => {
    const other = right[index];
    return Boolean(
      other
      && zone.mapType === other.mapType
      && compareZoneWeightDescriptors(zone.weight, other.weight),
    );
  });
}

function sampleLegacyBlendWeight(
  mode: Exclude<WorldgenBlendMode, "none">,
  strength: number,
  x: number,
  y: number,
): number {
  if (mode === "west-east") {
    return smoothstep(0.18, 0.82, x) * strength;
  }

  if (mode === "north-south") {
    return smoothstep(0.18, 0.82, y) * strength;
  }

  const horizontal = smoothstep(0.22, 0.78, x);
  const vertical = smoothstep(0.22, 0.78, y);
  const quadrantMix = (horizontal * (1 - vertical)) + ((1 - horizontal) * vertical);
  return quadrantMix * strength;
}

export function sampleZoneWeights(
  x: number,
  y: number,
  descriptors: readonly WorldgenZoneWeightDescriptor[],
): readonly number[] {
  const raw = descriptors.map((descriptor) => evaluateZoneWeight(descriptor, x, y));
  const total = raw.reduce((sum, weight) => sum + weight, 0);
  if (total <= 0) {
    return descriptors.map(() => 1 / descriptors.length);
  }
  return raw.map((weight) => weight / total);
}

export function resolveWorldgenCompositionPlan(
  settings: Required<WorldgenSettings>,
): WorldgenCompositionPlan {
  if (hasExplicitWorldgenZones(settings)) {
    return {
      source: "zones",
      kind: "zones",
      zones: settings.zones,
    };
  }

  if (hasActiveLegacyBlend(settings)) {
    return {
      source: "legacy",
      kind: "legacy-blend",
      zones: legacySettingsToZones(settings),
      legacyBlendMode: settings.landmassBlendMode as Exclude<WorldgenBlendMode, "none">,
      legacyBlendStrength: settings.landmassBlendStrength,
    };
  }

  return {
    source: "legacy",
    kind: "single",
    zones: [{ mapType: settings.mapType, weight: { type: "fill" } }],
  };
}

export function resolveWorldgenComposition(
  width: number,
  height: number,
  settings: Required<WorldgenSettings>,
): ResolvedWorldgenComposition {
  const plan = resolveWorldgenCompositionPlan(settings);
  const resolvedZones = plan.zones.map((zone, index) => {
    const zoneSeed = resolveZoneSeed(settings.seed, plan.source, plan.kind, index);
    const macroNoiseSeed = resolveZoneMacroNoiseSeed(
      settings.seed,
      plan.source,
      plan.kind,
      zoneSeed,
      index,
    );
    const effectiveArea = resolveZoneEffectiveArea(settings, plan.kind, zone, index);

    return resolveZoneDefinition(
      zone,
      zoneSeed,
      macroNoiseSeed,
      width,
      height,
      settings,
      effectiveArea,
    );
  });

  return {
    source: plan.source,
    kind: plan.kind,
    zones: resolvedZones,
    ...(plan.legacyBlendMode ? { legacyBlendMode: plan.legacyBlendMode } : {}),
    ...(plan.legacyBlendStrength !== undefined
      ? { legacyBlendStrength: plan.legacyBlendStrength }
      : {}),
  };
}

export function sampleResolvedWorldgenCompositionWeights(
  composition: ResolvedWorldgenComposition,
  x: number,
  y: number,
): readonly number[] {
  if (composition.kind === "legacy-blend") {
    const overlayWeight = sampleLegacyBlendWeight(
      composition.legacyBlendMode!,
      composition.legacyBlendStrength ?? 0,
      x,
      y,
    );
    return [1 - overlayWeight, overlayWeight];
  }

  return sampleZoneWeights(
    x,
    y,
    composition.zones.map((zone) => zone.weight),
  );
}

export function worldgenCompositionsEqual(
  left: Required<WorldgenSettings>,
  right: Required<WorldgenSettings>,
): boolean {
  const leftPlan = resolveWorldgenCompositionPlan(left);
  const rightPlan = resolveWorldgenCompositionPlan(right);

  if (leftPlan.kind === "legacy-blend" || rightPlan.kind === "legacy-blend") {
    return (
      leftPlan.kind === rightPlan.kind
      && left.mapType === right.mapType
      && left.secondaryMapType === right.secondaryMapType
      && left.landmassBlendMode === right.landmassBlendMode
      && nearlyEqual(left.landmassBlendStrength, right.landmassBlendStrength)
    );
  }

  return compareZoneArrays(leftPlan.zones, rightPlan.zones);
}

export interface WorldgenCompositionSummary {
  readonly source: "legacy" | "zones";
  readonly kind: "single" | "legacy-blend" | "zones";
  readonly label: string;
  readonly detail: string;
  readonly zoneCount: number;
}

export function summarizeWorldgenComposition(
  settings: Required<WorldgenSettings>,
): WorldgenCompositionSummary {
  const plan = resolveWorldgenCompositionPlan(settings);

  if (plan.kind === "legacy-blend") {
    return {
      source: plan.source,
      kind: plan.kind,
      label: `${settings.mapType} -> ${settings.secondaryMapType}`,
      detail: `${settings.landmassBlendMode} blend at ${settings.landmassBlendStrength.toFixed(2)}`,
      zoneCount: plan.zones.length,
    };
  }

  if (plan.source === "zones") {
    return {
      source: plan.source,
      kind: plan.kind,
      label: `${plan.zones.length}-zone composition`,
      detail: plan.zones.map((zone) => zone.mapType).join(" / "),
      zoneCount: plan.zones.length,
    };
  }

  return {
    source: plan.source,
    kind: plan.kind,
    label: settings.mapType,
    detail: "single landmass profile",
    zoneCount: plan.zones.length,
  };
}

export type { MapGenerationType, Plate, WorldgenZone, WorldgenZoneWeightDescriptor };
