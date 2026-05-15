import { describe, expect, it } from "vitest";
import { buildWorldgenAuditMetrics, generateWorldSnapshot } from "../src/worldgen";

const BASELINE_HEIGHT = 48;
const BASELINE_WIDTH = Math.round(BASELINE_HEIGHT * (16 / 10));

function buildAudit(
  worldgen: Parameters<typeof generateWorldSnapshot>[2],
) {
  const snapshot = generateWorldSnapshot(BASELINE_WIDTH, BASELINE_HEIGHT, worldgen);
  return buildWorldgenAuditMetrics(snapshot);
}

describe("worldgen audit fixtures", () => {
  it("keeps archipelago baselines within the island-world acceptance bands", () => {
    const baseline = buildAudit({ mapType: "archipelago", seed: 8219867, mapSize: BASELINE_HEIGHT });
    const wrapped = buildAudit({ mapType: "archipelago", seed: 8219867, mapSize: BASELINE_HEIGHT, isWrapped: true });

    for (const audit of [baseline, wrapped]) {
      expect(audit.landRatio).toBeGreaterThanOrEqual(0.22);
      expect(audit.landRatio).toBeLessThanOrEqual(0.38);
      expect(audit.largestLandmassShare).toBeLessThan(0.42);
      expect(audit.landClusterCount).toBeGreaterThanOrEqual(6);
      expect(audit.coastlineRatio).toBeGreaterThan(0.8);
      expect(audit.spawnRecommendationCount).toBeGreaterThanOrEqual(4);
      expect(audit.spawnAssignmentSupported).toBe(true);
      expect(audit.riverSourceCount + audit.lakeTileCount).toBeGreaterThan(0);
    }
  });

  it("keeps small-continents above archipelago on land share while remaining less fragmented", () => {
    const archipelago = buildAudit({ mapType: "archipelago", seed: 8219867, mapSize: BASELINE_HEIGHT });
    const smallContinents = buildAudit({ mapType: "small-continents", seed: 8219867, mapSize: BASELINE_HEIGHT });

    expect(smallContinents.landRatio).toBeGreaterThan(archipelago.landRatio);
    expect(smallContinents.largestLandmassShare).toBeGreaterThan(archipelago.largestLandmassShare);
    expect(smallContinents.landClusterCount).toBeLessThan(archipelago.landClusterCount);
    expect(smallContinents.riverSourceCount).toBeGreaterThan(archipelago.riverSourceCount);
    expect(smallContinents.spawnAssignmentSupported).toBe(true);
  });

  it("keeps legacy and explicit archipelago compositions non-degenerate", () => {
    const legacyBlend = buildAudit({
      mapType: "continents",
      secondaryMapType: "archipelago",
      landmassBlendMode: "west-east",
      landmassBlendStrength: 0.75,
      seed: 8219867,
      mapSize: BASELINE_HEIGHT,
    });
    const zonedBlend = buildAudit({
      mapType: "continents",
      seed: 8219867,
      mapSize: BASELINE_HEIGHT,
      zones: [
        { mapType: "continents", weight: { type: "gradient", axis: "x", direction: "negative", edgeSoftness: 0.18 } },
        { mapType: "archipelago", weight: { type: "gradient", axis: "x", direction: "positive", edgeSoftness: 0.18 } },
      ],
    });

    for (const audit of [legacyBlend, zonedBlend]) {
      expect(audit.landRatio).toBeGreaterThan(0.2);
      expect(audit.spawnRecommendationCount).toBeGreaterThanOrEqual(4);
      expect(audit.spawnAssignmentSupported).toBe(true);
      expect(audit.riverSourceCount + audit.lakeTileCount).toBeGreaterThan(0);
    }

    expect(zonedBlend.landClusterCount).toBeGreaterThan(legacyBlend.landClusterCount);
    expect(zonedBlend.coastlineRatio).toBeGreaterThan(legacyBlend.coastlineRatio);
  });
});
