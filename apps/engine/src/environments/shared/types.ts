import type { EngineTileSnapshot } from '@civ/protocol';
import type { Unit } from '@civ/types';

export type TileGridDebugView = 'terrain' | 'normalWorld' | 'positionWorld';
export type SandboxScenarioId = 'all-desert' | 'large-island' | 'unit-stress-test';

export interface EngineSceneData {
  width: number;
  height: number;
  mapData: Record<string, EngineTileSnapshot>;
  units: Unit[];
}
