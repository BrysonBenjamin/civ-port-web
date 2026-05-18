import { performance } from "node:perf_hooks";
import { describe, expect, it } from "vitest";
import { generateMapBuffer } from "@civ/math";
import {
  buildWorldgenOverlayColorsFromTiles,
  DEFAULT_WORLDGEN_SETTINGS,
  generateWorldSnapshot,
} from "@civ/logic";
import { WORLDGEN_OVERLAY_LAYER_IDS } from "@civ/types";
import { buildWorldgenStagePreviewScene } from "@/lib/worldgenStagePreview";
import { deriveWorldgenViewportDimensions } from "@/lib/worldgenViewport";

const PLAY_BENCHMARK_HEIGHTS = [DEFAULT_WORLDGEN_SETTINGS.mapSize, 66] as const;
const WARMUP_RUNS = 1;
const MEASURED_RUNS = 5;
const OVERLAY_LAYERS = WORLDGEN_OVERLAY_LAYER_IDS.filter((layer) => layer !== "terrain");

function buildWorldgen(mapSize: number) {
  return {
    ...DEFAULT_WORLDGEN_SETTINGS,
    seed: 42,
    mapSize,
  };
}

function measureSamples<T>(fn: () => T): { samples: number[]; lastValue: T } {
  let lastValue = fn();

  for (let i = 0; i < WARMUP_RUNS; i += 1) {
    lastValue = fn();
  }

  const samples: number[] = [];
  for (let i = 0; i < MEASURED_RUNS; i += 1) {
    const start = performance.now();
    lastValue = fn();
    samples.push(performance.now() - start);
  }

  return { samples, lastValue };
}

function summarizeSamples(samples: readonly number[]) {
  const sorted = [...samples].sort((a, b) => a - b);
  const total = samples.reduce((sum, value) => sum + value, 0);
  const percentileIndex = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));

  return {
    meanMs: total / samples.length,
    p95Ms: sorted[percentileIndex] ?? 0,
  };
}

function roundMetric(value: number): number {
  return Number(value.toFixed(2));
}

describe("/play world perf", () => {
  it("prints a stable prep budget for default and max /play worlds", () => {
    const rows = PLAY_BENCHMARK_HEIGHTS.map((mapSize) => {
      const viewport = deriveWorldgenViewportDimensions(mapSize);
      const worldgen = buildWorldgen(mapSize);

      const snapshotMeasurement = measureSamples(() =>
        generateWorldSnapshot(viewport.width, viewport.height, worldgen),
      );
      const snapshotStats = summarizeSamples(snapshotMeasurement.samples);
      const snapshot = snapshotMeasurement.lastValue;

      const scenePreviewMeasurement = measureSamples(() =>
        buildWorldgenStagePreviewScene(snapshot, null),
      );
      const scenePreviewStats = summarizeSamples(scenePreviewMeasurement.samples);
      const scenePreview = scenePreviewMeasurement.lastValue;

      const overlayStats = OVERLAY_LAYERS.map((layer) => {
        const measurement = measureSamples(() =>
          buildWorldgenOverlayColorsFromTiles(scenePreview.tiles, snapshot.debug, layer),
        );

        return {
          layer,
          ...summarizeSamples(measurement.samples),
        };
      }).sort((a, b) => b.meanMs - a.meanMs);

      const worstOverlay = overlayStats[0]!;
      const bufferMeasurement = measureSamples(() =>
        generateMapBuffer(snapshot.width, snapshot.height, scenePreview.mapData),
      );
      const bufferStats = summarizeSamples(bufferMeasurement.samples);

      return {
        map: `${snapshot.width}x${snapshot.height}`,
        tiles: snapshot.width * snapshot.height,
        snapshotMs: roundMetric(snapshotStats.meanMs),
        snapshotP95: roundMetric(snapshotStats.p95Ms),
        scenePreviewMs: roundMetric(scenePreviewStats.meanMs),
        scenePreviewP95: roundMetric(scenePreviewStats.p95Ms),
        worstOverlay: worstOverlay.layer,
        overlayMs: roundMetric(worstOverlay.meanMs),
        overlayP95: roundMetric(worstOverlay.p95Ms),
        bufferMs: roundMetric(bufferStats.meanMs),
        bufferP95: roundMetric(bufferStats.p95Ms),
        portalPrepMs: roundMetric(
          snapshotStats.meanMs + scenePreviewStats.meanMs + worstOverlay.meanMs,
        ),
        portalPrepP95: roundMetric(
          snapshotStats.p95Ms + scenePreviewStats.p95Ms + worstOverlay.p95Ms,
        ),
      };
    });

    console.table(rows);

    expect(rows).toHaveLength(PLAY_BENCHMARK_HEIGHTS.length);
    expect(rows.every((row) => row.portalPrepMs > 0 && row.bufferMs > 0)).toBe(true);
  });
});
