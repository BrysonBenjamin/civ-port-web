import { describe, expect, it } from "vitest";
import { buildWorldgenAuditMetrics, generateWorldSnapshot } from "../src/worldgen";

const BASELINE_HEIGHT = 48;
const BASELINE_WIDTH = Math.round(BASELINE_HEIGHT * (16 / 10));

const FIXTURES = [
  {
    name: "pangaea-baseline",
    width: 24,
    height: 24,
    worldgen: { mapType: "pangaea" as const, seed: 42, mapSize: 24 },
  },
  {
    name: "continents-baseline",
    width: 24,
    height: 24,
    worldgen: { mapType: "continents" as const, seed: 42, mapSize: 24 },
  },
  {
    name: "continents-wrapped",
    width: 24,
    height: 24,
    worldgen: { mapType: "continents" as const, seed: 42, isWrapped: true, mapSize: 24 },
  },
  {
    name: "pangaea-river-dense",
    width: 24,
    height: 24,
    worldgen: { mapType: "pangaea" as const, seed: 42, riverDensity: 1.8, mapSize: 24 },
  },
  {
    name: "archipelago-baseline",
    width: BASELINE_WIDTH,
    height: BASELINE_HEIGHT,
    worldgen: { mapType: "archipelago" as const, seed: 8219867, mapSize: BASELINE_HEIGHT },
  },
  {
    name: "archipelago-wrapped",
    width: BASELINE_WIDTH,
    height: BASELINE_HEIGHT,
    worldgen: { mapType: "archipelago" as const, seed: 8219867, isWrapped: true, mapSize: BASELINE_HEIGHT },
  },
  {
    name: "small-continents-baseline",
    width: BASELINE_WIDTH,
    height: BASELINE_HEIGHT,
    worldgen: { mapType: "small-continents" as const, seed: 8219867, mapSize: BASELINE_HEIGHT },
  },
  {
    name: "legacy-archipelago-composition",
    width: BASELINE_WIDTH,
    height: BASELINE_HEIGHT,
    worldgen: {
      mapType: "continents" as const,
      secondaryMapType: "archipelago" as const,
      landmassBlendMode: "west-east" as const,
      landmassBlendStrength: 0.75,
      seed: 8219867,
      mapSize: BASELINE_HEIGHT,
    },
  },
  {
    name: "zone-archipelago-composition",
    width: BASELINE_WIDTH,
    height: BASELINE_HEIGHT,
    worldgen: {
      mapType: "continents" as const,
      seed: 8219867,
      mapSize: BASELINE_HEIGHT,
      zones: [
        { mapType: "continents" as const, weight: { type: "gradient" as const, axis: "x" as const, direction: "negative" as const, edgeSoftness: 0.18 } },
        { mapType: "archipelago" as const, weight: { type: "gradient" as const, axis: "x" as const, direction: "positive" as const, edgeSoftness: 0.18 } },
      ],
    },
  },
] as const;

function buildRiverDiagnostics(snapshot: ReturnType<typeof generateWorldSnapshot>) {
  const pathPreview = snapshot.riverPaths.slice(0, 8).map((path) => {
    const firstSegment = path.segments[0] ?? null;
    const lastSegment = path.segments[path.segments.length - 1] ?? null;

    return {
      sourceHexId: path.sourceHexId,
      sourceVertexId: path.sourceVertexId,
      sourceRainfallScore: Number(path.sourceRainfallScore.toFixed(3)),
      edgeCount: path.edgeCount,
      termination: path.termination,
      terminationHexId: path.terminationHexId,
      firstSegment: firstSegment
        ? {
            ownerHexId: firstSegment.edge.ownerHexId,
            edge: firstSegment.edge.edge,
            fromVertexId: firstSegment.fromVertexId,
            toVertexId: firstSegment.toVertexId,
          }
        : null,
      lastSegment: lastSegment
        ? {
            ownerHexId: lastSegment.edge.ownerHexId,
            edge: lastSegment.edge.edge,
            fromVertexId: lastSegment.fromVertexId,
            toVertexId: lastSegment.toVertexId,
          }
        : null,
    };
  });

  const tilePreview = Object.values(snapshot.debug)
    .filter((tile) => tile.hasRiver || tile.riverSourceScore !== null || tile.riverTermination !== null)
    .sort((a, b) => {
      const scoreDiff = (b.riverSourceScore ?? -1) - (a.riverSourceScore ?? -1);
      if (scoreDiff !== 0) return scoreDiff;

      const lengthDiff = (b.riverPathLength ?? -1) - (a.riverPathLength ?? -1);
      if (lengthDiff !== 0) return lengthDiff;

      return a.hexId.localeCompare(b.hexId);
    })
    .slice(0, 12)
    .map((tile) => ({
      hexId: tile.hexId,
      baseTerrain: tile.baseTerrain,
      feature: tile.feature,
      hasRiver: tile.hasRiver,
      riverSourceScore: tile.riverSourceScore,
      riverPathLength: tile.riverPathLength,
      riverFlowProgress: tile.riverFlowProgress,
      riverPathSourceHexId: tile.riverPathSourceHexId,
      riverTermination: tile.riverTermination,
      riverDistanceToWater: tile.riverDistanceToWater,
    }));

  return {
    pathCount: snapshot.riverPaths.length,
    pathPreview,
    tilePreview,
  };
}

describe("golden worldgen fixtures", () => {
  it.each(FIXTURES)("captures a stable regression fixture for %s", ({ width, height, worldgen }) => {
    const snapshot = generateWorldSnapshot(width, height, worldgen);

    expect({
      worldgen: snapshot.worldgen,
      summary: snapshot.summary,
      audit: buildWorldgenAuditMetrics(snapshot),
      riverPathCount: snapshot.riverPaths.length,
      spawnRecommendations: snapshot.spawnRecommendations,
      riverDiagnostics: buildRiverDiagnostics(snapshot),
    }).toMatchSnapshot();
  });
});
