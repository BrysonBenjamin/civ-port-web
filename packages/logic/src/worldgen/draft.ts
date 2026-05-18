import type {
  HexCoordinate,
  HexId,
  ReliefType,
  Tile,
  WorldgenSettings,
} from "@civ/types";
import {
  encodeEdgeMask,
  encodeFeatureType,
  encodeReliefType,
  encodeResourceType,
  encodeTerrainType,
  FEATURE_ID_TO_TYPE,
  RELIEF_ID_TO_TYPE,
  TERRAIN_ID_TO_TYPE,
} from "@civ/math";
import { hexKey } from "../types";
import type { GeneratedRiverPath, WorldgenTileSample } from "./types";

export interface WorldgenDraftBuffers {
  readonly width: number;
  readonly height: number;
  readonly cellCount: number;
  readonly options: Required<WorldgenSettings>;
  readonly hexIds: HexId[];
  readonly coords: HexCoordinate[];
  readonly heightValue: Float32Array;
  readonly mountainSignal: Float32Array;
  readonly tectonicPressure: Float32Array;
  readonly volcanicSignal: Float32Array;
  readonly temperature: Float32Array;
  readonly moisture: Float32Array;
  readonly terrainType: Uint8Array;
  readonly reliefType: Uint8Array;
  readonly featureType: Uint8Array;
  readonly resourceType: Uint8Array;
  readonly edgeMask: Uint8Array;
}

function getRowQOffset(row: number): number {
  return Math.floor(row / 2);
}

function buildDraftCoordinate(column: number, row: number): HexCoordinate {
  return {
    q: column - getRowQOffset(row),
    r: row,
  };
}

export function getWorldgenDraftIndex(
  width: number,
  coord: HexCoordinate,
): number {
  return (coord.r * width) + (coord.q + getRowQOffset(coord.r));
}

export function createWorldgenDraftBuffers(
  width: number,
  height: number,
  options: Required<WorldgenSettings>,
): WorldgenDraftBuffers {
  const cellCount = Math.max(0, width * height);
  const hexIds = new Array<HexId>(cellCount);
  const coords = new Array<HexCoordinate>(cellCount);

  for (let row = 0; row < height; row += 1) {
    for (let column = 0; column < width; column += 1) {
      const index = (row * width) + column;
      const coord = buildDraftCoordinate(column, row);
      hexIds[index] = hexKey(coord);
      coords[index] = coord;
    }
  }

  return {
    width,
    height,
    cellCount,
    options,
    hexIds,
    coords,
    heightValue: new Float32Array(cellCount),
    mountainSignal: new Float32Array(cellCount),
    tectonicPressure: new Float32Array(cellCount),
    volcanicSignal: new Float32Array(cellCount),
    temperature: new Float32Array(cellCount),
    moisture: new Float32Array(cellCount),
    terrainType: new Uint8Array(cellCount),
    reliefType: new Uint8Array(cellCount),
    featureType: new Uint8Array(cellCount),
    resourceType: new Uint8Array(cellCount),
    edgeMask: new Uint8Array(cellCount),
  };
}

export function writeWorldgenDraftSample(
  draft: WorldgenDraftBuffers,
  index: number,
  sample: WorldgenTileSample,
): void {
  draft.heightValue[index] = sample.heightValue;
  draft.mountainSignal[index] = sample.mountainSignal;
  draft.tectonicPressure[index] = sample.tectonicPressure;
  draft.volcanicSignal[index] = sample.volcanicSignal;
  draft.temperature[index] = sample.temperature;
  draft.moisture[index] = sample.moisture;
  draft.terrainType[index] = encodeTerrainType(sample.baseTerrain);
  draft.reliefType[index] = encodeReliefType(sample.provisionalRelief);
  draft.featureType[index] = encodeFeatureType(sample.provisionalFeature);
}

export function patchWorldgenDraftTile(
  draft: WorldgenDraftBuffers,
  index: number,
  tile: Pick<Tile, "baseTerrain" | "relief" | "feature" | "edges" | "resource">,
): void {
  draft.terrainType[index] = encodeTerrainType(tile.baseTerrain);
  draft.reliefType[index] = encodeReliefType(tile.relief ?? "flat");
  draft.featureType[index] = encodeFeatureType(tile.feature);
  draft.resourceType[index] = encodeResourceType(tile.resource);
  draft.edgeMask[index] = encodeEdgeMask(tile.edges);
}

export function materializeWorldgenTileSample(
  draft: WorldgenDraftBuffers,
  index: number,
): WorldgenTileSample {
  const hexId = draft.hexIds[index]!;
  const coord = draft.coords[index]!;
  return {
    hexId,
    coord,
    heightValue: draft.heightValue[index] ?? 0,
    mountainSignal: draft.mountainSignal[index] ?? 0,
    tectonicPressure: draft.tectonicPressure[index] ?? 0,
    volcanicSignal: draft.volcanicSignal[index] ?? 0,
    temperature: draft.temperature[index] ?? 0,
    moisture: draft.moisture[index] ?? 0,
    baseTerrain: TERRAIN_ID_TO_TYPE[draft.terrainType[index] ?? 0] ?? "ocean",
    provisionalRelief: RELIEF_ID_TO_TYPE[draft.reliefType[index] ?? 0] ?? "flat",
    provisionalFeature: FEATURE_ID_TO_TYPE[draft.featureType[index] ?? 0] ?? "none",
  };
}

export function materializeWorldgenTileSamples(
  draft: WorldgenDraftBuffers,
): Record<HexId, WorldgenTileSample> {
  const samples: Record<HexId, WorldgenTileSample> = {};

  for (let index = 0; index < draft.cellCount; index += 1) {
    const sample = materializeWorldgenTileSample(draft, index);
    samples[sample.hexId] = sample;
  }

  return samples;
}

export function cloneWorldgenTileSamples(
  samples: Record<HexId, WorldgenTileSample>,
): Record<HexId, WorldgenTileSample> {
  return Object.fromEntries(
    Object.entries(samples).map(([hexId, sample]) => [
      hexId,
      {
        ...sample,
        coord: { ...sample.coord },
      },
    ]),
  ) as Record<HexId, WorldgenTileSample>;
}

export function cloneWorldgenMap(
  map: Record<HexId, Tile>,
): Record<HexId, Tile> {
  return Object.fromEntries(
    Object.entries(map).map(([hexId, tile]) => [
      hexId,
      {
        ...tile,
        coord: { ...tile.coord },
        edges: tile.edges ? { ...tile.edges } : tile.edges,
        unitIds: [...tile.unitIds],
        yields: { ...tile.yields },
      },
    ]),
  ) as Record<HexId, Tile>;
}

export function cloneWorldgenRiverPaths(
  riverPaths: readonly GeneratedRiverPath[],
): readonly GeneratedRiverPath[] {
  return riverPaths.map((path) => ({
    ...path,
    segments: path.segments.map((segment) => ({
      ...segment,
      edge: { ...segment.edge },
    })),
  }));
}
