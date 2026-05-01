import { useMemo } from 'react';
import { useControls } from 'leva';
import { TILE_VISIBILITY_VISIBLE } from '@civ/math';
import type { BaseTerrainType, TerrainFeature } from '@civ/types';
import { useLoadSandboxScene, useSandboxViewportPreset } from '../context';
import { createTileSnapshot } from '../helpers';

const TERRAIN_OPTIONS = {
  'Plains (1)': 1,
  'Grassland (2)': 2,
  'Tundra (3)': 3,
  'Desert (4)': 4,
  'Ocean (5)': 5,
  'Snow (6)': 6,
} as const;

const FEATURE_OPTIONS = {
  'None (0)': 0,
  'Woods (1)': 1,
  'Hills (2)': 2,
  'Rainforest (3)': 3,
  'Marsh (4)': 4,
  'Mountains (5)': 5,
  'Reef (6)': 6,
  'Geothermal Fissure (7)': 7,
} as const;

const TERRAIN_BY_ID: Record<number, BaseTerrainType> = {
  1: 'plains',
  2: 'grassland',
  3: 'tundra',
  4: 'desert',
  5: 'ocean',
  6: 'snow',
};

const FEATURE_BY_ID: Record<number, TerrainFeature> = {
  0: 'none',
  1: 'woods',
  2: 'hills',
  3: 'rainforest',
  4: 'marsh',
  5: 'mountains',
  6: 'reef',
  7: 'geothermal_fissure',
};

const INSPECTOR_CAMERA_PRESET = {
  cameraPosition: [4.8, 3.2, 4.8] as [number, number, number],
  cameraTarget: [0, 0.15, 0] as [number, number, number],
};

const infoCardStyle = {
  position: 'absolute',
  left: 16,
  bottom: 16,
  zIndex: 15,
  width: 320,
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

export function BiomeInspectorScenario() {
  const controls = useControls('Scenario Controls', {
    terrainType: {
      value: TERRAIN_OPTIONS['Grassland (2)'],
      options: TERRAIN_OPTIONS,
      label: 'terrain',
    },
    elevation: {
      value: 0.38,
      min: 0,
      max: 1,
      step: 0.01,
      label: 'elevation',
    },
    featureType: {
      value: FEATURE_OPTIONS['None (0)'],
      options: FEATURE_OPTIONS,
      label: 'feature',
    },
  });

  const terrainType = controls.terrainType as number;
  const elevation = controls.elevation as number;
  const featureType = controls.featureType as number;

  const sceneData = useMemo(() => {
    const baseTerrain = TERRAIN_BY_ID[terrainType] ?? 'grassland';
    const feature = FEATURE_BY_ID[featureType] ?? 'none';

    return {
      width: 1,
      height: 1,
      mapData: {
        '0,0': createTileSnapshot(0, 0, {
          baseTerrain,
          feature,
          visibility: TILE_VISIBILITY_VISIBLE,
          elevation,
        }),
      },
      units: [],
    };
  }, [elevation, featureType, terrainType]);

  useLoadSandboxScene(sceneData, { log: false });
  useSandboxViewportPreset(INSPECTOR_CAMERA_PRESET);

  return (
    <div style={infoCardStyle}>
      <div style={{ marginBottom: 6, fontWeight: 700 }}>Biome Inspector</div>
      <div>Hex: (q: 0, r: 0)</div>
      <div>Buffer: [0.0, 0.0, {terrainType.toFixed(1)}, {elevation.toFixed(2)}, {featureType.toFixed(1)}, 2.0]</div>
      <div>Terrain: {TERRAIN_BY_ID[terrainType] ?? 'grassland'}</div>
      <div>Feature: {FEATURE_BY_ID[featureType] ?? 'none'}</div>
      <div style={{ marginTop: 6, color: 'rgba(242, 239, 227, 0.72)' }}>
        Camera is locked to a tight orbit so material breakup, shoreline motion, and marsh wetness can be tuned in isolation.
      </div>
    </div>
  );
}
