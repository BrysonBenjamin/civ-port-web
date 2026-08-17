import { useMemo } from 'react';
import { Leva, useControls } from 'leva';
import type { EngineTelemetryContext } from '@civ/protocol';
import EngineViewport from './shared/EngineViewport';
import { createStudioSceneData } from './sandbox/scenarios/studioScene';
import type { TileGridDebugView } from './shared/types';

const STUDIO_CAMERA_POSITION: [number, number, number] = [2.5, 6.5, 8.5];
const STUDIO_CAMERA_TARGET: [number, number, number] = [1.5, 0, 2.6];

export function StudioRoot() {
  const sceneData = useMemo(() => createStudioSceneData(), []);
  const controls = useControls('Studio', {
    edge0: {
      value: 0.5,
      min: 0,
      max: 1,
      step: 0.01,
      label: 'edge0',
    },
    edge1: {
      value: 0.75,
      min: 0,
      max: 1,
      step: 0.01,
      label: 'edge1',
    },
    debugView: {
      value: 'terrain' as TileGridDebugView,
      options: {
        terrain: 'terrain',
        normalWorld: 'normalWorld',
        positionWorld: 'positionWorld',
      },
      label: 'debug view',
    },
  });
  const telemetryContext = useMemo<EngineTelemetryContext>(() => ({
    environment: 'studio',
    renderProfile: 'default',
    scenarioId: 'studio-scene',
  }), []);

  return (
    <>
      <Leva collapsed={false} oneLineLabels />
      <EngineViewport
        sceneData={sceneData}
        telemetryContext={telemetryContext}
        cameraPosition={STUDIO_CAMERA_POSITION}
        fallbackCameraTarget={STUDIO_CAMERA_TARGET}
        enableDebugTools
        splatThresholds={{
          edge0: controls.edge0,
          edge1: controls.edge1,
        }}
        tileDebugView={controls.debugView as TileGridDebugView}
      />
    </>
  );
}

export default StudioRoot;
