import type { VisualPackId } from '@civ/assets';
import type {
  EngineCitySnapshot,
  EngineTileSnapshot,
  WorldgenPerfCaptureMetadata,
} from '@civ/protocol';
import type { Unit, WorldgenSettings } from '@civ/types';

export type TileGridDebugView = 'terrain' | 'normalWorld' | 'positionWorld';
export type EngineRenderProfile = VisualPackId;

export type EngineCameraMode = 'orbit' | 'standardizedWrapped';

export interface EngineCameraPolicy {
  mode: EngineCameraMode;
  horizontalSpeed?: number;
  verticalSpeed?: number;
  verticalClampMargin?: number;
  fixedOffset?: [number, number, number];
  wrapEastWest?: boolean;
  maxDistanceFactor?: number;
  followDamping?: number;
}

export interface EngineViewportPreset {
  cameraPosition?: [number, number, number];
  cameraTarget?: [number, number, number];
  cameraPolicy?: EngineCameraPolicy;
}

export interface UnitFocusRequest {
  unitId?: string;
  hexCoord?: { q: number; r: number };
  requestId: number;
}

export interface EngineEdgeOverlayConfig {
  focusHexId?: string;
  showAllEdges?: boolean;
  showCornerMarkers?: boolean;
}

export interface EngineWrappedWorldConfig {
  curvatureEnabled?: boolean;
  curvatureFactor?: number;
}

export interface EngineCityBorderOverlayConfig {
  territoryHexIds: readonly string[];
  playerColor: string;
  strokeDepth?: number;
  glowDepth?: number;
  glowOpacity?: number;
}

export interface EngineSceneData {
  width: number;
  height: number;
  mapData: Record<string, EngineTileSnapshot>;
  units: Unit[];
  /** Cities to render as placeholder podiums at their `position` hex. */
  cities?: readonly EngineCitySnapshot[];
  worldgen?: Required<WorldgenSettings>;
  edgeOverlay?: EngineEdgeOverlayConfig;
  cityBorderOverlay?: EngineCityBorderOverlayConfig;
  wrappedWorld?: EngineWrappedWorldConfig;
  overlayColors?: Float32Array;
  perfCapture?: WorldgenPerfCaptureMetadata;
}
