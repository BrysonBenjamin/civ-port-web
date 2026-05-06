import { useMemo, useRef } from 'react';
import { useControls } from 'leva';
import { validateTileSnapshot } from '@civ/logic';
import {
  FEATURE_ID_TO_TYPE,
  FEATURE_TYPE_IDS,
  TERRAIN_ID_TO_TYPE,
  TERRAIN_TYPE_IDS,
  TILE_VISIBILITY_VISIBLE,
} from '@civ/math';
import { createHexEdges } from '@civ/types';
import { useLoadSandboxScene, useSandboxViewportPreset } from '../context';
import { createTileSnapshot } from '../helpers';

const RELIEF_OPTIONS = {
  Flat: 'flat',
  Hills: 'hills',
  Mountains: 'mountains',
} as const;

const RELIEF_ELEVATION = {
  flat: 0.32,
  hills: 0.58,
  mountains: 0.88,
} as const;

const TERRAIN_OPTIONS = {
  'Plains (1)': TERRAIN_TYPE_IDS.plains,
  'Grassland (2)': TERRAIN_TYPE_IDS.grassland,
  'Tundra (3)': TERRAIN_TYPE_IDS.tundra,
  'Desert (4)': TERRAIN_TYPE_IDS.desert,
  'Ocean (5)': TERRAIN_TYPE_IDS.ocean,
  'Snow (6)': TERRAIN_TYPE_IDS.snow,
  'Coast (7)': TERRAIN_TYPE_IDS.coast,
} as const;

const FEATURE_OPTIONS = {
  'None (0)': FEATURE_TYPE_IDS.none,
  'Woods (1)': FEATURE_TYPE_IDS.woods,
  'Rainforest (3)': FEATURE_TYPE_IDS.rainforest,
  'Marsh (4)': FEATURE_TYPE_IDS.marsh,
  'Reef (6)': FEATURE_TYPE_IDS.reef,
  'Geothermal Fissure (7)': FEATURE_TYPE_IDS.geothermal_fissure,
  'Floodplains (8)': FEATURE_TYPE_IDS.floodplains,
  'Ice (9)': FEATURE_TYPE_IDS.ice,
  'Oasis (10)': FEATURE_TYPE_IDS.oasis,
  'Volcano (11)': FEATURE_TYPE_IDS.volcano,
  'Volcanic Soil (12)': FEATURE_TYPE_IDS.volcanic_soil,
} as const;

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

const errorCardStyle = {
  position: 'absolute',
  top: 16,
  left: 16,
  zIndex: 16,
  maxWidth: 360,
  padding: '10px 12px',
  borderRadius: 12,
  background: 'rgba(90, 18, 18, 0.88)',
  color: '#ffe2dc',
  border: '1px solid rgba(255, 226, 220, 0.24)',
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  fontSize: 12,
  lineHeight: 1.4,
  pointerEvents: 'none',
} as const;

export function BiomeInspectorScenario() {
  const controls = useControls('Scenario Controls', {
    relief: {
      value: RELIEF_OPTIONS.Flat,
      options: RELIEF_OPTIONS,
      label: 'relief',
    },
    terrainType: {
      value: TERRAIN_OPTIONS['Grassland (2)'],
      options: TERRAIN_OPTIONS,
      label: 'terrain',
    },
    featureType: {
      value: FEATURE_OPTIONS['None (0)'],
      options: FEATURE_OPTIONS,
      label: 'feature',
    },
  });

  const relief = controls.relief as keyof typeof RELIEF_ELEVATION;
  const terrainType = controls.terrainType as number;
  const elevation = RELIEF_ELEVATION[relief] ?? RELIEF_ELEVATION.flat;
  const featureType = controls.featureType as number;
  const baseTerrain = TERRAIN_ID_TO_TYPE[terrainType] ?? 'grassland';
  const feature = FEATURE_ID_TO_TYPE[featureType] ?? 'none';
  const simulatedEdges = useMemo(
    () => (feature === 'floodplains' ? createHexEdges({ E: 'river' }) : createHexEdges()),
    [feature],
  );
  const validation = useMemo(
    () =>
      validateTileSnapshot({
        baseTerrain,
        feature,
        elevation,
        edges: simulatedEdges,
      }),
    [baseTerrain, elevation, feature, simulatedEdges],
  );

  const candidateSceneData = useMemo(() => {
    return {
      width: 1,
      height: 1,
      mapData: {
        '0,0': createTileSnapshot(0, 0, {
          baseTerrain,
          feature,
          visibility: TILE_VISIBILITY_VISIBLE,
          elevation,
          edges: simulatedEdges,
        }),
      },
      units: [],
    };
  }, [baseTerrain, elevation, feature, simulatedEdges]);

  const lastValidSceneRef = useRef(candidateSceneData);
  const sceneData = useMemo(() => {
    if (validation.isValid) {
      lastValidSceneRef.current = candidateSceneData;
      return candidateSceneData;
    }

    return lastValidSceneRef.current;
  }, [candidateSceneData, validation.isValid]);

  const renderedTile = sceneData.mapData['0,0'];
  const renderedTerrainId = TERRAIN_TYPE_IDS[renderedTile.baseTerrain];
  const renderedFeatureId = FEATURE_TYPE_IDS[renderedTile.feature];
  const renderedEdges = renderedTile.edges;
  const hasSimulatedRiver = Object.values(renderedEdges).includes('river');

  useLoadSandboxScene(sceneData, { log: false });
  useSandboxViewportPreset(INSPECTOR_CAMERA_PRESET);

  return (
    <>
      {!validation.isValid ? (
        <div style={errorCardStyle}>ERROR: {validation.reason}</div>
      ) : null}
      <div style={infoCardStyle}>
        <div style={{ marginBottom: 6, fontWeight: 700 }}>Biome Inspector</div>
        <div>Hex: (q: 0, r: 0)</div>
        <div>
          Buffer: [0.0, 0.0, {renderedTerrainId.toFixed(1)}, {(renderedTile.elevation ?? 0).toFixed(2)}, {renderedFeatureId.toFixed(1)}, 2.0, {hasSimulatedRiver ? 'river' : 'flat'}, 0.0]
        </div>
        <div>Selected Relief: {relief}</div>
        <div>Selected Terrain: {TERRAIN_ID_TO_TYPE[terrainType] ?? 'grassland'}</div>
        <div>Selected Feature: {FEATURE_ID_TO_TYPE[featureType] ?? 'none'}</div>
        <div>Rendered Terrain: {renderedTile.baseTerrain}</div>
        <div>Rendered Feature: {renderedTile.feature}</div>
        <div>Rendered Edges: NE={renderedEdges.NE}, E={renderedEdges.E}, SE={renderedEdges.SE}</div>
        <div style={{ marginTop: 6, color: 'rgba(242, 239, 227, 0.72)' }}>
          Invalid combinations are blocked at the logic layer, and the buffer stays pinned to the last legal tile until the controls come back into bounds. Floodplains preview with a simulated east-side river edge so they can be inspected in isolation.
        </div>
      </div>
    </>
  );
}
