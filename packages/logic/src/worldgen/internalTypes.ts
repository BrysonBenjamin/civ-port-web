import type {
  HexId,
  HexCoordinate,
  HexEdgeMap,
  BaseTerrainType,
  ReliefType,
  TerrainFeature,
  ResourceType,
  ResourceCategory,
} from "@civ/types";
import type { HexVertex, VertexEdgeReference } from "@civ/math";
import type { GeneratedRiverPath } from "./types";

export interface GeneratedTileSample {
  readonly hexId: HexId;
  readonly coord: HexCoordinate;
  readonly heightValue: number;
  readonly mountainSignal: number;
  readonly tectonicPressure: number;
  readonly volcanicSignal: number;
  readonly temperature: number;
  readonly moisture: number;
  readonly baseTerrain: BaseTerrainType;
  readonly provisionalRelief: ReliefType;
  readonly provisionalFeature: TerrainFeature;
}

export interface ResolvedTileData {
  readonly sample: GeneratedTileSample;
  readonly relief: ReliefType;
  readonly feature: TerrainFeature;
  readonly elevation: number;
  readonly edges: HexEdgeMap;
}

export interface ResourcePlacementCandidate {
  readonly hexId: HexId;
  readonly coord: HexCoordinate;
  readonly resource: ResourceType;
  readonly category: ResourceCategory;
  readonly score: number;
  readonly minSpacing: number;
}

export interface SpawnCandidate {
  readonly hexId: HexId;
  readonly coord: HexCoordinate;
  readonly score: number;
}

export interface SpawnAssignment {
  readonly primary: SpawnCandidate;
  readonly escort: SpawnCandidate;
}

export interface RiverCandidate {
  readonly edge: VertexEdgeReference;
  readonly destination: HexVertex;
  readonly edgeElevation: number;
  readonly currentWaterDistance: number;
  readonly destinationWaterDistance: number;
  readonly uphillDelta: number;
  readonly turnPenalty: number;
  readonly confluenceBonus: number;
  readonly outletBonus: number;
  readonly score: number;
}

export interface RiverSourceVertexCandidate {
  readonly vertex: HexVertex;
  readonly anchor: GeneratedTileSample;
  readonly inlandDistance: number;
  readonly rainfallScore: number;
  readonly sourceScore: number;
}

export interface RiverGenerationResult {
  readonly edgesByHex: Record<HexId, HexEdgeMap>;
  readonly paths: readonly GeneratedRiverPath[];
}
