import type { HexCoordinate, Tile, Unit, WorldgenSettings } from "@civ/types";

export type EngineTileSnapshot = Tile & {
  readonly visibility?: number;
  readonly elevation?: number;
};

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

// Portal → Engine boundary
export type InitMapEvent = {
  type: "INIT_MAP";
  width: number;
  height: number;
  mapData: Record<string, EngineTileSnapshot>;
  units: Unit[];
  worldgen?: Required<WorldgenSettings>;
  wrappedWorld?: { curvatureEnabled?: boolean; curvatureFactor?: number };
  edgeOverlay?: { focusHexId?: string; showAllEdges?: boolean; showCornerMarkers?: boolean };
  /** Per-tile RGBA overlay packed as Float32Array (4 floats/tile, same row-major order as the map buffer). Alpha 0 = no overlay. */
  overlayColors?: Float32Array;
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

export type PortalToEngineMessage =
  | InitMapEvent
  | InputClickEvent
  | InputKeyEvent
  | UnitMoveEvent
  | FocusUnitEvent;

export type EngineToPortalMessage =
  | HexClickedEvent
  | HexHoveredEvent
  | HexUnhoveredEvent;

export type IpcMessage =
  | PortalToEngineMessage
  | EngineToPortalMessage;
