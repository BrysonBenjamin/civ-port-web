import { performance } from "node:perf_hooks";
import { describe, expect, it } from "vitest";
import { createInitialState } from "../src/state/bootstrap";
import { generateHexMap, generateWorldSnapshot } from "../src/worldgen";

const BENCHMARK_SIZES = [32, 48, 80] as const;
const WARMUP_RUNS = 1;
const MEASURED_RUNS = 5;

function buildWorldgen(size: number) {
  return {
    mapType: "continents" as const,
    seed: 42,
    riverDensity: 1.2,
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

describe("worldgen benchmarks", () => {
  it("prints stable benchmark rows for the target map sizes", () => {
    const rows = BENCHMARK_SIZES.map((size) => {
      const worldgen = buildWorldgen(size);
      const hexMap = summarizeSamples(measureSamples(() => generateHexMap(size, size, worldgen)));
      const snapshot = summarizeSamples(measureSamples(() => generateWorldSnapshot(size, size, worldgen)));
      const initialState = summarizeSamples(measureSamples(() => createInitialState(worldgen)));

      return {
        size: `${size}x${size}`,
        hexMapMs: Number(hexMap.meanMs.toFixed(2)),
        hexMapP95: Number(hexMap.p95Ms.toFixed(2)),
        snapshotMs: Number(snapshot.meanMs.toFixed(2)),
        snapshotP95: Number(snapshot.p95Ms.toFixed(2)),
        initialStateMs: Number(initialState.meanMs.toFixed(2)),
        initialStateP95: Number(initialState.p95Ms.toFixed(2)),
      };
    });

    console.table(rows);

    expect(rows).toHaveLength(BENCHMARK_SIZES.length);
    expect(rows.every((row) => row.hexMapMs > 0 && row.snapshotMs > 0 && row.initialStateMs > 0)).toBe(true);
  });
});
