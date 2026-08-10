import type {
  HexCoordinate,
  HexId,
  Tile,
  Unit,
  WorldgenOverlayLayerId,
  WorldgenSettings,
  WorldgenStageName,
} from "@civ/types";

export type EngineTileSnapshot = Tile & {
  readonly visibility?: number;
  readonly elevation?: number;
};

/**
 * Minimal city payload for the engine. The engine only needs placement +
 * owner data to render the placeholder podium; production_queue, buildings,
 * districtIds, etc. stay on the portal side.
 */
export interface EngineCitySnapshot {
  readonly city_id: string;
  readonly owner_id: string;
  readonly name: string;
  readonly position: HexId;
  readonly population: number;
}

/**
 * Per-player territory border overlay payload. In v1 the portal sends one
 * config for the active player. Multi-player overlay stacking is a follow-up.
 */
export interface EngineCityBorderOverlayPayload {
  readonly territoryHexIds: readonly string[];
  readonly playerColor: string;
  readonly strokeDepth?: number;
  readonly glowDepth?: number;
  readonly glowOpacity?: number;
}

export type WorldgenPreviewKind = "worldgen" | "stage";

export interface WorldgenPerfCaptureMetadata {
  readonly sceneId: string;
  readonly portalPrepMs: number;
  readonly portalPreparedAtEpochMs: number;
  readonly snapshotMs?: number;
  readonly scenePreviewMs?: number;
  readonly overlayMs?: number;
}

export interface WorldgenScenePayload {
  readonly width: number;
  readonly height: number;
  readonly mapData: Record<string, EngineTileSnapshot>;
  readonly units: Unit[];
  /** Founded cities — used by the engine to render city podium placeholders. */
  readonly cities?: readonly EngineCitySnapshot[];
  /** Active player's territory border overlay. v1 = single overlay. */
  readonly cityBorderOverlay?: EngineCityBorderOverlayPayload;
  readonly worldgen?: Required<WorldgenSettings>;
  readonly wrappedWorld?: { curvatureEnabled?: boolean; curvatureFactor?: number };
  readonly edgeOverlay?: { focusHexId?: string; showAllEdges?: boolean; showCornerMarkers?: boolean };
  /** Per-tile RGBA overlay packed as Float32Array (4 floats/tile, same row-major order as the map buffer). Alpha 0 = no overlay. */
  readonly overlayColors?: Float32Array;
  readonly perfCapture?: WorldgenPerfCaptureMetadata;
}

// Engine → Portal boundary
export type HexClickedEvent = {
  type: "HEX_CLICKED";
  coord: HexCoordinate;
  intersectPoint: { x: number; y: number; z: number };
};

export type HexHoveredEvent = {
  type: "HEX_HOVERED";
  coord: HexCoordinate;
};

export type HexUnhoveredEvent = {
  type: "HEX_UNHOVERED";
};

export type EngineReadyEvent = {
  type: "ENGINE_READY";
};

export type EnginePerfMetricEvent = {
  type: "ENGINE_PERF_METRIC";
  phase: "scene" | "first-frame" | "steady";
  sceneId: string;
  tileCount: number;
  metrics: Record<string, number>;
};

export type EngineRenderDebugScope =
  | "sceneFeatures"
  | "lowPolySceneProps"
  | "assetFetch";

export type EngineRenderDebugEvent = {
  type: "ENGINE_RENDER_DEBUG";
  scope: EngineRenderDebugScope;
  payload: Record<string, unknown>;
};

// Portal → Engine boundary
export type InitMapEvent = WorldgenScenePayload & {
  type: "INIT_MAP";
};

export type WorldgenPreviewEvent = WorldgenScenePayload & {
  type: "WORLDGEN_PREVIEW";
  previewKind: WorldgenPreviewKind;
  overlayLayerId?: WorldgenOverlayLayerId;
  stage?: WorldgenStageName;
};

export type UpdateOverlayEvent = {
  type: "UPDATE_OVERLAY";
  overlayColors?: Float32Array;
  overlayLayerId?: WorldgenOverlayLayerId;
};

export type InputClickEvent = {
  type: "INPUT_CLICK";
  clientX: number;
  clientY: number;
};

export type InputKeyEvent = {
  type: "INPUT_KEY";
  key: "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown";
  phase: "keydown" | "keyup";
};

export type InputWheelEvent = {
  type: "INPUT_WHEEL";
  deltaY: number;
};

export type UnitMoveEvent = {
  type: "UNIT_MOVE";
  unitId: string;
  targetHexId: string;
};

export type FocusUnitEvent = {
  type: "FOCUS_UNIT";
  unitId: string;
};

// Delta lane: pan the engine camera to a specific hex without a full scene rebuild.
export type FocusHexEvent = {
  type: "FOCUS_HEX";
  coord: HexCoordinate;
};

export type PortalToEngineMessage =
  | InitMapEvent
  | WorldgenPreviewEvent
  | UpdateOverlayEvent
  | InputClickEvent
  | InputKeyEvent
  | InputWheelEvent
  | UnitMoveEvent
  | FocusUnitEvent
  | FocusHexEvent;

export type EngineToPortalMessage =
  | HexClickedEvent
  | HexHoveredEvent
  | HexUnhoveredEvent
  | EngineReadyEvent
  | EnginePerfMetricEvent
  | EngineRenderDebugEvent;

export type IpcMessage =
  | PortalToEngineMessage
  | EngineToPortalMessage;

/**
 * Stable transport lanes for the portal/engine boundary.
 *
 * The per-message map is intentionally exhaustive over IpcMessage["type"] so
 * adding a protocol variant without classifying it is a TypeScript error.
 */
export type IpcMessageLane =
  | "bootstrap"
  | "visual-delta"
  | "input-relay"
  | "telemetry";

export type IpcMessageType = IpcMessage["type"];
export type IpcMessageDirection = "portal-to-engine" | "engine-to-portal";

export const IPC_MESSAGE_LANE_BY_TYPE = {
  INIT_MAP: "bootstrap",
  WORLDGEN_PREVIEW: "bootstrap",
  UPDATE_OVERLAY: "visual-delta",
  UNIT_MOVE: "visual-delta",
  FOCUS_UNIT: "visual-delta",
  FOCUS_HEX: "visual-delta",
  INPUT_CLICK: "input-relay",
  INPUT_KEY: "input-relay",
  INPUT_WHEEL: "input-relay",
  HEX_CLICKED: "input-relay",
  HEX_HOVERED: "input-relay",
  HEX_UNHOVERED: "input-relay",
  ENGINE_READY: "telemetry",
  ENGINE_PERF_METRIC: "telemetry",
  ENGINE_RENDER_DEBUG: "telemetry",
} as const satisfies Record<IpcMessageType, IpcMessageLane>;

export const IPC_MESSAGE_DIRECTION_BY_TYPE = {
  INIT_MAP: "portal-to-engine",
  WORLDGEN_PREVIEW: "portal-to-engine",
  UPDATE_OVERLAY: "portal-to-engine",
  UNIT_MOVE: "portal-to-engine",
  FOCUS_UNIT: "portal-to-engine",
  FOCUS_HEX: "portal-to-engine",
  INPUT_CLICK: "portal-to-engine",
  INPUT_KEY: "portal-to-engine",
  INPUT_WHEEL: "portal-to-engine",
  HEX_CLICKED: "engine-to-portal",
  HEX_HOVERED: "engine-to-portal",
  HEX_UNHOVERED: "engine-to-portal",
  ENGINE_READY: "engine-to-portal",
  ENGINE_PERF_METRIC: "engine-to-portal",
  ENGINE_RENDER_DEBUG: "engine-to-portal",
} as const satisfies Record<IpcMessageType, IpcMessageDirection>;

export function isIpcMessageType(value: unknown): value is IpcMessageType {
  return (
    typeof value === "string"
    && Object.prototype.hasOwnProperty.call(IPC_MESSAGE_LANE_BY_TYPE, value)
  );
}

export function getIpcMessageLane(
  messageOrType: IpcMessage | IpcMessageType,
): IpcMessageLane {
  const type = typeof messageOrType === "string"
    ? messageOrType
    : messageOrType.type;
  return IPC_MESSAGE_LANE_BY_TYPE[type];
}

export function getIpcMessageDirection(
  messageOrType: IpcMessage | IpcMessageType,
): IpcMessageDirection {
  const type = typeof messageOrType === "string"
    ? messageOrType
    : messageOrType.type;
  return IPC_MESSAGE_DIRECTION_BY_TYPE[type];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function hasNumericCoordinates(
  value: unknown,
  keys: readonly string[],
): value is Record<string, number> {
  return (
    isRecord(value)
    && keys.every((key) => (
      typeof value[key] === "number"
      && Number.isFinite(value[key])
    ))
  );
}

export function isHexClickedEvent(value: unknown): value is HexClickedEvent {
  return (
    isRecord(value)
    && value.type === "HEX_CLICKED"
    && hasNumericCoordinates(value.coord, ["q", "r"])
    && hasNumericCoordinates(value.intersectPoint, ["x", "y", "z"])
  );
}

export function buildInitMapEvent(sceneData: WorldgenScenePayload): InitMapEvent {
  return {
    type: "INIT_MAP",
    ...sceneData,
  };
}

export function buildWorldgenPreviewEvent(
  sceneData: WorldgenScenePayload,
  preview: {
    previewKind?: WorldgenPreviewKind;
    overlayLayerId?: WorldgenOverlayLayerId;
    stage?: WorldgenStageName;
  } = {},
): WorldgenPreviewEvent {
  return {
    type: "WORLDGEN_PREVIEW",
    ...sceneData,
    previewKind: preview.previewKind ?? "worldgen",
    ...(preview.overlayLayerId ? { overlayLayerId: preview.overlayLayerId } : {}),
    ...(preview.stage ? { stage: preview.stage } : {}),
  };
}

export function buildUpdateOverlayEvent(
  sceneOverlay: { overlayColors?: Float32Array },
  overlayLayerId?: WorldgenOverlayLayerId,
): UpdateOverlayEvent {
  return {
    type: "UPDATE_OVERLAY",
    ...(sceneOverlay.overlayColors instanceof Float32Array
      ? { overlayColors: sceneOverlay.overlayColors }
      : {}),
    ...(overlayLayerId ? { overlayLayerId } : {}),
  };
}
