import { describe, expect, it } from "vitest";
import {
  FEATURE_TYPE_IDS,
  TERRAIN_TYPE_IDS,
} from "@civ/math";
import {
  createHexEdges,
  type BaseTerrainType,
  type HexCoordinate,
  type TerrainFeature,
  type Tile,
} from "@civ/types";
import {
  getWorldgenZoneSubstream,
  WORLDGEN_SUBSTREAM,
  createWorldgenDraftBuffers,
  deriveWorldgenSubstreamSeed,
  generateAuthoredWorldSnapshot,
  generateWorldSnapshot,
  materializeWorldgenTileSamples,
  selectSpawnAssignments,
} from "../src/worldgen";

const ZERO_YIELDS = {
  food: 0,
  production: 0,
  gold: 0,
  science: 0,
  culture: 0,
  faith: 0,
} as const;

const DRAFT_WORLDGEN = {
  mapType: "pangaea" as const,
  seed: 42,
  isWrapped: false,
  riverDensity: 1,
  mapSize: 3,
};

const STAGE_WORLDGEN = {
  mapType: "pangaea" as const,
  seed: 42,
  isWrapped: false,
  riverDensity: 1,
  mapSize: 12,
};

function buildTile(
  q: number,
  r: number,
  baseTerrain: BaseTerrainType,
  feature: TerrainFeature = "none",
): Tile {
  const coord: HexCoordinate = { q, r };
  return {
    hex_id: `${q},${r}`,
    coord,
    baseTerrain,
    feature,
    elevation: baseTerrain === "ocean" ? 0 : 0.42,
    resource: null,
    yields: ZERO_YIELDS,
    ownerId: null,
    improvement: null,
    unitIds: [],
    cityId: null,
    edges: createHexEdges(),
  };
}

describe("worldgen substreams", () => {
  it("keeps the known pass labels stable", () => {
    expect(deriveWorldgenSubstreamSeed(42, WORLDGEN_SUBSTREAM.LANDMASS_MACRO)).toBe(42 ^ 0x1b873593);
    expect(deriveWorldgenSubstreamSeed(42, WORLDGEN_SUBSTREAM.LANDMASS_RELIEF)).toBe(42 ^ 0x85ebca6b);
    expect(deriveWorldgenSubstreamSeed(42, WORLDGEN_SUBSTREAM.HYDROLOGY_RIVER)).toBe(42 ^ 0x9e3779b9);
  });

  it("builds structured zone labels through the shared inventory helper", () => {
    expect(getWorldgenZoneSubstream(0)).toBe("landmass:zone0");
    expect(getWorldgenZoneSubstream(3)).toBe("landmass:zone3");
  });

  it("falls back to distinct deterministic seeds for unknown labels", () => {
    const first = deriveWorldgenSubstreamSeed(42, "custom:alpha");
    const second = deriveWorldgenSubstreamSeed(42, "custom:beta");

    expect(first).toBe(deriveWorldgenSubstreamSeed(42, "custom:alpha"));
    expect(second).toBe(deriveWorldgenSubstreamSeed(42, "custom:beta"));
    expect(first).not.toBe(second);
  });
});

describe("typed worldgen draft buffers", () => {
  it("materializes samples in row-major order", () => {
    const draft = createWorldgenDraftBuffers(2, 2, DRAFT_WORLDGEN);

    draft.heightValue[0] = 0.1;
    draft.heightValue[1] = 0.2;
    draft.heightValue[2] = 0.3;
    draft.heightValue[3] = 0.4;
    draft.terrainType[0] = TERRAIN_TYPE_IDS.plains;
    draft.terrainType[1] = TERRAIN_TYPE_IDS.grassland;
    draft.terrainType[2] = TERRAIN_TYPE_IDS.tundra;
    draft.terrainType[3] = TERRAIN_TYPE_IDS.desert;
    draft.featureType[0] = FEATURE_TYPE_IDS.none;
    draft.featureType[1] = FEATURE_TYPE_IDS.woods;
    draft.featureType[2] = FEATURE_TYPE_IDS.hills;
    draft.featureType[3] = FEATURE_TYPE_IDS.marsh;

    const samples = materializeWorldgenTileSamples(draft);

    expect(Object.keys(samples).sort()).toEqual(["0,0", "0,1", "1,0", "1,1"]);
    expect(samples["0,0"]?.baseTerrain).toBe("plains");
    expect(samples["1,0"]?.baseTerrain).toBe("grassland");
    expect(samples["0,1"]?.baseTerrain).toBe("tundra");
    expect(samples["1,1"]?.baseTerrain).toBe("desert");
  });
});

describe("worldgen stage capture", () => {
  it("keeps the default snapshot surface unchanged unless capture is requested", () => {
    const baseline = generateWorldSnapshot(12, 12, STAGE_WORLDGEN);
    const captured = generateWorldSnapshot(12, 12, STAGE_WORLDGEN, {
      captureStages: ["landmass", "climate", "hydrology", "assembly"],
    });

    expect(baseline.stages).toBeUndefined();
    expect(captured.stages?.map((stage) => stage.stage)).toEqual([
      "landmass",
      "climate",
      "hydrology",
      "assembly",
    ]);
    expect(captured.stages?.[3]?.map).toBeDefined();
  });
});

describe("authored world snapshots", () => {
  it("reuses analysis and spawn scoring for authored maps", () => {
    const map = {
      "0,0": buildTile(0, 0, "grassland"),
      "1,0": buildTile(1, 0, "plains"),
      "2,0": buildTile(2, 0, "grassland"),
      "0,1": buildTile(0, 1, "plains"),
      "1,1": buildTile(1, 1, "grassland", "hills"),
      "2,1": buildTile(2, 1, "plains"),
      "0,2": buildTile(0, 2, "grassland"),
      "1,2": buildTile(1, 2, "plains"),
      "2,2": buildTile(2, 2, "grassland"),
    };

    const snapshot = generateAuthoredWorldSnapshot({
      width: 3,
      height: 3,
      map,
      captureStages: ["assembly"],
    });

    expect(snapshot.summary.tileCount).toBe(9);
    expect(snapshot.summary.landTiles).toBe(9);
    expect(snapshot.spawnRecommendations.length).toBeGreaterThan(0);
    expect(snapshot.spawnScores[snapshot.spawnRecommendations[0]!.hexId]).toBe(
      snapshot.spawnRecommendations[0]!.score,
    );
    expect(snapshot.debug["1,1"]?.baseTerrain).toBe("grassland");
    expect(Object.prototype.hasOwnProperty.call(snapshot.debug["1,1"]!, "spawnScore")).toBe(false);
    expect(() => selectSpawnAssignments(
      snapshot.map,
      snapshot.spawnScores,
      snapshot.width,
      snapshot.height,
      snapshot.worldgen.isWrapped,
    )).not.toThrow();
    expect(snapshot.stages?.map((stage) => stage.stage)).toEqual(["assembly"]);
  });
});
