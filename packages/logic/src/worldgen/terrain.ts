import type { BaseTerrainType, TerrainFeature } from "@civ/types";

export const OCEAN_HEIGHT_THRESHOLD = 0.36;
export const COAST_HEIGHT_THRESHOLD = 0.43;
export const HILLS_SIGNAL_THRESHOLD = 0.65;
export const MOUNTAIN_SIGNAL_THRESHOLD = 0.85;
export const SHALLOW_COAST_MARGIN = 0.08;

export function resolveBaseTerrain(heightValue: number, temperature: number, moisture: number): BaseTerrainType {
  if (heightValue < OCEAN_HEIGHT_THRESHOLD) return "ocean";
  if (heightValue < COAST_HEIGHT_THRESHOLD) return "coast";

  if (temperature < 0.12) return "snow";
  if (temperature < 0.28) return "tundra";
  if (temperature > 0.58 && moisture < 0.22) return "desert";
  if (moisture > 0.5) return "grassland";
  return "plains";
}

export function resolveProvisionalFeature(
  baseTerrain: BaseTerrainType,
  mountainSignal: number,
  tectonicPressure: number,
  volcanicSignal: number,
  temperature: number,
  moisture: number,
  rainforestDensity: number,
): TerrainFeature {
  if (baseTerrain === "ocean") {
    return temperature < 0.12 ? "ice" : "none";
  }

  if (baseTerrain === "coast") {
    if (temperature < 0.14) return "ice";
    return (temperature > 0.58 && moisture > 0.62) ? "reef" : "none";
  }

  if (mountainSignal > MOUNTAIN_SIGNAL_THRESHOLD) {
    return volcanicSignal > 0.93 ? "volcano" : "mountains";
  }

  if (mountainSignal > HILLS_SIGNAL_THRESHOLD) {
    return "hills";
  }

  if (tectonicPressure > 0.74 && volcanicSignal > 0.72) {
    return "geothermal_fissure";
  }

  if (baseTerrain === "grassland" && moisture > 0.82) {
    return "marsh";
  }

  const rainforestHeatThreshold = 0.56 - ((rainforestDensity - 1) * 0.08);
  const rainforestMoistureThreshold = 0.72 - ((rainforestDensity - 1) * 0.12);
  if (temperature > rainforestHeatThreshold && moisture > rainforestMoistureThreshold) {
    return "rainforest";
  }

  const woodsMoistureThreshold = temperature > rainforestHeatThreshold
    ? 0.54 + ((rainforestDensity - 1) * 0.05)
    : 0.46;
  if (baseTerrain !== "desert" && baseTerrain !== "snow" && moisture > woodsMoistureThreshold) {
    return "woods";
  }

  return "none";
}
