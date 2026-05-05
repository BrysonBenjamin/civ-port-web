import type { EngineTileSnapshot } from '@civ/protocol';
import type { Unit } from '@civ/types';

export type TileGridDebugView = 'terrain' | 'normalWorld' | 'positionWorld';

export interface EngineViewportPreset {
  cameraPosition?: [number, number, number];
  cameraTarget?: [number, number, number];
}

export interface UnitFocusRequest {
  unitId: string;
  requestId: number;
}

export interface EngineSceneData {
  width: number;
  height: number;
  mapData: Record<string, EngineTileSnapshot>;
  units: Unit[];
}
