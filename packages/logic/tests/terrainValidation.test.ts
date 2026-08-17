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
import {
  createHexEdges,
  isHillRelief,
  isMountainRelief,
  isWaterTerrain,
  resolveTileRelief,
  type Tile,
} from "@civ/types";
import { generateHexMap, generateWorldSnapshot, resolveBaseTerrain, resolveProvisionalFeature } from "../src/worldgen";
import { validateImprovementPlacement } from "../src/utils/improvementValidation";
import { validateTileConfiguration, validateTileSnapshot } from "../src/utils/terrainValidation";
import { computeWorldBounds, computeWorldBoundsFromMapData } from "../../../apps/engine/src/constants";

const ZERO_YIELDS = {
  food: 0,
  production: 0,
  gold: 0,
  science: 0,
  culture: 0,
  faith: 0,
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
        resolveTileRelief(tile),
        tile.feature,
        edges.NE,
        edges.E,
        edges.SE,
      ].join(":");
    })
    .join("|");
}

function getTerrainClusterSizes(
  snapshot: ReturnType<typeof generateWorldSnapshot>,
  terrain: Tile["baseTerrain"],
): number[] {
  const visited = new Set<string>();
  const sizes: number[] = [];

  for (const tile of Object.values(snapshot.map)) {
    if (visited.has(tile.hex_id) || tile.baseTerrain !== terrain) continue;

    const queue = [tile];
    let size = 0;
    visited.add(tile.hex_id);

    while (queue.length > 0) {
      const current = queue.shift()!;
      size += 1;

      for (const neighborHexId of [
        `${current.coord.q + 1},${current.coord.r}`,
        `${current.coord.q - 1},${current.coord.r}`,
        `${current.coord.q},${current.coord.r + 1}`,
        `${current.coord.q},${current.coord.r - 1}`,
        `${current.coord.q + 1},${current.coord.r - 1}`,
        `${current.coord.q - 1},${current.coord.r + 1}`,
      ]) {
        const neighbor = snapshot.map[neighborHexId];
        if (!neighbor || neighbor.baseTerrain !== terrain || visited.has(neighbor.hex_id)) continue;
        visited.add(neighbor.hex_id);
        queue.push(neighbor);
      }
    }

    sizes.push(size);
  }

  return sizes.sort((a, b) => a - b);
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

  it("accepts woods, rainforest, and volcanic soil on hill relief", () => {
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
        FEATURE_TYPE_IDS.rainforest,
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

  it("rejects rainforest on non-plains terrain", () => {
    const result = validateTileConfiguration(
      TERRAIN_TYPE_IDS.grassland,
      0.58,
      FEATURE_TYPE_IDS.rainforest,
    );

    expect(result.isValid).toBe(false);
    expect(result.reason).toMatch(/plains or plains hills/i);
  });

  it("rejects woods on desert flat and hill relief", () => {
    const flatResult = validateTileConfiguration(
      TERRAIN_TYPE_IDS.desert,
      0.32,
      FEATURE_TYPE_IDS.woods,
    );
    const hillResult = validateTileConfiguration(
      TERRAIN_TYPE_IDS.desert,
      0.58,
      FEATURE_TYPE_IDS.woods,
    );

    expect(flatResult.isValid).toBe(false);
    expect(flatResult.reason).toMatch(/desert or snow/i);
    expect(hillResult.isValid).toBe(false);
    expect(hillResult.reason).toMatch(/desert or snow/i);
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

describe("terrain feature resolution", () => {
  it("keeps hot saturated tropics on a plains foundation for rainforest pairing", () => {
    expect(resolveBaseTerrain(0.58, 0.7, 0.8)).toBe("plains");
    expect(resolveBaseTerrain(0.58, 0.68, 0.6)).toBe("plains");
    expect(resolveBaseTerrain(0.58, 0.46, 0.8)).toBe("grassland");
  });

  it("prefers rainforest for hot humid tropics while keeping cooler saturated grassland marshy", () => {
    expect(
      resolveProvisionalFeature(
        "plains",
        "flat",
        0.22,
        0.18,
        0.68,
        0.84,
        1,
        1,
      ),
    ).toBe("rainforest");

    expect(
      resolveProvisionalFeature(
        "grassland",
        "flat",
        0.22,
        0.18,
        0.46,
        0.84,
        1,
        1,
      ),
    ).toBe("marsh");
  });

  it("lets tropical rainforest bias promote humid hot tiles without globally raising rainforest density", () => {
    expect(
      resolveProvisionalFeature(
        "plains",
        "flat",
        0.22,
        0.18,
        0.67,
        0.61,
        1,
        0,
      ),
    ).toBe("woods");

    expect(
      resolveProvisionalFeature(
        "plains",
        "flat",
        0.22,
        0.18,
        0.67,
        0.61,
        1,
        1.8,
      ),
    ).toBe("rainforest");
  });

  it("allows wooded and rainforest hills as separate relief-plus-feature outcomes", () => {
    expect(
      resolveProvisionalFeature(
        "plains",
        "hills",
        0.22,
        0.18,
        0.58,
        0.62,
        1,
        1,
      ),
    ).toBe("woods");

    expect(
      resolveProvisionalFeature(
        "plains",
        "hills",
        0.22,
        0.18,
        0.69,
        0.72,
        1,
        1,
      ),
    ).toBe("rainforest");
  });

  it("keeps hot humid grassland out of rainforest legality", () => {
    expect(
      resolveProvisionalFeature(
        "grassland",
        "hills",
        0.22,
        0.18,
        0.69,
        0.72,
        1,
        1,
      ),
    ).toBe("woods");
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

  it("preserves rectangular worldgen coordinates in row-major order", () => {
    const makeTile = (hexId: string, q: number, r: number): Tile => ({
      hex_id: hexId,
      coord: { q, r },
      baseTerrain: "grassland",
      feature: "none",
      yields: ZERO_YIELDS,
      ownerId: null,
      improvement: null,
      unitIds: [],
      cityId: null,
    });
    const buffer = generateMapBuffer(2, 3, {
      "0,0": makeTile("0,0", 0, 0),
      "1,0": makeTile("1,0", 1, 0),
      "0,1": makeTile("0,1", 0, 1),
      "1,1": makeTile("1,1", 1, 1),
      "0,2": makeTile("0,2", 0, 2),
      "1,2": makeTile("1,2", 1, 2),
    });

    const expectedCoords = [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
      [0, 2],
      [1, 2],
    ] as const;

    expectedCoords.forEach(([q, r], index) => {
      const offset = index * TILE_BUFFER_STRIDE;
      expect(buffer[offset + TILE_BUFFER_OFFSETS.q]).toBe(q);
      expect(buffer[offset + TILE_BUFFER_OFFSETS.r]).toBe(r);
      expect(buffer[offset + TILE_BUFFER_OFFSETS.terrainType]).toBe(TERRAIN_TYPE_IDS.grassland);
      expect(buffer[offset + TILE_BUFFER_OFFSETS.elevation]).toBeCloseTo(0.38, 5);
      expect(buffer[offset + TILE_BUFFER_OFFSETS.featureType]).toBe(FEATURE_TYPE_IDS.none);
      expect(buffer[offset + TILE_BUFFER_OFFSETS.visibility]).toBe(2);
      expect(buffer[offset + TILE_BUFFER_OFFSETS.edgeMask]).toBe(0);
      expect(buffer[offset + TILE_BUFFER_OFFSETS.resourceId]).toBe(0);
    });
  });
});

describe("engine bounds", () => {
  it("derives world bounds from actual map coordinates instead of the legacy staggered grid", () => {
    const mapData = {
      "0,0": { coord: { q: 0, r: 0 } },
      "1,0": { coord: { q: 1, r: 0 } },
      "0,1": { coord: { q: 0, r: 1 } },
      "1,1": { coord: { q: 1, r: 1 } },
      "0,2": { coord: { q: 0, r: 2 } },
      "1,2": { coord: { q: 1, r: 2 } },
    };

    const actualBounds = computeWorldBoundsFromMapData(mapData);
    const legacyBounds = computeWorldBounds(2, 3);

    expect(actualBounds).not.toBeNull();
    expect(actualBounds?.mapWidth).toBe(2);
    expect(actualBounds?.mapHeight).toBe(3);
    expect(actualBounds?.centerX).not.toBe(legacyBounds.centerX);
    expect(actualBounds?.centerX).toBeGreaterThan(legacyBounds.centerX);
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

  it("preserves deterministic wrapped world generation", () => {
    const first = generateWorldSnapshot(18, 18, { mapType: "continents", seed: 42, isWrapped: true });
    const second = generateWorldSnapshot(18, 18, { mapType: "continents", seed: 42, isWrapped: true });

    expect(buildTerrainSignature(first.map)).toBe(buildTerrainSignature(second.map));
    expect(JSON.stringify(first.spawnRecommendations)).toBe(JSON.stringify(second.spawnRecommendations));
    expect(first.worldgen.isWrapped).toBe(true);
    expect(second.worldgen.isWrapped).toBe(true);
  });

  it("keeps pangaea cores land-heavy and map edges ocean-biased", () => {
    const snapshot = generateWorldSnapshot(20, 20, { mapType: "pangaea", seed: 42 });

    expect(snapshot.summary.centerLandRatio).toBeGreaterThan(0.6);
    expect(snapshot.summary.edgeWaterRatio).toBeGreaterThan(0.55);
  });

  it("generates rivers that start in highlands", () => {
    const snapshot = generateWorldSnapshot(18, 18, { mapType: "pangaea", seed: 42 });
    const map = snapshot.map;
    let riverEdgeCount = 0;
    let highlandRiverTileCount = 0;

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
          isMountainRelief(tile)
          || isHillRelief(tile)
          || isMountainRelief(neighbor)
          || isHillRelief(neighbor)
        ) {
          highlandRiverTileCount += 1;
        }
      }
    }

    expect(riverEdgeCount).toBeGreaterThan(0);
    expect(highlandRiverTileCount).toBeGreaterThan(0);
  });

  it("limits off-map owned edges to river outlets instead of arbitrary cliffs", () => {
    const width = 10;
    const height = 10;
    const map = generateHexMap(width, height, { mapType: "pangaea", seed: 42 });

    for (const tile of Object.values(map)) {
      const columnIndex = tile.coord.q + Math.floor(tile.coord.r / 2);

      if (columnIndex === width - 1) {
        expect(tile.edges?.E).toBe("flat");
        expect(tile.edges?.NE).toBe("flat");
      }

      if (tile.coord.r === 0) {
        expect(["flat", "river"]).toContain(tile.edges?.NE ?? "flat");
      }

      if (tile.coord.r === height - 1) {
        expect(["flat", "river"]).toContain(tile.edges?.SE ?? "flat");
      }
    }
  });

  it("does not stamp autogenerated cliff edges into generated worlds", () => {
    const snapshots = [
      generateWorldSnapshot(24, 24, { mapType: "pangaea", seed: 42 }),
      generateWorldSnapshot(24, 24, { mapType: "continents", seed: 42 }),
      generateWorldSnapshot(24, 24, { mapType: "archipelago", seed: 8219867, mapSize: 24 }),
    ];

    for (const snapshot of snapshots) {
      expect(snapshot.summary.cliffEdges).toBe(0);

      for (const tile of Object.values(snapshot.map)) {
        const edges = createHexEdges(tile.edges);
        expect(Object.values(edges)).not.toContain("cliff");
      }
    }
  });

  it("uses a row-shifted axial footprint for non-wrapped maps", () => {
    const snapshot = generateWorldSnapshot(8, 8, { mapType: "pangaea", seed: 42 });

    expect(snapshot.map["0,0"]).toBeDefined();
    expect(snapshot.map["-1,2"]).toBeDefined();
    expect(snapshot.map["-3,7"]).toBeDefined();
    expect(snapshot.map["4,7"]).toBeDefined();
    expect(Object.keys(snapshot.map)).toHaveLength(64);
  });

  it("uses the same rectangular row-shifted footprint for wrapped maps", () => {
    const snapshot = generateWorldSnapshot(8, 8, { mapType: "continents", seed: 42, isWrapped: true });

    expect(snapshot.map["0,0"]).toBeDefined();
    expect(snapshot.map["-1,2"]).toBeDefined();
    expect(snapshot.map["-3,7"]).toBeDefined();
    expect(snapshot.map["4,7"]).toBeDefined();
    expect(Object.keys(snapshot.map)).toHaveLength(64);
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

  it("gives a known continents seed a taller north-south primary landmass", () => {
    const snapshot = generateWorldSnapshot(24, 24, { mapType: "continents", seed: 42 });
    const visited = new Set<string>();
    let tallestClusterRatio = 0;

    for (const tile of Object.values(snapshot.map)) {
      if (visited.has(tile.hex_id) || isWaterTerrain(tile.baseTerrain)) continue;

      const queue = [tile];
      let minQ = tile.coord.q;
      let maxQ = tile.coord.q;
      let minR = tile.coord.r;
      let maxR = tile.coord.r;

      visited.add(tile.hex_id);

      while (queue.length > 0) {
        const current = queue.shift()!;
        minQ = Math.min(minQ, current.coord.q);
        maxQ = Math.max(maxQ, current.coord.q);
        minR = Math.min(minR, current.coord.r);
        maxR = Math.max(maxR, current.coord.r);

        for (const [dq, dr] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
          [1, -1],
          [-1, 1],
        ] as const) {
          const neighbor = snapshot.map[`${current.coord.q + dq},${current.coord.r + dr}`];
          if (!neighbor || visited.has(neighbor.hex_id) || isWaterTerrain(neighbor.baseTerrain)) continue;
          visited.add(neighbor.hex_id);
          queue.push(neighbor);
        }
      }

      const widthSpan = (maxQ - minQ) + 1;
      const heightSpan = (maxR - minR) + 1;
      tallestClusterRatio = Math.max(tallestClusterRatio, heightSpan / widthSpan);
    }

    expect(tallestClusterRatio).toBeGreaterThan(1.1);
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

  it("keeps both pangaea and continents stocked with varied uplands", () => {
    const settings = [
      { mapType: "pangaea" as const, seed: 42 },
      { mapType: "pangaea" as const, seed: 84 },
      { mapType: "continents" as const, seed: 42 },
      { mapType: "continents" as const, seed: 99 },
    ];

    const uplandCounts = settings.map((worldgen) => {
      const snapshot = generateWorldSnapshot(24, 24, worldgen);
      return Object.values(snapshot.map).reduce((counts, tile) => {
        if (isHillRelief(tile)) counts.hills += 1;
        if (isMountainRelief(tile)) counts.mountains += 1;
        return counts;
      }, { hills: 0, mountains: 0 });
    });

    for (const counts of uplandCounts) {
      expect(counts.hills).toBeGreaterThan(12);
      expect(counts.mountains).toBeGreaterThan(0);
    }

    const distinctMountainCounts = new Set(uplandCounts.map((counts) => counts.mountains));
    expect(distinctMountainCounts.size).toBeGreaterThan(1);
    expect(uplandCounts.some((counts) => counts.mountains > 2)).toBe(true);
  });

  it("keeps mountain clumps thinner while extending surrounding uplands", () => {
    const snapshots = [
      generateWorldSnapshot(24, 24, { mapType: "pangaea", seed: 42 }),
      generateWorldSnapshot(24, 24, { mapType: "continents", seed: 42 }),
    ];

    for (const snapshot of snapshots) {
      let maxMountainNeighbors = 0;
      let hillCount = 0;
      let mountainCount = 0;

      for (const tile of Object.values(snapshot.map)) {
        if (isHillRelief(tile)) hillCount += 1;
        if (!isMountainRelief(tile)) continue;
        mountainCount += 1;

        const mountainNeighbors = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
          [1, -1],
          [-1, 1],
        ].reduce((count, [dq, dr]) => {
          const neighbor = snapshot.map[`${tile.coord.q + dq},${tile.coord.r + dr}`];
          return count + (
            neighbor && isMountainRelief(neighbor)
              ? 1
              : 0
          );
        }, 0);

        maxMountainNeighbors = Math.max(maxMountainNeighbors, mountainNeighbors);
      }

      expect(mountainCount).toBeGreaterThan(0);
      expect(hillCount).toBeGreaterThan(mountainCount);
      expect(maxMountainNeighbors).toBeLessThanOrEqual(3);
    }
  });

  it("splits shoreline water into ocean, coast, and inland lakes", () => {
    const pangaea = generateWorldSnapshot(24, 24, { mapType: "pangaea", seed: 42 });
    const continents = generateWorldSnapshot(24, 24, { mapType: "continents", seed: 42 });

    expect(pangaea.summary.oceanTiles).toBeGreaterThan(0);
    expect(pangaea.summary.coastTiles).toBeGreaterThan(0);
    expect(continents.summary.oceanTiles).toBeGreaterThan(0);
    expect(continents.summary.coastTiles).toBeGreaterThan(0);
    expect([pangaea.summary.lakeTiles, continents.summary.lakeTiles].some((count) => count > 0)).toBe(true);
  });

  it("supports composite landmass generation that differs from either base map type", () => {
    const pangaea = generateWorldSnapshot(24, 24, {
      mapType: "pangaea",
      seed: 42,
      mapSize: 24,
    });
    const continents = generateWorldSnapshot(24, 24, {
      mapType: "continents",
      seed: 42,
      mapSize: 24,
    });
    const composite = generateWorldSnapshot(24, 24, {
      mapType: "pangaea",
      secondaryMapType: "continents",
      seed: 42,
      mapSize: 24,
      landmassBlendMode: "quadrants",
      landmassBlendStrength: 1,
    });

    const compositeSignature = buildTerrainSignature(composite.map);
    expect(compositeSignature).not.toBe(buildTerrainSignature(pangaea.map));
    expect(compositeSignature).not.toBe(buildTerrainSignature(continents.map));
  });

  it("fattens tropical bands and improves rainforest share when climate controls are raised", () => {
    const baseline = generateWorldSnapshot(24, 24, {
      mapType: "continents",
      seed: 42,
      mapSize: 24,
    });
    const tropical = generateWorldSnapshot(24, 24, {
      mapType: "continents",
      seed: 42,
      mapSize: 24,
      equatorThickness: 1.8,
      tropicalRainforestBias: 1.55,
    });

    const baselineRainforest = baseline.summary.featureCounts.rainforest ?? 0;
    const baselineWoods = baseline.summary.featureCounts.woods ?? 0;
    const tropicalRainforest = tropical.summary.featureCounts.rainforest ?? 0;
    const tropicalWoods = tropical.summary.featureCounts.woods ?? 0;

    expect(tropical.summary.warmLandTiles).toBeGreaterThanOrEqual(baseline.summary.warmLandTiles);
    expect(tropicalRainforest).toBeGreaterThanOrEqual(baselineRainforest);
    expect(tropicalRainforest).toBeGreaterThan(0);
    expect(
      tropicalWoods / Math.max(1, tropicalRainforest),
    ).toBeLessThanOrEqual(
      baselineWoods / Math.max(1, baselineRainforest),
    );
  });

  it("generates wooded hills and rainforest hills in tropical worldgen outputs", () => {
    const snapshots = [
      generateWorldSnapshot(24, 24, {
        mapType: "continents",
        seed: 42,
        mapSize: 24,
        equatorThickness: 1.8,
        rainforestDensity: 1.55,
        tropicalRainforestBias: 1.35,
      }),
      generateWorldSnapshot(24, 24, {
        mapType: "continents",
        seed: 99,
        mapSize: 24,
        equatorThickness: 1.8,
        rainforestDensity: 1.55,
        tropicalRainforestBias: 1.35,
      }),
    ];

    let woodedHills = 0;
    let rainforestHills = 0;

    for (const snapshot of snapshots) {
      for (const tile of Object.values(snapshot.map)) {
        if (!isHillRelief(tile)) continue;
        if (tile.feature === "woods") woodedHills += 1;
        if (tile.feature === "rainforest") rainforestHills += 1;
      }
    }

    expect(woodedHills).toBeGreaterThan(0);
    expect(rainforestHills).toBeGreaterThan(0);
  });

  it("keeps generated rainforest tiles on plains foundations only", () => {
    const snapshot = generateWorldSnapshot(24, 24, {
      mapType: "continents",
      seed: 42,
      mapSize: 24,
      equatorThickness: 1.8,
      rainforestDensity: 1.55,
      tropicalRainforestBias: 1.35,
    });

    for (const tile of Object.values(snapshot.map)) {
      if (tile.feature !== "rainforest") continue;
      expect(tile.baseTerrain).toBe("plains");
      expect(isMountainRelief(tile)).toBe(false);
    }
  });

  it("keeps generated woods off desert foundations", () => {
    const snapshot = generateWorldSnapshot(24, 24, {
      mapType: "continents",
      seed: 42,
      mapSize: 24,
      equatorThickness: 1.8,
      rainforestDensity: 1.55,
      tropicalRainforestBias: 1.35,
    });

    for (const tile of Object.values(snapshot.map)) {
      if (tile.feature !== "woods") continue;
      expect(tile.baseTerrain).not.toBe("desert");
    }
  });

  it("lets tectonic controls thin mountain bands without removing uplands entirely", () => {
    const broad = generateWorldSnapshot(24, 24, {
      mapType: "continents",
      seed: 42,
      mapSize: 24,
      tectonicPlateDensity: 1.45,
      mountainUpliftFalloff: 1,
    });
    const spined = generateWorldSnapshot(24, 24, {
      mapType: "continents",
      seed: 42,
      mapSize: 24,
      tectonicPlateDensity: 1.45,
      mountainUpliftFalloff: 2.4,
    });

    const broadMountains = broad.summary.reliefCounts.mountains ?? 0;
    const spinedMountains = spined.summary.reliefCounts.mountains ?? 0;

    expect((broad.summary.reliefCounts.hills ?? 0) + broadMountains).toBeGreaterThan(0);
    expect((spined.summary.reliefCounts.hills ?? 0) + spinedMountains).toBeGreaterThan(0);
    expect(spinedMountains).toBeLessThanOrEqual(broadMountains);
  });

  it("adds inland lake size variety when lake controls are raised", () => {
    const baseline = generateWorldSnapshot(24, 24, {
      mapType: "continents",
      seed: 42,
      mapSize: 24,
      inlandLakeDensity: 1,
      inlandLakeVariation: 0,
    });
    const varied = generateWorldSnapshot(24, 24, {
      mapType: "continents",
      seed: 42,
      mapSize: 24,
      inlandLakeDensity: 1.5,
      inlandLakeVariation: 1.35,
    });

    const baselineLakeClusters = getTerrainClusterSizes(baseline, "lake");
    const variedLakeClusters = getTerrainClusterSizes(varied, "lake");

    expect(varied.summary.lakeTiles).toBeGreaterThanOrEqual(baseline.summary.lakeTiles);
    expect(Math.max(0, ...variedLakeClusters)).toBeGreaterThanOrEqual(Math.max(0, ...baselineLakeClusters));
    expect(variedLakeClusters.some((size) => size > 1)).toBe(true);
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
