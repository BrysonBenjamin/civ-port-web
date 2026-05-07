import { describe, expect, it } from "vitest";
import {
  areHexesSeparatedByRiver,
  createPerlinNoise2D,
  decodeEdgeMask,
  encodeEdgeMask,
  FEATURE_TYPE_IDS,
  fractalNoise2D,
  generateMapBuffer,
  RESOURCE_TYPE_IDS,
  TERRAIN_TYPE_IDS,
  TILE_BUFFER_OFFSETS,
  TILE_BUFFER_STRIDE,
} from "@civ/math";
import { createHexEdges, isWaterTerrain, type Tile } from "@civ/types";
import { generateHexMap, generateWorldSnapshot } from "../src/state/initial";
import { validateImprovementPlacement } from "../src/utils/improvementValidation";
import { validateTileConfiguration, validateTileSnapshot } from "../src/utils/terrainValidation";

const ZERO_YIELDS = {
  matter: 0,
  energy: 0,
  data: 0,
  credits: 0,
} as const;

const OWNED_EDGE_OFFSETS = {
  NE: { q: 1, r: -1 },
  E: { q: 1, r: 0 },
  SE: { q: 0, r: 1 },
} as const;

function buildTerrainSignature(map: Record<string, Tile>): string {
  return Object.values(map)
    .sort((a, b) => a.hex_id.localeCompare(b.hex_id))
    .map((tile) => {
      const edges = tile.edges ?? createHexEdges();
      return [
        tile.hex_id,
        tile.baseTerrain,
        tile.feature,
        edges.NE,
        edges.E,
        edges.SE,
      ].join(":");
    })
    .join("|");
}

const IMPROVEMENT_TYPES_TO_PROBE = [
  "farm",
  "mine",
  "quarry",
  "camp",
  "pasture",
  "fishing_boats",
  "plantation",
  "lumber_mill",
  "oil_well",
] as const;

describe("hex edge ownership", () => {
  it("resolves rivers across all six adjacent directions", () => {
    const center = { coord: { q: 0, r: 0 }, edges: createHexEdges({ E: "river", NE: "river", SE: "river" }) };
    const east = { coord: { q: 1, r: 0 }, edges: createHexEdges() };
    const northEast = { coord: { q: 1, r: -1 }, edges: createHexEdges() };
    const southEast = { coord: { q: 0, r: 1 }, edges: createHexEdges() };
    const west = { coord: { q: -1, r: 0 }, edges: createHexEdges({ E: "river" }) };
    const southWest = { coord: { q: -1, r: 1 }, edges: createHexEdges({ NE: "river" }) };
    const northWest = { coord: { q: 0, r: -1 }, edges: createHexEdges({ SE: "river" }) };

    expect(areHexesSeparatedByRiver(center, east)).toBe(true);
    expect(areHexesSeparatedByRiver(center, northEast)).toBe(true);
    expect(areHexesSeparatedByRiver(center, southEast)).toBe(true);
    expect(areHexesSeparatedByRiver(center, west)).toBe(true);
    expect(areHexesSeparatedByRiver(center, southWest)).toBe(true);
    expect(areHexesSeparatedByRiver(center, northWest)).toBe(true);
  });

  it("round-trips packed edge masks", () => {
    const mask = encodeEdgeMask({
      NE: "river",
      E: "cliff",
      SE: "flat",
    });

    expect(decodeEdgeMask(mask)).toEqual(createHexEdges({
      NE: "river",
      E: "cliff",
      SE: "flat",
    }));
  });
});

describe("terrain validation", () => {
  it("accepts reefs on coast", () => {
    expect(
      validateTileConfiguration(
        TERRAIN_TYPE_IDS.coast,
        0.08,
        FEATURE_TYPE_IDS.reef,
      ).isValid,
    ).toBe(true);
  });

  it("rejects reefs on ocean", () => {
    const result = validateTileConfiguration(
      TERRAIN_TYPE_IDS.ocean,
      0.04,
      FEATURE_TYPE_IDS.reef,
    );

    expect(result.isValid).toBe(false);
    expect(result.reason).toMatch(/Coast/i);
  });

  it("rejects marsh on elevated grassland", () => {
    const result = validateTileConfiguration(
      TERRAIN_TYPE_IDS.grassland,
      0.62,
      FEATURE_TYPE_IDS.marsh,
    );

    expect(result.isValid).toBe(false);
    expect(result.reason).toMatch(/flat Grassland/i);
  });

  it("accepts geothermal fissures on flat land", () => {
    expect(
      validateTileConfiguration(
        TERRAIN_TYPE_IDS.plains,
        0.36,
        FEATURE_TYPE_IDS.geothermal_fissure,
      ).isValid,
    ).toBe(true);
  });

  it("accepts woods and volcanic soil on hill relief", () => {
    expect(
      validateTileConfiguration(
        TERRAIN_TYPE_IDS.grassland,
        0.58,
        FEATURE_TYPE_IDS.woods,
      ).isValid,
    ).toBe(true);

    expect(
      validateTileConfiguration(
        TERRAIN_TYPE_IDS.plains,
        0.58,
        FEATURE_TYPE_IDS.volcanic_soil,
      ).isValid,
    ).toBe(true);
  });

  it("rejects geothermal fissures on mountain-grade relief", () => {
    const result = validateTileConfiguration(
      TERRAIN_TYPE_IDS.grassland,
      0.88,
      FEATURE_TYPE_IDS.geothermal_fissure,
    );

    expect(result.isValid).toBe(false);
    expect(result.reason).toMatch(/mountain-grade relief/i);
  });

  it("rejects forests on mountain-grade relief", () => {
    const result = validateTileConfiguration(
      TERRAIN_TYPE_IDS.grassland,
      0.88,
      FEATURE_TYPE_IDS.woods,
    );

    expect(result.isValid).toBe(false);
    expect(result.reason).toMatch(/mountain-grade relief/i);
  });

  it("requires a river edge for floodplains", () => {
    expect(
      validateTileSnapshot({
        baseTerrain: "plains",
        elevation: 0.3,
        feature: "floodplains",
        edges: createHexEdges({ E: "river" }),
      }).isValid,
    ).toBe(true);

    const result = validateTileSnapshot({
      baseTerrain: "plains",
      elevation: 0.3,
      feature: "floodplains",
      edges: createHexEdges(),
    });

    expect(result.isValid).toBe(false);
    expect(result.reason).toMatch(/river edge/i);
  });
});

describe("map buffer expansion", () => {
  it("packs edge masks and resource ids into the widened tile stride", () => {
    const tile = {
      hex_id: "0,0",
      coord: { q: 0, r: 0 },
      baseTerrain: "plains",
      feature: "none",
      elevation: 0.36,
      visibility: 2,
      edges: createHexEdges({ NE: "river", E: "cliff" }),
      resource: "iron",
      yields: ZERO_YIELDS,
      ownerId: null,
      improvement: null,
      unitIds: [],
      cityId: null,
    } as const;

    const buffer = generateMapBuffer(1, 1, { "0,0": tile });

    expect(buffer).toHaveLength(TILE_BUFFER_STRIDE);
    expect(buffer[TILE_BUFFER_OFFSETS.edgeMask]).toBe(encodeEdgeMask(tile.edges));
    expect(buffer[TILE_BUFFER_OFFSETS.resourceId]).toBe(RESOURCE_TYPE_IDS.iron);
  });
});

describe("initial edge generation", () => {
  it("produces deterministic seeded noise samples", () => {
    const sampleA = fractalNoise2D(createPerlinNoise2D(42), 1.25, 2.5);
    const sampleB = fractalNoise2D(createPerlinNoise2D(42), 1.25, 2.5);
    const sampleC = fractalNoise2D(createPerlinNoise2D(43), 1.25, 2.5);

    expect(sampleA).toBe(sampleB);
    expect(sampleA).not.toBe(sampleC);
  });

  it("repeats the same terrain layout for the same seed and map type", () => {
    const first = generateHexMap(10, 10, { mapType: "pangaea", seed: 42 });
    const second = generateHexMap(10, 10, { mapType: "pangaea", seed: 42 });
    const third = generateHexMap(10, 10, { mapType: "continents", seed: 42 });

    expect(buildTerrainSignature(first)).toBe(buildTerrainSignature(second));
    expect(buildTerrainSignature(first)).not.toBe(buildTerrainSignature(third));
  });

  it("keeps pangaea cores land-heavy and map edges ocean-biased", () => {
    const snapshot = generateWorldSnapshot(20, 20, { mapType: "pangaea", seed: 42 });

    expect(snapshot.summary.centerLandRatio).toBeGreaterThan(0.6);
    expect(snapshot.summary.edgeWaterRatio).toBeGreaterThan(0.55);
  });

  it("generates rivers that start in highlands and terminate at water", () => {
    const snapshot = generateWorldSnapshot(10, 10, { mapType: "pangaea", seed: 42 });
    const map = snapshot.map;
    let riverEdgeCount = 0;
    let highlandRiverTileCount = 0;
    let coastlineRiverEdgeCount = 0;

    for (const tile of Object.values(snapshot.debug)) {
      if (tile.hasRiver && (tile.elevation > 0.45 || tile.mountainSignal > 0.58)) {
        highlandRiverTileCount += 1;
      }
    }

    for (const tile of Object.values(map)) {
      const edges = tile.edges ?? createHexEdges();

      for (const [edge, offset] of Object.entries(OWNED_EDGE_OFFSETS) as Array<[
        keyof typeof OWNED_EDGE_OFFSETS,
        { readonly q: number; readonly r: number },
      ]>) {
        if (edges[edge] !== "river") continue;

        riverEdgeCount += 1;
        const neighbor = map[`${tile.coord.q + offset.q},${tile.coord.r + offset.r}`];
        if (!neighbor) continue;

        if (
          tile.feature === "mountains"
          || tile.feature === "hills"
          || neighbor.feature === "mountains"
          || neighbor.feature === "hills"
        ) {
          highlandRiverTileCount += 1;
        }

        if (isWaterTerrain(tile.baseTerrain) || isWaterTerrain(neighbor.baseTerrain)) {
          coastlineRiverEdgeCount += 1;
        }
      }
    }

    expect(riverEdgeCount).toBeGreaterThan(0);
    expect(highlandRiverTileCount).toBeGreaterThan(0);
    expect(coastlineRiverEdgeCount).toBeGreaterThan(0);
  });

  it("does not generate owned edges that point off the map", () => {
    const width = 10;
    const height = 10;
    const map = generateHexMap(width, height, { mapType: "pangaea", seed: 42 });

    for (const tile of Object.values(map)) {
      if (tile.coord.q === width - 1) {
        expect(tile.edges?.E).toBe("flat");
        expect(tile.edges?.NE).toBe("flat");
      }

      if (tile.coord.r === 0) {
        expect(tile.edges?.NE).toBe("flat");
      }

      if (tile.coord.r === height - 1) {
        expect(tile.edges?.SE).toBe("flat");
      }
    }
  });

  it("keeps pangaea and continents within healthy land ratios across sampled seeds", () => {
    const settings = [
      { mapType: "pangaea" as const, seed: 7 },
      { mapType: "pangaea" as const, seed: 42 },
      { mapType: "continents" as const, seed: 7 },
      { mapType: "continents" as const, seed: 42 },
      { mapType: "continents" as const, seed: 1337 },
    ];

    for (const worldgen of settings) {
      const snapshot = generateWorldSnapshot(24, 24, worldgen);

      if (worldgen.mapType === "pangaea") {
        expect(snapshot.summary.landRatio).toBeGreaterThan(0.35);
        expect(snapshot.summary.centerLandRatio).toBeGreaterThan(0.58);
      } else {
        expect(snapshot.summary.landRatio).toBeGreaterThan(0.12);
        expect(snapshot.summary.landRatio).toBeLessThan(0.4);
        expect(snapshot.summary.landClusters).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it("preserves climate spread and non-degenerate rivers in generated worlds", () => {
    const settings = [
      { mapType: "pangaea" as const, seed: 42 },
      { mapType: "continents" as const, seed: 42 },
      { mapType: "continents" as const, seed: 99 },
    ];

    const summaries = settings.map((worldgen) => generateWorldSnapshot(24, 24, worldgen).summary);

    expect(summaries.some((summary) => summary.warmLandTiles > 0)).toBe(true);
    expect(summaries.some((summary) => summary.coldLandTiles > 0)).toBe(true);
    expect(summaries.some((summary) => summary.dryLandTiles > 0)).toBe(true);
    expect(summaries.some((summary) => summary.wetLandTiles > 0)).toBe(true);
    expect(summaries.some((summary) => summary.riverEdges > 2)).toBe(true);

    for (const summary of summaries) {
      expect(summary.riverEdges).toBeLessThan(summary.tileCount / 2);
    }
  });

  it("keeps worldgen summaries deterministic for the same seed and type", () => {
    const first = generateWorldSnapshot(18, 18, { mapType: "continents", seed: 17 });
    const second = generateWorldSnapshot(18, 18, { mapType: "continents", seed: 17 });
    const third = generateWorldSnapshot(18, 18, { mapType: "pangaea", seed: 17 });

    expect(first.summary).toEqual(second.summary);
    expect(first.spawnRecommendations).toEqual(second.spawnRecommendations);
    expect(buildTerrainSignature(first.map)).not.toBe(buildTerrainSignature(third.map));
  });

  it("places generated resources only on improvable tiles and spans multiple categories", () => {
    const snapshot = generateWorldSnapshot(24, 24, { mapType: "continents", seed: 42 });
    const generatedResources = Object.values(snapshot.map).filter((tile) => tile.resource !== null);

    expect(generatedResources.length).toBeGreaterThan(8);

    for (const tile of generatedResources) {
      const canImprove = IMPROVEMENT_TYPES_TO_PROBE.some(
        (improvementType) => validateImprovementPlacement(tile, improvementType) === null,
      );

      expect(canImprove).toBe(true);
    }

    expect(Object.keys(snapshot.summary.resourceCounts).length).toBeGreaterThan(4);
    expect(
      Object.keys(snapshot.summary.resourceCounts).some((resource) => ["iron", "horses", "niter", "coal", "oil"].includes(resource)),
    ).toBe(true);
  });
});
