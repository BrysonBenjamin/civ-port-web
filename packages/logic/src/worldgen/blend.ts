import type {
  MapGenerationType,
  WorldgenZone,
  WorldgenZoneWeightDescriptor,
  WorldgenSettings,
} from "@civ/types";

function smoothstep(min: number, max: number, value: number): number {
  if (min === max) return value < min ? 0 : 1;
  const t = Math.max(0, Math.min(1, (value - min) / (max - min)));
  return t * t * (3 - (2 * t));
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

  if (
    landmassBlendMode === "none" ||
    landmassBlendStrength <= 0 ||
    secondaryMapType === mapType
  ) {
    return [{ mapType, weight: { type: "fill" } }];
  }

  const softness = 0.18;

  if (landmassBlendMode === "west-east") {
    return [
      { mapType, weight: { type: "gradient", axis: "x", direction: "negative", edgeSoftness: softness } },
      { mapType: secondaryMapType, weight: { type: "gradient", axis: "x", direction: "positive", edgeSoftness: softness } },
    ];
  }

  if (landmassBlendMode === "north-south") {
    return [
      { mapType, weight: { type: "gradient", axis: "y", direction: "negative", edgeSoftness: softness } },
      { mapType: secondaryMapType, weight: { type: "gradient", axis: "y", direction: "positive", edgeSoftness: softness } },
    ];
  }

  // quadrants: secondary occupies the NE and SW quadrants (diagonal cross approximation)
  return [
    { mapType, weight: { type: "fill" } },
    { mapType: secondaryMapType, weight: { type: "diagonal", angleDeg: 45, midpoint: 0.5, width: 0.48, edgeSoftness: 0.06 } },
    { mapType: secondaryMapType, weight: { type: "diagonal", angleDeg: 135, midpoint: 0.5, width: 0.48, edgeSoftness: 0.06 } },
  ];
}

export function sampleZoneWeights(
  x: number,
  y: number,
  descriptors: readonly WorldgenZoneWeightDescriptor[],
): readonly number[] {
  const raw = descriptors.map((d) => evaluateZoneWeight(d, x, y));
  const total = raw.reduce((s, w) => s + w, 0);
  if (total <= 0) {
    return descriptors.map(() => 1 / descriptors.length);
  }
  return raw.map((w) => w / total);
}

export type { MapGenerationType, WorldgenZone, WorldgenZoneWeightDescriptor };
