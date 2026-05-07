import type { EngineTileSnapshot } from '@civ/protocol';
import type { Unit, WorldgenSettings } from '@civ/types';

export type TileGridDebugView = 'terrain' | 'normalWorld' | 'positionWorld';

export interface EngineViewportPreset {
  cameraPosition?: [number, number, number];
  cameraTarget?: [number, number, number];
}

export interface UnitFocusRequest {
  unitId: string;
  requestId: number;
}

export interface EngineEdgeOverlayConfig {
  focusHexId?: string;
  showCornerMarkers?: boolean;
}

export interface EngineSceneData {
  width: number;
  height: number;
  mapData: Record<string, EngineTileSnapshot>;
  units: Unit[];
  worldgen?: Required<WorldgenSettings>;
  edgeOverlay?: EngineEdgeOverlayConfig;
}
