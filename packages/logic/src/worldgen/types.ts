import type {
  BaseTerrainType,
  HexCoordinate,
  HexEdgeMap,
  HexId,
  ResourceType,
  TerrainFeature,
  Tile,
  WorldgenCaptureRequest,
  WorldgenStageName,
  WorldgenSettings,
} from "@civ/types";

export type { WorldgenCaptureRequest, WorldgenStageName } from "@civ/types";

export type RiverTerminationType = "water" | "confluence" | "outlet" | "lake";

export interface WorldgenTileSample {
  readonly hexId: HexId;
  readonly coord: HexCoordinate;
  readonly heightValue: number;
  readonly mountainSignal: number;
  readonly tectonicPressure: number;
  readonly volcanicSignal: number;
  readonly temperature: number;
  readonly moisture: number;
  readonly baseTerrain: BaseTerrainType;
  readonly provisionalFeature: TerrainFeature;
}

export interface GeneratedRiverPathSegment {
  readonly edge: {
    readonly ownerHexId: HexId;
    readonly edge: "NE" | "E" | "SE";
  };
  readonly fromVertexId: string;
  readonly toVertexId: string;
  readonly stepIndex: number;
}

export interface GeneratedRiverPath {
  readonly sourceHexId: HexId;
  readonly sourceVertexId: string;
  readonly sourceRainfallScore: number;
  readonly edgeCount: number;
  readonly termination: RiverTerminationType;
  readonly terminationHexId: HexId;
  readonly segments: readonly GeneratedRiverPathSegment[];
}

export interface WorldgenDebugTile {
  readonly hexId: HexId;
  readonly coord: HexCoordinate;
  readonly baseTerrain: BaseTerrainType;
  readonly feature: TerrainFeature;
  readonly elevation: number;
  readonly resource: ResourceType | null;
  readonly heightValue: number;
  readonly mountainSignal: number;
  readonly tectonicPressure: number;
  readonly volcanicSignal: number;
  readonly temperature: number;
  readonly moisture: number;
  readonly hasRiver: boolean;
  readonly hasCliff: boolean;
  readonly riverSourceScore: number | null;
  readonly riverPathLength: number | null;
  readonly riverFlowProgress: number | null;
  readonly riverPathSourceHexId: HexId | null;
  readonly riverTermination: RiverTerminationType | null;
  readonly riverDistanceToWater: number;
  readonly spawnScore: number | null;
}

export interface WorldgenSpawnRecommendation {
  readonly hexId: HexId;
  readonly coord: HexCoordinate;
  readonly score: number;
}

export interface WorldgenSummary {
  readonly tileCount: number;
  readonly landTiles: number;
  readonly waterTiles: number;
  readonly landRatio: number;
  readonly coastTiles: number;
  readonly oceanTiles: number;
  readonly lakeTiles: number;
  readonly riverEdges: number;
  readonly riverSources: number;
  readonly averageRiverLength: number;
  readonly riverWaterTerminations: number;
  readonly riverConfluenceTerminations: number;
  readonly riverOutletTerminations: number;
  readonly riverLakeTerminations: number;
  readonly cliffEdges: number;
  readonly landClusters: number;
  readonly centerLandRatio: number;
  readonly edgeWaterRatio: number;
  readonly warmLandTiles: number;
  readonly coldLandTiles: number;
  readonly dryLandTiles: number;
  readonly wetLandTiles: number;
  readonly averageTemperature: number;
  readonly averageMoisture: number;
  readonly averageTectonicPressure: number;
  readonly terrainCounts: Record<BaseTerrainType, number>;
  readonly featureCounts: Partial<Record<TerrainFeature, number>>;
  readonly resourceCounts: Partial<Record<ResourceType, number>>;
}

export interface WorldgenAnalysisResult {
  readonly debug: Record<HexId, WorldgenDebugTile>;
  readonly summary: WorldgenSummary;
  readonly spawnRecommendations: readonly WorldgenSpawnRecommendation[];
}

export interface WorldgenStageSnapshot {
  readonly stage: WorldgenStageName;
  readonly width: number;
  readonly height: number;
  readonly worldgen: Required<WorldgenSettings>;
  readonly sampledTiles?: Record<HexId, WorldgenTileSample>;
  readonly map?: Record<HexId, Tile>;
  readonly riverPaths?: readonly GeneratedRiverPath[];
}

export interface WorldgenSynthesisResult {
  readonly width: number;
  readonly height: number;
  readonly worldgen: Required<WorldgenSettings>;
  readonly sampledTiles: Record<HexId, WorldgenTileSample>;
  readonly map: Record<HexId, Tile>;
  readonly riverPaths: readonly GeneratedRiverPath[];
  readonly stages?: readonly WorldgenStageSnapshot[];
}

export interface GeneratedWorldSnapshot extends Omit<WorldgenSynthesisResult, "sampledTiles">, WorldgenAnalysisResult {}

export interface AuthoredWorldSnapshotInput {
  readonly width: number;
  readonly height: number;
  readonly map: Record<HexId, Tile>;
  readonly worldgen?: WorldgenSettings;
  readonly sampledTiles?: Record<HexId, WorldgenTileSample>;
  readonly captureStages?: readonly WorldgenStageName[];
}
