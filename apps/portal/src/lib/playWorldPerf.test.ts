import { performance } from "node:perf_hooks";
import { describe, expect, it } from "vitest";
import { generateMapBuffer } from "@civ/math";
import {
  buildWorldgenOverlayColorsFromTiles,
  DEFAULT_WORLDGEN_SETTINGS,
  generateWorldSnapshot,
} from "@civ/logic";
import {
  WORLDGEN_OVERLAY_LAYER_IDS,
  type BaseTerrainType,
  type ReliefType,
  type TerrainFeature,
} from "@civ/types";
import type { EngineTileSnapshot } from "@civ/protocol";
import { buildWorldgenStagePreviewScene } from "@/lib/worldgenStagePreview";
import { deriveWorldgenViewportDimensions } from "@/lib/worldgenViewport";

const PLAY_BENCHMARK_CASES = [
  {
    label: "default",
    mapSize: DEFAULT_WORLDGEN_SETTINGS.mapSize,
    settings: {},
  },
  {
    label: "max",
    mapSize: 66,
    settings: {},
  },
  {
    label: "relief-heavy",
    mapSize: DEFAULT_WORLDGEN_SETTINGS.mapSize,
    settings: {
      seed: 271828,
      mapType: "continents",
      secondaryMapType: "pangaea",
      landmassBlendMode: "quadrants",
      landmassBlendStrength: 0.35,
      tectonicPlateDensity: 2.2,
      mountainUpliftFalloff: 0.8,
    },
  },
] as const;
const WARMUP_RUNS = 1;
const MEASURED_RUNS = 5;
const OVERLAY_LAYERS = WORLDGEN_OVERLAY_LAYER_IDS.filter((layer) => layer !== "terrain");
const ZERO_YIELDS = {
  food: 0,
  production: 0,
  gold: 0,
  science: 0,
  culture: 0,
  faith: 0,
} as const;

function buildWorldgen(benchmark: (typeof PLAY_BENCHMARK_CASES)[number]) {
  return {
    ...DEFAULT_WORLDGEN_SETTINGS,
    seed: 42,
    mapSize: benchmark.mapSize,
    ...benchmark.settings,
  };
}

function buildReliefStressTile(
  q: number,
  r: number,
  width: number,
  height: number,
): EngineTileSnapshot {
  const qOffset = Math.floor(r / 2);
  const screenCol = q + qOffset;
  const normalizedX = width > 1 ? screenCol / (width - 1) : 0;
  const normalizedY = height > 1 ? r / (height - 1) : 0;
  const ridgeBand = Math.abs(Math.sin(q * 0.23 + r * 0.11));
  const crossRidge = Math.abs(Math.cos(q * 0.13 - r * 0.27));
  const basin = Math.hypot(normalizedX - 0.52, normalizedY - 0.48);
  const reliefSignal = ridgeBand * 0.55 + crossRidge * 0.35 + Math.max(0, 0.5 - basin) * 0.42;
  const coldBand = normalizedY < 0.16 || normalizedY > 0.84;
  const dryBand = normalizedX > 0.68 && normalizedY > 0.42;
  const baseTerrain: BaseTerrainType = coldBand
    ? "tundra"
    : dryBand
      ? "desert"
      : reliefSignal > 0.7
        ? "plains"
        : "grassland";
  const relief: ReliefType = reliefSignal > 0.76
    ? "mountains"
    : reliefSignal > 0.46
      ? "hills"
      : "flat";
  const feature: TerrainFeature = relief === "mountains"
    ? "none"
    : relief === "hills" && (q + r) % 5 === 0
      ? "woods"
      : relief === "hills" && normalizedY > 0.38 && normalizedY < 0.68 && (q - r) % 7 === 0
        ? "rainforest"
        : "none";
  const elevation = relief === "mountains"
    ? Math.min(0.98, 0.78 + reliefSignal * 0.18)
    : relief === "hills"
      ? Math.min(0.72, 0.47 + reliefSignal * 0.18)
      : 0.28 + reliefSignal * 0.08;

  return {
    hex_id: `${q},${r}`,
    coord: { q, r },
    baseTerrain,
    relief,
    feature,
    yields: ZERO_YIELDS,
    ownerId: null,
    improvement: null,
    resource: null,
    unitIds: [],
    cityId: null,
    visibility: 2,
    elevation,
  };
}

function buildReliefStressMap(width: number, height: number) {
  const mapData: Record<string, EngineTileSnapshot> = {};
  for (let row = 0; row < height; row += 1) {
    const qOffset = Math.floor(row / 2);
    for (let col = -qOffset; col < width - qOffset; col += 1) {
      const tile = buildReliefStressTile(col, row, width, height);
      mapData[tile.hex_id] = tile;
    }
  }

  return mapData;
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
  it("prints a stable prep budget for default, max, and relief-heavy /play worlds", () => {
    const rows = PLAY_BENCHMARK_CASES.map((benchmark) => {
      const viewport = deriveWorldgenViewportDimensions(benchmark.mapSize);
      const worldgen = buildWorldgen(benchmark);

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
        label: benchmark.label,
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

    expect(rows).toHaveLength(PLAY_BENCHMARK_CASES.length);
    expect(rows.every((row) => row.portalPrepMs > 0 && row.bufferMs > 0)).toBe(true);
  });

  it("prints relief-stress buffer costs for dense hill and mountain maps", () => {
    const width = 77;
    const height = 48;
    const mapData = buildReliefStressMap(width, height);
    const tiles = Object.values(mapData);
    const hillTiles = tiles.filter((tile) => tile.relief === "hills").length;
    const mountainTiles = tiles.filter((tile) => tile.relief === "mountains").length;
    const bufferMeasurement = measureSamples(() => generateMapBuffer(width, height, mapData));
    const bufferStats = summarizeSamples(bufferMeasurement.samples);
    const rows = [{
      label: "relief-stress",
      map: `${width}x${height}`,
      tiles: width * height,
      hillTiles,
      mountainTiles,
      bufferMs: roundMetric(bufferStats.meanMs),
      bufferP95: roundMetric(bufferStats.p95Ms),
    }];

    console.table(rows);

    expect(hillTiles).toBeGreaterThan(0);
    expect(mountainTiles).toBeGreaterThan(0);
    expect(rows[0]!.bufferMs).toBeGreaterThan(0);
  });
});
