import type {
  EnginePerfMetricEvent,
  EnginePerfMetricPhase,
  EngineReadyEvent,
  EngineToPortalMessage,
  WorldgenPerfCaptureMetadata,
} from "@civ/protocol";

export interface PortalPerfSample extends WorldgenPerfCaptureMetadata {
  readonly tiles: number;
}

export interface EngineTelemetrySnapshot {
  readonly readiness?: EngineReadyEvent;
  readonly performance: Partial<Record<EnginePerfMetricPhase, EnginePerfMetricEvent>>;
}

export interface PlayPerfSnapshot {
  readonly portal?: PortalPerfSample;
  readonly readiness?: EngineReadyEvent;
  readonly engine?: Partial<Record<EnginePerfMetricPhase, EnginePerfMetricEvent>>;
}

export interface EngineTelemetryTarget {
  __CIV_ENGINE_TELEMETRY?: EngineTelemetrySnapshot;
  __CIV_PLAY_PERF?: PlayPerfSnapshot;
}

declare global {
  interface Window {
    __CIV_ENGINE_TELEMETRY?: EngineTelemetrySnapshot;
    __CIV_PLAY_PERF?: PlayPerfSnapshot;
  }
}

export type EngineOperationalTelemetryEvent = Extract<
  EngineToPortalMessage,
  { type: "ENGINE_READY" | "ENGINE_PERF_METRIC" }
>;

export function isEngineOperationalTelemetryEvent(
  message: EngineToPortalMessage,
): message is EngineOperationalTelemetryEvent {
  return message.type === "ENGINE_READY" || message.type === "ENGINE_PERF_METRIC";
}

export function reduceEngineTelemetry(
  current: EngineTelemetrySnapshot | undefined,
  message: EngineOperationalTelemetryEvent,
): EngineTelemetrySnapshot {
  if (message.type === "ENGINE_READY") {
    return {
      readiness: message,
      performance: {},
    };
  }

  return {
    ...(current?.readiness ? { readiness: current.readiness } : {}),
    performance: {
      ...(current?.performance ?? {}),
      [message.phase]: message,
    },
  };
}

/**
 * Publishes the canonical operational snapshot and maintains the historical
 * /play probe shape consumed by existing QA scripts.
 */
export function recordEngineTelemetry(
  target: EngineTelemetryTarget,
  message: EngineOperationalTelemetryEvent,
): EngineTelemetrySnapshot {
  const next = reduceEngineTelemetry(target.__CIV_ENGINE_TELEMETRY, message);
  target.__CIV_ENGINE_TELEMETRY = next;

  if (message.type === "ENGINE_READY") {
    target.__CIV_PLAY_PERF = {
      ...(target.__CIV_PLAY_PERF ?? {}),
      readiness: message,
      engine: {},
    };
  } else {
    target.__CIV_PLAY_PERF = {
      ...(target.__CIV_PLAY_PERF ?? {}),
      engine: {
        ...(target.__CIV_PLAY_PERF?.engine ?? {}),
        [message.phase]: message,
      },
    };
  }

  return next;
}

export function recordPortalPerfCapture(
  target: EngineTelemetryTarget,
  capture: WorldgenPerfCaptureMetadata,
  tileCount: number,
): PlayPerfSnapshot {
  const next = {
    ...(target.__CIV_PLAY_PERF ?? {}),
    portal: {
      ...capture,
      tiles: tileCount,
    },
  } satisfies PlayPerfSnapshot;
  target.__CIV_PLAY_PERF = next;
  return next;
}
