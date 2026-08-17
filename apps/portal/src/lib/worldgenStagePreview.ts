import { TILE_VISIBILITY_VISIBLE } from "@civ/math";
import type { Tile, WorldgenStageName } from "@civ/types";
import { createHexEdges } from "@civ/types";
import type { GeneratedRiverPath, GeneratedWorldSnapshot, WorldgenStageSnapshot, WorldgenTileSample } from "@civ/logic";
import { resolveGeneratedElevation, sortWorldgenTilesByAxialRowMajor } from "@civ/logic";

type StagePreviewTile = Tile & {
  readonly visibility?: number;
  readonly elevation?: number;
};

interface StagePreviewScene {
  readonly tiles: readonly StagePreviewTile[];
  readonly mapData: Record<string, StagePreviewTile>;
  readonly riverPaths: readonly GeneratedRiverPath[];
}

const ZERO_YIELDS = {
  food: 0,
  production: 0,
  gold: 0,
  science: 0,
  culture: 0,
  faith: 0,
} as const;

function buildRiverAssignments(riverPaths: readonly GeneratedRiverPath[] | undefined) {
  const assignments = new Map<string, Partial<Record<"NE" | "E" | "SE", "river">>>();

  for (const path of riverPaths ?? []) {
    for (const segment of path.segments) {
      const existing = assignments.get(segment.edge.ownerHexId) ?? {};
      existing[segment.edge.edge] = "river";
      assignments.set(segment.edge.ownerHexId, existing);
    }
  }

  return assignments;
}

function createStagePreviewTile(
  sample: WorldgenTileSample,
  riverEdges?: Partial<Record<"NE" | "E" | "SE", "river">>,
): StagePreviewTile {
  return {
    hex_id: sample.hexId,
    coord: { ...sample.coord },
    baseTerrain: sample.baseTerrain,
    relief: sample.provisionalRelief,
    feature: sample.provisionalFeature,
    elevation: resolveGeneratedElevation(
      sample,
      sample.provisionalFeature,
      sample.provisionalRelief,
    ),
    visibility: TILE_VISIBILITY_VISIBLE,
    edges: createHexEdges(riverEdges),
    yields: ZERO_YIELDS,
    ownerId: null,
    improvement: null,
    resource: null,
    unitIds: [],
    cityId: null,
  };
}

function buildMapDataFromTiles(tiles: readonly StagePreviewTile[]): Record<string, StagePreviewTile> {
  return Object.fromEntries(tiles.map((tile) => [tile.hex_id, tile])) as Record<string, StagePreviewTile>;
}

function buildStageTiles(
  stageSnapshot: WorldgenStageSnapshot,
): StagePreviewTile[] {
  if (stageSnapshot.map) {
    return sortWorldgenTilesByAxialRowMajor(Object.values(stageSnapshot.map)) as StagePreviewTile[];
  }

  if (stageSnapshot.sampledTiles) {
    const riverAssignments = buildRiverAssignments(stageSnapshot.riverPaths);
    return sortWorldgenTilesByAxialRowMajor(
      Object.values(stageSnapshot.sampledTiles).map((sample) =>
        createStagePreviewTile(sample, riverAssignments.get(sample.hexId)),
      ),
    );
  }

  return [];
}

export function buildWorldgenStagePreviewScene(
  snapshot: GeneratedWorldSnapshot,
  stageSnapshot: WorldgenStageSnapshot | null,
): StagePreviewScene {
  if (!stageSnapshot) {
    const tiles = sortWorldgenTilesByAxialRowMajor(Object.values(snapshot.map)) as StagePreviewTile[];
    return {
      tiles,
      mapData: buildMapDataFromTiles(tiles),
      riverPaths: snapshot.riverPaths,
    };
  }

  const tiles = buildStageTiles(stageSnapshot);

  return {
    tiles,
    mapData: buildMapDataFromTiles(tiles),
    riverPaths: stageSnapshot.riverPaths ?? snapshot.riverPaths,
  };
}

export function getWorldgenStageIndex(stage: WorldgenStageName): number {
  switch (stage) {
    case "landmass":
      return 0;
    case "climate":
      return 1;
    case "hydrology":
      return 2;
    case "assembly":
      return 3;
  }
}
