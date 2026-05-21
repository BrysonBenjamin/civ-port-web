import type {
  HexCoordinate,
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
  | UnitMoveEvent
  | FocusUnitEvent
  | FocusHexEvent;

export type EngineToPortalMessage =
  | HexClickedEvent
  | HexHoveredEvent
  | HexUnhoveredEvent
  | EngineReadyEvent
  | EnginePerfMetricEvent;

export type IpcMessage =
  | PortalToEngineMessage
  | EngineToPortalMessage;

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
