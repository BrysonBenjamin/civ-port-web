import { performance } from "node:perf_hooks";
import { generateMapBuffer } from "@civ/math";
import { describe, expect, it } from "vitest";
import { generateWorldSnapshot } from "../src/worldgen";

const LARGE_PREVIEW_SIZES = [48, 80] as const;
const WARMUP_RUNS = 1;
const MEASURED_RUNS = 5;

function buildWorldgen(size: number) {
  return {
    mapType: "continents" as const,
    seed: 42,
    riverDensity: 1.35,
    isWrapped: false,
    mapSize: size,
  };
}

function measureSamples(fn: () => void): number[] {
  for (let i = 0; i < WARMUP_RUNS; i += 1) {
    fn();
  }

  const samples: number[] = [];
  for (let i = 0; i < MEASURED_RUNS; i += 1) {
    const start = performance.now();
    fn();
    samples.push(performance.now() - start);
  }

  return samples;
}

function summarizeSamples(samples: number[]) {
  const sorted = [...samples].sort((a, b) => a - b);
  const total = samples.reduce((sum, value) => sum + value, 0);
  const percentileIndex = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));

  return {
    meanMs: total / samples.length,
    minMs: sorted[0] ?? 0,
    p95Ms: sorted[percentileIndex] ?? 0,
    maxMs: sorted[sorted.length - 1] ?? 0,
  };
}

describe("large preview buffer spike", () => {
  it("prints a recommendation for the current preview buffer path", () => {
    const rows = LARGE_PREVIEW_SIZES.map((size) => {
      const worldgen = buildWorldgen(size);
      const worldgenSamples = summarizeSamples(measureSamples(() => generateWorldSnapshot(size, size, worldgen)));
      const previewSnapshot = generateWorldSnapshot(size, size, worldgen);
      const bufferSamples = summarizeSamples(measureSamples(() => generateMapBuffer(size, size, previewSnapshot.map)));

      return {
        size: `${size}x${size}`,
        worldgenMs: Number(worldgenSamples.meanMs.toFixed(2)),
        worldgenP95: Number(worldgenSamples.p95Ms.toFixed(2)),
        bufferMs: Number(bufferSamples.meanMs.toFixed(2)),
        bufferP95: Number(bufferSamples.p95Ms.toFixed(2)),
        recommendation: "Keep the current preview path; optimize synthesis first.",
      };
    });

    console.table(rows);

    expect(rows).toHaveLength(LARGE_PREVIEW_SIZES.length);
    expect(rows.every((row) => row.worldgenMs > 0 && row.bufferMs > 0)).toBe(true);
  });
});
