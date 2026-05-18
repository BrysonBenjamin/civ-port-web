import { describe, expect, it } from "vitest";
import { getEdgesFromVertex, getHexVertices, getOwnedEdgeVertices } from "@civ/math";
import {
  createHexEdges,
  isHillRelief,
  isWaterTerrain,
  resolveTileRelief,
  type BaseTerrainType,
  type Tile,
} from "@civ/types";
import { generateWorldSnapshot } from "../src/worldgen";

const OWNED_EDGE_OFFSETS = {
  NE: { q: 1, r: -1 },
  E: { q: 1, r: 0 },
  SE: { q: 0, r: 1 },
} as const;

function buildRiverSignature(snapshot: ReturnType<typeof generateWorldSnapshot>): string {
  return Object.values(snapshot.map)
    .sort((a, b) => a.hex_id.localeCompare(b.hex_id))
    .map((tile) => {
      const edges = tile.edges ?? createHexEdges();
      return `${tile.hex_id}:${tile.baseTerrain}:${resolveTileRelief(tile)}:${tile.feature}:${edges.NE}:${edges.E}:${edges.SE}`;
    })
    .join("|");
}

function getAverage(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
}

function countTiles(
  snapshot: ReturnType<typeof generateWorldSnapshot>,
  predicate: (tile: Tile) => boolean,
): number {
  return Object.values(snapshot.map).filter(predicate).length;
}

function getTouchingTerrainTypes(
  snapshot: ReturnType<typeof generateWorldSnapshot>,
  vertexId: string,
): string[] {
  const [x, z] = vertexId.split(",").map(Number);
  const touching = new Map<string, string>();

  for (const edge of getEdgesFromVertex({ id: vertexId, x, z })) {
    for (const hexId of edge.adjacentHexIds) {
      const tile = snapshot.map[hexId];
      if (tile) {
        touching.set(hexId, tile.baseTerrain);
      }
    }
  }

  return [...touching.values()];
}

function getRiverComponentSizes(
  snapshot: ReturnType<typeof generateWorldSnapshot>,
): number[] {
  const vertexGraph = new Map<string, Set<string>>();

  for (const tile of Object.values(snapshot.map)) {
    const edges = tile.edges ?? createHexEdges();

    for (const edge of ["NE", "E", "SE"] as const) {
      if (edges[edge] !== "river") continue;

      const [start, end] = getOwnedEdgeVertices(tile.coord, edge);

      const startNeighbors = vertexGraph.get(start.id) ?? new Set<string>();
      startNeighbors.add(end.id);
      vertexGraph.set(start.id, startNeighbors);

      const endNeighbors = vertexGraph.get(end.id) ?? new Set<string>();
      endNeighbors.add(start.id);
      vertexGraph.set(end.id, endNeighbors);
    }
  }

  const visitedVertices = new Set<string>();
  const componentSizes: number[] = [];

  for (const vertexId of vertexGraph.keys()) {
    if (visitedVertices.has(vertexId)) continue;

    const queue = [vertexId];
    let edgeCount = 0;
    visitedVertices.add(vertexId);

    while (queue.length > 0) {
      const current = queue.shift()!;
      const neighbors = vertexGraph.get(current) ?? new Set<string>();
      edgeCount += neighbors.size;

      for (const neighbor of neighbors) {
        if (visitedVertices.has(neighbor)) continue;
        visitedVertices.add(neighbor);
        queue.push(neighbor);
      }
    }

    componentSizes.push(edgeCount / 2);
  }

  return componentSizes.sort((a, b) => a - b);
}

function getRiverComponentStats(
  snapshot: ReturnType<typeof generateWorldSnapshot>,
): Array<{ vertexCount: number; edgeCount: number }> {
  const vertexGraph = new Map<string, Set<string>>();

  for (const tile of Object.values(snapshot.map)) {
    const edges = tile.edges ?? createHexEdges();

    for (const edge of ["NE", "E", "SE"] as const) {
      if (edges[edge] !== "river") continue;

      const [start, end] = getOwnedEdgeVertices(tile.coord, edge);

      const startNeighbors = vertexGraph.get(start.id) ?? new Set<string>();
      startNeighbors.add(end.id);
      vertexGraph.set(start.id, startNeighbors);

      const endNeighbors = vertexGraph.get(end.id) ?? new Set<string>();
      endNeighbors.add(start.id);
      vertexGraph.set(end.id, endNeighbors);
    }
  }

  const visitedVertices = new Set<string>();
  const stats: Array<{ vertexCount: number; edgeCount: number }> = [];

  for (const vertexId of vertexGraph.keys()) {
    if (visitedVertices.has(vertexId)) continue;

    const queue = [vertexId];
    let vertexCount = 0;
    let edgeCount = 0;
    visitedVertices.add(vertexId);

    while (queue.length > 0) {
      const current = queue.shift()!;
      const neighbors = vertexGraph.get(current) ?? new Set<string>();
      vertexCount += 1;
      edgeCount += neighbors.size;

      for (const neighbor of neighbors) {
        if (visitedVertices.has(neighbor)) continue;
        visitedVertices.add(neighbor);
        queue.push(neighbor);
      }
    }

    stats.push({
      vertexCount,
      edgeCount: edgeCount / 2,
    });
  }

  return stats;
}

describe("vertex hydrology helpers", () => {
  it("shares canonical vertex identities across neighboring hexes", () => {
    const center = getHexVertices({ q: 0, r: 0 });
    const east = getHexVertices({ q: 1, r: 0 });
    const northEast = getHexVertices({ q: 1, r: -1 });

    expect(center.topRight.id).toBe(east.left.id);
    expect(center.bottomRight.id).toBe(northEast.left.id);
  });

  it("limits each vertex to at most three incident edges", () => {
    const vertex = getHexVertices({ q: 0, r: 0 }).topRight;
    const incidentEdges = getEdgesFromVertex(vertex);

    expect(incidentEdges.length).toBeLessThanOrEqual(3);
    expect(incidentEdges.length).toBe(3);
    expect(incidentEdges.some((edge) => edge.ownerHexId === "0,0" && edge.edge === "SE")).toBe(true);
    expect(incidentEdges.some((edge) => edge.ownerHexId === "0,0" && edge.edge === "E")).toBe(true);
  });
});

describe("vertex-based river generation", () => {
  it("stays deterministic for the same seed and river density", () => {
    const first = generateWorldSnapshot(18, 18, { mapType: "continents", seed: 42, riverDensity: 1.2 });
    const second = generateWorldSnapshot(18, 18, { mapType: "continents", seed: 42, riverDensity: 1.2 });

    expect(buildRiverSignature(first)).toBe(buildRiverSignature(second));
    expect(first.summary).toEqual(second.summary);
  });

  it("changes river counts when river density changes while keeping terrain deterministic", () => {
    const sparse = generateWorldSnapshot(24, 24, { mapType: "pangaea", seed: 42, riverDensity: 0.45 });
    const dense = generateWorldSnapshot(24, 24, { mapType: "pangaea", seed: 42, riverDensity: 1.8 });

    expect(dense.summary.riverEdges).toBeGreaterThan(sparse.summary.riverEdges);
    expect(dense.summary.terrainCounts).toEqual(sparse.summary.terrainCounts);
  });

  it("keeps accepted river paths above the minimum length gate", () => {
    const snapshots = [
      generateWorldSnapshot(24, 24, { mapType: "pangaea", seed: 42, riverDensity: 1.2 }),
      generateWorldSnapshot(24, 24, { mapType: "continents", seed: 42, riverDensity: 1.2 }),
      generateWorldSnapshot(24, 24, { mapType: "continents", seed: 99, riverDensity: 1.4 }),
    ];

    for (const snapshot of snapshots) {
      expect(snapshot.riverPaths.length).toBe(snapshot.summary.riverSources);
      expect(snapshot.riverPaths.length).toBeGreaterThan(0);
      expect(Math.min(...snapshot.riverPaths.map((path) => path.edgeCount))).toBeGreaterThanOrEqual(4);
      expect(snapshot.riverPaths.every((path) => (
        path.segments.length === path.edgeCount
        && path.segments[0]?.stepIndex === 0
        && path.segments[path.segments.length - 1]?.stepIndex === path.edgeCount - 1
      ))).toBe(true);
    }
  });

  it("suppresses isolated micro-river components", () => {
    const snapshots = [
      generateWorldSnapshot(24, 24, { mapType: "pangaea", seed: 42, riverDensity: 1.2 }),
      generateWorldSnapshot(24, 24, { mapType: "continents", seed: 42, riverDensity: 1.2 }),
      generateWorldSnapshot(24, 24, { mapType: "continents", seed: 99, riverDensity: 1.4 }),
    ];

    for (const snapshot of snapshots) {
      const componentSizes = getRiverComponentSizes(snapshot);
      expect(componentSizes.length).toBeGreaterThan(0);
      expect(componentSizes.every((size) => size >= 4)).toBe(true);
    }
  });

  it("keeps river components acyclic", () => {
    const snapshots = [
      generateWorldSnapshot(24, 24, { mapType: "pangaea", seed: 42, riverDensity: 1.2 }),
      generateWorldSnapshot(24, 24, { mapType: "continents", seed: 42, riverDensity: 1.2 }),
      generateWorldSnapshot(24, 24, { mapType: "continents", seed: 99, riverDensity: 1.4 }),
    ];

    for (const snapshot of snapshots) {
      const componentStats = getRiverComponentStats(snapshot);
      expect(componentStats.length).toBeGreaterThan(0);

      for (const component of componentStats) {
        expect(component.edgeCount).toBe(component.vertexCount - 1);
      }
    }
  });

  it("reports river source and termination diagnostics", () => {
    const snapshot = generateWorldSnapshot(24, 24, { mapType: "continents", seed: 42, riverDensity: 1.2 });

    expect(snapshot.summary.riverSources).toBeGreaterThan(0);
    expect(snapshot.riverPaths.length).toBe(snapshot.summary.riverSources);
    expect(
      snapshot.summary.riverWaterTerminations
      + snapshot.summary.riverConfluenceTerminations
      + snapshot.summary.riverOutletTerminations
      + snapshot.summary.riverLakeTerminations,
    ).toBe(snapshot.summary.riverSources);
    expect(snapshot.summary.averageRiverLength).toBeGreaterThan(0);

    const sourceTiles = Object.values(snapshot.debug).filter((tile) => tile.riverSourceScore !== null);
    const terminationTiles = Object.values(snapshot.debug).filter((tile) => tile.riverTermination !== null);

    expect(sourceTiles.length).toBe(snapshot.summary.riverSources);
    expect(terminationTiles.length).toBeGreaterThan(0);
    expect(sourceTiles.every((tile) => (tile.riverPathLength ?? 0) > 0)).toBe(true);
    expect(sourceTiles.every((tile) => tile.riverFlowProgress === 0)).toBe(true);
    expect(terminationTiles.every((tile) => tile.riverFlowProgress === 1)).toBe(true);
  });

  it("biases source selection toward wetter uplands", () => {
    const snapshots = [
      generateWorldSnapshot(24, 24, { mapType: "pangaea", seed: 42, riverDensity: 1.2 }),
      generateWorldSnapshot(24, 24, { mapType: "continents", seed: 42, riverDensity: 1.2 }),
      generateWorldSnapshot(24, 24, { mapType: "continents", seed: 99, riverDensity: 1.4 }),
    ];

    const deltas = snapshots.map((snapshot) => {
      const sourceTiles = Object.values(snapshot.debug).filter((tile) => tile.riverSourceScore !== null);
      const uplandTiles = Object.values(snapshot.debug).filter((tile) => (
        !isWaterTerrain(tile.baseTerrain)
        && (tile.mountainSignal > 0.58 || tile.tectonicPressure > 0.45 || tile.heightValue > 0.56)
      ));

      expect(sourceTiles.length).toBeGreaterThan(0);
      expect(sourceTiles.every((tile) => tile.riverFlowProgress === 0)).toBe(true);
      expect(uplandTiles.length).toBeGreaterThan(0);

      return getAverage(sourceTiles.map((tile) => tile.moisture)) - getAverage(uplandTiles.map((tile) => tile.moisture));
    });

    expect(deltas.every((delta) => delta > -0.12)).toBe(true);
  });

  it("produces non-degenerate mountain and hill variety across map types", () => {
    const snapshots = [
      generateWorldSnapshot(24, 24, { mapType: "pangaea", seed: 42, riverDensity: 1.2 }),
      generateWorldSnapshot(24, 24, { mapType: "pangaea", seed: 99, riverDensity: 1.2 }),
      generateWorldSnapshot(24, 24, { mapType: "continents", seed: 42, riverDensity: 1.2 }),
      generateWorldSnapshot(24, 24, { mapType: "continents", seed: 99, riverDensity: 1.2 }),
    ];

    const uplandCounts = snapshots.map((snapshot) => (
      countTiles(snapshot, (tile) => isHillRelief(tile) || resolveTileRelief(tile) === "mountains")
    ));

    expect(uplandCounts.every((count) => count > 0)).toBe(true);
    expect(new Set(uplandCounts).size).toBeGreaterThan(1);
  });

  it("terminates river networks into water, lakes, or map outlets", () => {
    const snapshots = [
      generateWorldSnapshot(20, 20, { mapType: "continents", seed: 17, riverDensity: 1.4 }),
      generateWorldSnapshot(20, 20, { mapType: "continents", seed: 42, riverDensity: 1.4 }),
      generateWorldSnapshot(20, 20, { mapType: "pangaea", seed: 42, riverDensity: 1.2 }),
    ];
    let totalRiverEdges = 0;
    let terminatingEndpointCount = 0;

    for (const snapshot of snapshots) {
      totalRiverEdges += snapshot.summary.riverEdges;
      const riverVertexDegree = new Map<string, number>();

      for (const tile of Object.values(snapshot.map)) {
        const edges = tile.edges ?? createHexEdges();

        for (const edge of Object.keys(OWNED_EDGE_OFFSETS) as Array<keyof typeof OWNED_EDGE_OFFSETS>) {
          if (edges[edge] !== "river") continue;

          for (const vertex of getOwnedEdgeVertices(tile.coord, edge)) {
            riverVertexDegree.set(vertex.id, (riverVertexDegree.get(vertex.id) ?? 0) + 1);
          }
        }
      }

      for (const [vertexId, degree] of riverVertexDegree) {
        if (degree !== 1) continue;

        const touchingTerrain = getTouchingTerrainTypes(snapshot, vertexId);
        if (touchingTerrain.length < 3 || touchingTerrain.some((terrain) => isWaterTerrain(terrain as BaseTerrainType))) {
          terminatingEndpointCount += 1;
        }
      }
    }

    expect(totalRiverEdges).toBeGreaterThan(0);
    expect(terminatingEndpointCount).toBeGreaterThan(0);
  });

  it("can form inland lakes from basin traps and treats them as water", () => {
    const snapshots = Array.from({ length: 48 }, (_, index) => (
      generateWorldSnapshot(22, 22, { mapType: "continents", seed: index + 1, riverDensity: 2.2 })
    ));
    const withLake = snapshots.find((snapshot) => snapshot.summary.lakeTiles > 0);

    expect(withLake).toBeDefined();

    const lakeTiles = Object.values(withLake!.map).filter((tile) => tile.baseTerrain === "lake");
    expect(lakeTiles.length).toBe(withLake!.summary.lakeTiles);
    expect(lakeTiles.every((tile) => isWaterTerrain(tile.baseTerrain))).toBe(true);
    expect(lakeTiles.every((tile) => tile.feature === "none" || tile.feature === "ice")).toBe(true);
  });

  it("only places floodplains on flat river-fed fertile land", () => {
    const snapshots = [
      generateWorldSnapshot(24, 24, { mapType: "pangaea", seed: 42, riverDensity: 1.5 }),
      generateWorldSnapshot(24, 24, { mapType: "pangaea", seed: 77, riverDensity: 1.5 }),
      generateWorldSnapshot(24, 24, { mapType: "continents", seed: 42, riverDensity: 1.5 }),
    ];
    const floodplains = snapshots.flatMap((snapshot) => (
      Object.values(snapshot.map)
        .filter((tile) => tile.feature === "floodplains")
        .map((tile) => ({ tile, debug: snapshot.debug[tile.hex_id] }))
    ));

    expect(floodplains.length).toBeGreaterThan(0);

    for (const { tile, debug } of floodplains) {
      expect(["desert", "plains", "grassland"]).toContain(tile.baseTerrain);
      expect(tile.elevation ?? 1).toBeLessThanOrEqual(0.45);
      expect(Object.values(tile.edges ?? createHexEdges())).toContain("river");
      expect(debug?.riverFlowProgress ?? 0).toBeGreaterThanOrEqual(0.18);
    }
  });
});
