import type { BaseTerrainType, ReliefType, TerrainFeature } from "@civ/types";
import { canPlaceRainforestFeature, canPlaceWoodsFeature } from "../utils/terrainFeatureLegality";

export const OCEAN_HEIGHT_THRESHOLD = 0.36;
export const COAST_HEIGHT_THRESHOLD = 0.43;
export const HILLS_SIGNAL_THRESHOLD = 0.65;
export const MOUNTAIN_SIGNAL_THRESHOLD = 0.85;
export const SHALLOW_COAST_MARGIN = 0.08;

function clampUnit(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function resolveTropicalBiomeBias(temperature: number): number {
  return clampUnit((temperature - 0.6) / 0.16);
}

export interface BiomeClimateSignals {
  readonly tropicalBiomeBias: number;
  readonly tropicalRainforestBias: number;
  readonly rainforestHeatThreshold: number;
  readonly rainforestMoistureThreshold: number;
  readonly woodsMoistureThreshold: number;
  readonly rainforestEligible: boolean;
  readonly woodsEligible: boolean;
}

export function resolveBiomeClimateSignals(
  temperature: number,
  moisture: number,
  rainforestDensity: number,
  tropicalRainforestBias: number,
): BiomeClimateSignals {
  const tropicalBiomeBias = resolveTropicalBiomeBias(temperature);
  const tropicalRainforestPreference = tropicalBiomeBias * tropicalRainforestBias;
  const rainforestHeatThreshold = (
    0.56
    - ((rainforestDensity - 1) * 0.08)
    - (tropicalRainforestPreference * 0.02)
  );
  const rainforestMoistureThreshold = (
    0.72
    - ((rainforestDensity - 1) * 0.12)
    - (tropicalRainforestPreference * 0.08)
  );
  const woodsMoistureThreshold = temperature > rainforestHeatThreshold
    ? 0.54 + ((rainforestDensity - 1) * 0.05) + (tropicalRainforestPreference * 0.08)
    : 0.46 + (tropicalRainforestPreference * 0.02);

  return {
    tropicalBiomeBias,
    tropicalRainforestBias,
    rainforestHeatThreshold,
    rainforestMoistureThreshold,
    woodsMoistureThreshold,
    rainforestEligible: temperature > rainforestHeatThreshold && moisture > rainforestMoistureThreshold,
    woodsEligible: moisture > woodsMoistureThreshold,
  };
}

export function resolveBaseTerrain(heightValue: number, temperature: number, moisture: number): BaseTerrainType {
  if (heightValue < OCEAN_HEIGHT_THRESHOLD) return "ocean";
  if (heightValue < COAST_HEIGHT_THRESHOLD) return "coast";

  if (temperature < 0.12) return "snow";
  if (temperature < 0.28) return "tundra";
  if (temperature > 0.58 && moisture < 0.22) return "desert";
  // Keep the hot, saturated tropical lane on a plains foundation so
  // rainforest can express as a terrain+feature combination instead of
  // collapsing into grassland-only visuals.
  if (moisture > 0.5) {
    if (resolveTropicalBiomeBias(temperature) > 0.35 && moisture > 0.68) {
      return "plains";
    }
    return "grassland";
  }
  return "plains";
}

export function resolveProvisionalRelief(
  baseTerrain: BaseTerrainType,
  mountainSignal: number,
): ReliefType {
  if (baseTerrain === "ocean" || baseTerrain === "coast" || baseTerrain === "lake") {
    return "flat";
  }

  if (mountainSignal > MOUNTAIN_SIGNAL_THRESHOLD) {
    return "mountains";
  }

  if (mountainSignal > HILLS_SIGNAL_THRESHOLD) {
    return "hills";
  }

  return "flat";
}

export function resolveProvisionalFeature(
  baseTerrain: BaseTerrainType,
  relief: ReliefType,
  tectonicPressure: number,
  volcanicSignal: number,
  temperature: number,
  moisture: number,
  rainforestDensity: number,
  tropicalRainforestBias: number,
): TerrainFeature {
  if (baseTerrain === "ocean") {
    return temperature < 0.12 ? "ice" : "none";
  }

  if (baseTerrain === "coast") {
    if (temperature < 0.14) return "ice";
    return (temperature > 0.58 && moisture > 0.62) ? "reef" : "none";
  }

  if (relief === "mountains") {
    return volcanicSignal > 0.93 ? "volcano" : "none";
  }

  if (tectonicPressure > 0.74 && volcanicSignal > 0.72) {
    return "geothermal_fissure";
  }

  const climateSignals = resolveBiomeClimateSignals(
    temperature,
    moisture,
    rainforestDensity,
    tropicalRainforestBias,
  );
  if (climateSignals.rainforestEligible && canPlaceRainforestFeature(baseTerrain, relief)) {
    return "rainforest";
  }

  if (baseTerrain === "grassland" && relief === "flat" && moisture > 0.82) {
    return "marsh";
  }

  if (climateSignals.woodsEligible && canPlaceWoodsFeature(baseTerrain, relief)) {
    return "woods";
  }

  return "none";
}
