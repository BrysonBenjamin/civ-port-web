import { useMemo } from 'react';
import { useControls } from 'leva';
import { TILE_VISIBILITY_FOG_OF_WAR, TILE_VISIBILITY_VISIBLE } from '@civ/math';
import { useLoadSandboxScene, useSandboxViewportPreset } from '../context';
import { createTileSnapshot } from '../helpers';

const CAMERA_PRESET = {
  cameraPosition: [4.8, 4.2, 6.8] as [number, number, number],
  cameraTarget: [1.1, 0.12, 1.2] as [number, number, number],
};

const infoCardStyle = {
  position: 'absolute',
  left: 16,
  bottom: 16,
  zIndex: 15,
  width: 340,
  padding: 12,
  borderRadius: 12,
  background: 'rgba(9, 12, 15, 0.82)',
  color: '#f2efe3',
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  fontSize: 12,
  lineHeight: 1.5,
  border: '1px solid rgba(242, 239, 227, 0.12)',
  boxShadow: '0 18px 36px rgba(0, 0, 0, 0.24)',
  pointerEvents: 'none',
} as const;

export function RiverEdgeViewerScenario() {
  const controls = useControls('River Edge Viewer', {
    centerTerrain: {
      value: 'grassland',
      options: {
        grassland: 'grassland',
        plains: 'plains',
        desert: 'desert',
        tundra: 'tundra',
        coast: 'coast',
      },
      label: 'center terrain',
    },
    eastRiver: {
      value: true,
      label: 'east edge',
    },
    southEastRiver: {
      value: true,
      label: 'south-east edge',
    },
    fogOuterTiles: {
      value: false,
      label: 'fog outer tiles',
    },
  });

  const sceneData = useMemo(() => {
    const outerTileVisibility = controls.fogOuterTiles
      ? TILE_VISIBILITY_FOG_OF_WAR
      : TILE_VISIBILITY_VISIBLE;
    const terrain = controls.centerTerrain as 'grassland' | 'plains' | 'desert' | 'tundra' | 'coast';
    const elevation = terrain === 'coast' ? 0.08 : 0.34;

    return {
      width: 2,
      height: 2,
      mapData: {
        '0,0': createTileSnapshot(0, 0, {
          baseTerrain: terrain,
          elevation,
          visibility: TILE_VISIBILITY_VISIBLE,
          edges: {
            ...(controls.eastRiver ? { E: 'river' } : {}),
            ...(controls.southEastRiver ? { SE: 'river' } : {}),
          },
        }),
        '1,0': createTileSnapshot(1, 0, {
          baseTerrain: terrain,
          elevation,
          visibility: outerTileVisibility,
        }),
        '0,1': createTileSnapshot(0, 1, {
          baseTerrain: terrain,
          elevation,
          visibility: outerTileVisibility,
        }),
        '1,1': createTileSnapshot(1, 1, {
          baseTerrain: 'coast',
          elevation: 0.08,
          visibility: TILE_VISIBILITY_FOG_OF_WAR,
        }),
      },
      units: [],
    };
  }, [controls.centerTerrain, controls.eastRiver, controls.fogOuterTiles, controls.southEastRiver]);

  useLoadSandboxScene(sceneData, { log: false });
  useSandboxViewportPreset(CAMERA_PRESET);

  return (
    <div style={infoCardStyle}>
      <div style={{ marginBottom: 6, fontWeight: 700 }}>River Edge Viewer</div>
      <div>Layout: center tile with east and south-east neighbors, arranged as a triangle cluster.</div>
      <div>East shared edge line: {controls.eastRiver ? 'river' : 'flat'} between (0,0) and (1,0)</div>
      <div>South-east shared edge line: {controls.southEastRiver ? 'river' : 'flat'} between (0,0) and (0,1)</div>
      <div>Outer tile visibility: {controls.fogOuterTiles ? 'fog_of_war' : 'visible'}</div>
      <div style={{ marginTop: 6, color: 'rgba(242, 239, 227, 0.72)' }}>
        The active edges are the shared border lines on the center hex. A quiet filler tile sits in the fourth slot because the current buffer layout still expects a 2x2 footprint.
      </div>
    </div>
  );
}
