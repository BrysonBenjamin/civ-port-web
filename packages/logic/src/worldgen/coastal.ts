import { isWaterTerrain, type HexId } from "@civ/types";
import { clampUnit } from "@civ/math";
import { getInBoundsNeighbours } from "./mapHelpers";
import { hexKey } from "../types";
import {
  OCEAN_HEIGHT_THRESHOLD,
  SHALLOW_COAST_MARGIN,
  resolveBaseTerrain,
  resolveProvisionalRelief,
  resolveProvisionalFeature,
} from "./terrain";
import { DEFAULT_WORLDGEN_SETTINGS } from "./settings";
import type { GeneratedTileSample } from "./internalTypes";

export function applyShallowCoastlines(
  samples: Record<HexId, GeneratedTileSample>,
  width: number,
  height: number,
  isWrapped: boolean,
): Record<HexId, GeneratedTileSample> {
  const adjusted: Record<HexId, GeneratedTileSample> = {};

  for (const sample of Object.values(samples)) {
    if (sample.baseTerrain !== "ocean") {
      adjusted[sample.hexId] = sample;
      continue;
    }

    const neighbors = getInBoundsNeighbours(sample.coord, width, height, isWrapped)
      .map((neighbor) => samples[hexKey(neighbor)])
      .filter((neighbor): neighbor is GeneratedTileSample => Boolean(neighbor));
    const adjacentLandCount = neighbors.filter((neighbor) => !isWaterTerrain(neighbor.baseTerrain)).length;
    const adjacentCoastCount = neighbors.filter((neighbor) => neighbor.baseTerrain === "coast").length;
    const isShallowOcean = sample.heightValue >= OCEAN_HEIGHT_THRESHOLD - SHALLOW_COAST_MARGIN;
    const shouldBecomeCoast = adjacentLandCount > 0 && (
      isShallowOcean
      || (adjacentLandCount >= 2 && sample.heightValue >= OCEAN_HEIGHT_THRESHOLD - (SHALLOW_COAST_MARGIN * 1.35))
      || (adjacentCoastCount > 0 && sample.heightValue >= OCEAN_HEIGHT_THRESHOLD - (SHALLOW_COAST_MARGIN * 1.45))
    );

    if (!shouldBecomeCoast) {
      adjusted[sample.hexId] = sample;
      continue;
    }

    adjusted[sample.hexId] = {
      ...sample,
      baseTerrain: "coast",
      provisionalRelief: resolveProvisionalRelief(
        "coast",
        sample.mountainSignal,
      ),
      provisionalFeature: resolveProvisionalFeature(
        "coast",
        "flat",
        sample.tectonicPressure,
        sample.volcanicSignal,
        sample.temperature,
        sample.moisture,
        DEFAULT_WORLDGEN_SETTINGS.rainforestDensity,
        DEFAULT_WORLDGEN_SETTINGS.tropicalRainforestBias,
      ),
    };
  }

  return adjusted;
}

export function applyCoastalMoisture(
  samples: Record<HexId, GeneratedTileSample>,
  width: number,
  height: number,
  isWrapped: boolean,
  rainforestDensity: number,
  tropicalRainforestBias: number,
): Record<HexId, GeneratedTileSample> {
  const adjusted: Record<HexId, GeneratedTileSample> = {};

  for (const sample of Object.values(samples)) {
    if (isWaterTerrain(sample.baseTerrain)) {
      adjusted[sample.hexId] = sample;
      continue;
    }

    const waterNeighbours = getInBoundsNeighbours(sample.coord, width, height, isWrapped)
      .reduce((count, neighbor) => {
        const neighborTile = samples[hexKey(neighbor)];
        return count + (neighborTile && isWaterTerrain(neighborTile.baseTerrain) ? 1 : 0);
      }, 0);
    const moisture = clampUnit(sample.moisture + (waterNeighbours * 0.08));
    const baseTerrain = resolveBaseTerrain(sample.heightValue, sample.temperature, moisture);
    const provisionalRelief = resolveProvisionalRelief(
      baseTerrain,
      sample.mountainSignal,
    );
    const provisionalFeature = resolveProvisionalFeature(
      baseTerrain,
      provisionalRelief,
      sample.tectonicPressure,
      sample.volcanicSignal,
      sample.temperature,
      moisture,
      rainforestDensity,
      tropicalRainforestBias,
    );

    adjusted[sample.hexId] = {
      ...sample,
      moisture,
      baseTerrain,
      provisionalRelief,
      provisionalFeature,
    };
  }

  return adjusted;
}
