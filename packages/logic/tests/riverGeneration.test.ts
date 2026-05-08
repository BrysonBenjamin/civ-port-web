import { describe, expect, it } from "vitest";
import { getEdgesFromVertex, getHexVertices, getOwnedEdgeVertices } from "@civ/math";
import { createHexEdges, isWaterTerrain, type BaseTerrainType } from "@civ/types";
import { generateWorldSnapshot } from "../src/state/initial";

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
      return `${tile.hex_id}:${tile.baseTerrain}:${tile.feature}:${edges.NE}:${edges.E}:${edges.SE}`;
    })
    .join("|");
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

        for (const [edge, offset] of Object.entries(OWNED_EDGE_OFFSETS) as Array<[
          keyof typeof OWNED_EDGE_OFFSETS,
          { readonly q: number; readonly r: number },
        ]>) {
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
    const snapshot = generateWorldSnapshot(24, 24, { mapType: "pangaea", seed: 42, riverDensity: 1.5 });
    const floodplains = Object.values(snapshot.map).filter((tile) => tile.feature === "floodplains");

    expect(floodplains.length).toBeGreaterThan(0);

    for (const tile of floodplains) {
      expect(["desert", "plains", "grassland"]).toContain(tile.baseTerrain);
      expect(tile.elevation ?? 1).toBeLessThanOrEqual(0.45);
      expect(Object.values(tile.edges ?? createHexEdges())).toContain("river");
    }
  });
});
