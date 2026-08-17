import {
  buildEnginePerfMetricEvent,
  buildEngineReadyEvent,
} from "@civ/protocol";
import { describe, expect, it } from "vitest";
import {
  recordEngineTelemetry,
  recordPortalPerfCapture,
  reduceEngineTelemetry,
  type EngineTelemetryTarget,
} from "./engineTelemetry";

const CONTEXT = {
  environment: "production",
  renderProfile: "lowPolyFacets",
} as const;

describe("engine telemetry normalization", () => {
  it("reduces readiness and phase metrics into one stable snapshot", () => {
    const ready = buildEngineReadyEvent(CONTEXT, 1_000);
    const scene = buildEnginePerfMetricEvent({
      phase: "scene",
      sceneId: "seed:42",
      tileCount: 100,
      capturedAtEpochMs: 1_100,
      context: CONTEXT,
      metrics: { portalPrepMs: 12 },
    });

    const readySnapshot = reduceEngineTelemetry(undefined, ready);
    const sceneSnapshot = reduceEngineTelemetry(readySnapshot, scene);

    expect(sceneSnapshot.readiness).toBe(ready);
    expect(sceneSnapshot.performance.scene).toBe(scene);
    expect(reduceEngineTelemetry(sceneSnapshot, ready).performance).toEqual({});
  });

  it("publishes the canonical snapshot while preserving the historical play probe", () => {
    const target: EngineTelemetryTarget = {};
    const ready = buildEngineReadyEvent(CONTEXT, 1_000);
    const firstFrame = buildEnginePerfMetricEvent({
      phase: "first-frame",
      sceneId: "seed:42",
      tileCount: 100,
      capturedAtEpochMs: 1_200,
      context: CONTEXT,
      metrics: {
        portalPrepMs: 12,
        portalPreparedToFirstFrameMs: 20,
        loadToPlayMs: 32,
      },
    });

    recordEngineTelemetry(target, ready);
    recordEngineTelemetry(target, firstFrame);
    recordPortalPerfCapture(target, {
      sceneId: "seed:42",
      portalPrepMs: 12,
      portalPreparedAtEpochMs: 1_050,
    }, 100);

    expect(target.__CIV_ENGINE_TELEMETRY).toEqual({
      readiness: ready,
      performance: { "first-frame": firstFrame },
    });
    expect(target.__CIV_PLAY_PERF).toEqual({
      readiness: ready,
      engine: { "first-frame": firstFrame },
      portal: {
        sceneId: "seed:42",
        portalPrepMs: 12,
        portalPreparedAtEpochMs: 1_050,
        tiles: 100,
      },
    });
  });
});
