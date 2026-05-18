import { useMemo, useRef } from 'react';
import { useControls } from 'leva';
import { validateTileSnapshot } from '@civ/logic';
import {
  FEATURE_ID_TO_TYPE,
  FEATURE_TYPE_IDS,
  encodeEdgeMask,
  generateMapBuffer,
  hexKey,
  resolveVisibleHexBorderOwner,
  TERRAIN_ID_TO_TYPE,
  TERRAIN_TYPE_IDS,
  TILE_BUFFER_OFFSETS,
  TILE_VISIBILITY_FOG_OF_WAR,
  TILE_VISIBILITY_VISIBLE,
  type VisibleHexSide,
} from '@civ/math';
import { createHexEdges, resolveTileRelief, type OwnedHexEdge } from '@civ/types';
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

const HILL_PRESET_OPTIONS = {
  Manual: 'manual',
  'Plains Flat': 'plains-flat',
  'Grassland Flat': 'grassland-flat',
  'Plains Hill': 'plains-hill',
  'Grassland Hill': 'grassland-hill',
  'Desert Hill': 'desert-hill',
  'Tundra Hill': 'tundra-hill',
  'Snow Hill': 'snow-hill',
  'Plains Woods Hill': 'plains-woods-hill',
  'Grassland Woods Hill': 'grassland-woods-hill',
  'Tundra Woods Hill': 'tundra-woods-hill',
  'Plains Rainforest Hill': 'plains-rainforest-hill',
  'Grassland Rainforest Hill': 'grassland-rainforest-hill',
  'Tundra Rainforest Hill': 'tundra-rainforest-hill',
  'Plains Mountain': 'plains-mountain',
  'Grassland Mountain': 'grassland-mountain',
} as const;

type HillPresetId = (typeof HILL_PRESET_OPTIONS)[keyof typeof HILL_PRESET_OPTIONS];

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
  'Hills (2)': FEATURE_TYPE_IDS.hills,
  'Rainforest (3)': FEATURE_TYPE_IDS.rainforest,
  'Marsh (4)': FEATURE_TYPE_IDS.marsh,
  'Mountains (5)': FEATURE_TYPE_IDS.mountains,
  'Reef (6)': FEATURE_TYPE_IDS.reef,
  'Geothermal Fissure (7)': FEATURE_TYPE_IDS.geothermal_fissure,
  'Floodplains (8)': FEATURE_TYPE_IDS.floodplains,
  'Ice (9)': FEATURE_TYPE_IDS.ice,
  'Oasis (10)': FEATURE_TYPE_IDS.oasis,
  'Volcano (11)': FEATURE_TYPE_IDS.volcano,
  'Volcanic Soil (12)': FEATURE_TYPE_IDS.volcanic_soil,
} as const;

const EDGE_LINE_TYPE_OPTIONS = {
  Flat: 'flat',
  River: 'river',
  Cliff: 'cliff',
} as const;

type EdgeLineType = (typeof EDGE_LINE_TYPE_OPTIONS)[keyof typeof EDGE_LINE_TYPE_OPTIONS];

const CENTER_HEX_COORD = { q: 1, r: 1 } as const;
const INSPECTOR_HEX_COORDS = [
  CENTER_HEX_COORD,
  { q: 1, r: 0 },
  { q: 2, r: 0 },
  { q: 2, r: 1 },
  { q: 1, r: 2 },
  { q: 0, r: 2 },
  { q: 0, r: 1 },
] as const;

const HILL_PRESET_CONFIG = {
  'plains-flat': {
    relief: RELIEF_OPTIONS.Flat,
    terrainType: TERRAIN_TYPE_IDS.plains,
    featureType: FEATURE_TYPE_IDS.none,
  },
  'grassland-flat': {
    relief: RELIEF_OPTIONS.Flat,
    terrainType: TERRAIN_TYPE_IDS.grassland,
    featureType: FEATURE_TYPE_IDS.none,
  },
  'plains-hill': {
    relief: RELIEF_OPTIONS.Hills,
    terrainType: TERRAIN_TYPE_IDS.plains,
    featureType: FEATURE_TYPE_IDS.none,
  },
  'grassland-hill': {
    relief: RELIEF_OPTIONS.Hills,
    terrainType: TERRAIN_TYPE_IDS.grassland,
    featureType: FEATURE_TYPE_IDS.none,
  },
  'desert-hill': {
    relief: RELIEF_OPTIONS.Hills,
    terrainType: TERRAIN_TYPE_IDS.desert,
    featureType: FEATURE_TYPE_IDS.none,
  },
  'tundra-hill': {
    relief: RELIEF_OPTIONS.Hills,
    terrainType: TERRAIN_TYPE_IDS.tundra,
    featureType: FEATURE_TYPE_IDS.none,
  },
  'snow-hill': {
    relief: RELIEF_OPTIONS.Hills,
    terrainType: TERRAIN_TYPE_IDS.snow,
    featureType: FEATURE_TYPE_IDS.none,
  },
  'plains-woods-hill': {
    relief: RELIEF_OPTIONS.Hills,
    terrainType: TERRAIN_TYPE_IDS.plains,
    featureType: FEATURE_TYPE_IDS.woods,
  },
  'grassland-woods-hill': {
    relief: RELIEF_OPTIONS.Hills,
    terrainType: TERRAIN_TYPE_IDS.grassland,
    featureType: FEATURE_TYPE_IDS.woods,
  },
  'tundra-woods-hill': {
    relief: RELIEF_OPTIONS.Hills,
    terrainType: TERRAIN_TYPE_IDS.tundra,
    featureType: FEATURE_TYPE_IDS.woods,
  },
  'plains-rainforest-hill': {
    relief: RELIEF_OPTIONS.Hills,
    terrainType: TERRAIN_TYPE_IDS.plains,
    featureType: FEATURE_TYPE_IDS.rainforest,
  },
  'grassland-rainforest-hill': {
    relief: RELIEF_OPTIONS.Hills,
    terrainType: TERRAIN_TYPE_IDS.grassland,
    featureType: FEATURE_TYPE_IDS.rainforest,
  },
  'tundra-rainforest-hill': {
    relief: RELIEF_OPTIONS.Hills,
    terrainType: TERRAIN_TYPE_IDS.tundra,
    featureType: FEATURE_TYPE_IDS.rainforest,
  },
  'plains-mountain': {
    relief: RELIEF_OPTIONS.Mountains,
    terrainType: TERRAIN_TYPE_IDS.plains,
    featureType: FEATURE_TYPE_IDS.none,
  },
  'grassland-mountain': {
    relief: RELIEF_OPTIONS.Mountains,
    terrainType: TERRAIN_TYPE_IDS.grassland,
    featureType: FEATURE_TYPE_IDS.none,
  },
} as const;

function resolveNeighborTerrain(baseTerrain: keyof typeof TERRAIN_TYPE_IDS) {
  return baseTerrain === 'ocean' || baseTerrain === 'coast'
    ? 'plains'
    : 'ocean';
}

function resolveNeighborElevation(baseTerrain: keyof typeof TERRAIN_TYPE_IDS) {
  return baseTerrain === 'ocean' || baseTerrain === 'coast'
    ? 0.28
    : 0.02;
}

const INSPECTOR_CAMERA_PRESET = {
  cameraPosition: [1.5, 8.5, 2.599] as [number, number, number],
  cameraTarget: [1.5, 0.15, 2.598] as [number, number, number],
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
    hillPreset: {
      value: HILL_PRESET_OPTIONS.Manual,
      options: HILL_PRESET_OPTIONS,
      label: 'review preset',
    },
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
    northLine: {
      value: EDGE_LINE_TYPE_OPTIONS.Flat,
      options: EDGE_LINE_TYPE_OPTIONS,
      label: 'north edge',
    },
    northEastLine: {
      value: EDGE_LINE_TYPE_OPTIONS.Flat,
      options: EDGE_LINE_TYPE_OPTIONS,
      label: 'north-east edge',
    },
    southEastLine: {
      value: EDGE_LINE_TYPE_OPTIONS.Flat,
      options: EDGE_LINE_TYPE_OPTIONS,
      label: 'south-east edge',
    },
    southLine: {
      value: EDGE_LINE_TYPE_OPTIONS.Flat,
      options: EDGE_LINE_TYPE_OPTIONS,
      label: 'south edge',
    },
    southWestLine: {
      value: EDGE_LINE_TYPE_OPTIONS.Flat,
      options: EDGE_LINE_TYPE_OPTIONS,
      label: 'south-west edge',
    },
    northWestLine: {
      value: EDGE_LINE_TYPE_OPTIONS.Flat,
      options: EDGE_LINE_TYPE_OPTIONS,
      label: 'north-west edge',
    },
  });

  const hillPreset = controls.hillPreset as HillPresetId;
  const presetConfig = hillPreset === HILL_PRESET_OPTIONS.Manual
    ? null
    : HILL_PRESET_CONFIG[hillPreset];
  const relief = (presetConfig?.relief ?? controls.relief) as keyof typeof RELIEF_ELEVATION;
  const terrainType = (presetConfig?.terrainType ?? controls.terrainType) as number;
  const elevation = RELIEF_ELEVATION[relief] ?? RELIEF_ELEVATION.flat;
  const featureType = (presetConfig?.featureType ?? controls.featureType) as number;
  const northLine = controls.northLine as EdgeLineType;
  const northEastLine = controls.northEastLine as EdgeLineType;
  const southEastLine = controls.southEastLine as EdgeLineType;
  const southLine = controls.southLine as EdgeLineType;
  const southWestLine = controls.southWestLine as EdgeLineType;
  const northWestLine = controls.northWestLine as EdgeLineType;
  const baseTerrain = TERRAIN_ID_TO_TYPE[terrainType] ?? 'grassland';
  const neighborTerrain = resolveNeighborTerrain(baseTerrain);
  const neighborElevation = resolveNeighborElevation(neighborTerrain);
  const feature = FEATURE_ID_TO_TYPE[featureType] ?? 'none';
  const selectedVisibleLines = useMemo<Record<VisibleHexSide, EdgeLineType>>(
    () => ({
      N: northLine,
      NE: northEastLine,
      SE: southEastLine,
      S: southLine,
      SW: southWestLine,
      NW: northWestLine,
    }),
    [northEastLine, northLine, northWestLine, southEastLine, southLine, southWestLine],
  );
  const visibleBorderOwners = useMemo(
    () =>
      Object.fromEntries(
        (Object.keys(selectedVisibleLines) as VisibleHexSide[]).map((side) => [
          side,
          resolveVisibleHexBorderOwner(CENTER_HEX_COORD, side),
        ]),
      ) as Record<VisibleHexSide, ReturnType<typeof resolveVisibleHexBorderOwner>>,
    [selectedVisibleLines],
  );
  const edgeAssignmentsByHex = useMemo(() => {
    const assignments = new Map<string, Partial<Record<OwnedHexEdge, EdgeLineType>>>();

    (Object.entries(selectedVisibleLines) as Array<[VisibleHexSide, EdgeLineType]>).forEach(([side, edgeType]) => {
      if (edgeType === 'flat') {
        return;
      }

      const resolution = visibleBorderOwners[side];
      const key = hexKey(resolution.owner);
      const existing = assignments.get(key) ?? {};
      existing[resolution.edge] = edgeType;
      assignments.set(key, existing);
    });

    return assignments;
  }, [selectedVisibleLines, visibleBorderOwners]);
  const centerOwnedEdges = useMemo(
    () => createHexEdges(edgeAssignmentsByHex.get(hexKey(CENTER_HEX_COORD)) ?? {}),
    [edgeAssignmentsByHex],
  );
  const centerHasAdjacentRiver = Object.values(selectedVisibleLines).includes('river');
  const validationEdges = useMemo(
    () => (
      centerHasAdjacentRiver && !Object.values(centerOwnedEdges).includes('river')
        ? createHexEdges({ ...centerOwnedEdges, E: 'river' })
        : centerOwnedEdges
    ),
    [centerHasAdjacentRiver, centerOwnedEdges],
  );
  const validation = useMemo(
    () =>
      validateTileSnapshot({
        baseTerrain,
        relief,
        feature,
        elevation,
        edges: validationEdges,
      }),
    [baseTerrain, elevation, feature, relief, validationEdges],
  );

  const candidateSceneData = useMemo(() => {
    const mapData = Object.fromEntries(
      INSPECTOR_HEX_COORDS.map((coord) => {
        const isCenter = coord.q === CENTER_HEX_COORD.q && coord.r === CENTER_HEX_COORD.r;

        return [
          hexKey(coord),
          createTileSnapshot(coord.q, coord.r, {
            baseTerrain: isCenter ? baseTerrain : neighborTerrain,
            relief: isCenter ? relief : undefined,
            feature: isCenter ? feature : 'none',
            visibility: isCenter ? TILE_VISIBILITY_VISIBLE : TILE_VISIBILITY_FOG_OF_WAR,
            elevation: isCenter ? elevation : neighborElevation,
            edges: edgeAssignmentsByHex.get(hexKey(coord)),
          }),
        ];
      }),
    );

    return {
      width: 3,
      height: 3,
      mapData,
      units: [],
      edgeOverlay: {
        focusHexId: hexKey(CENTER_HEX_COORD),
        showCornerMarkers: true,
      },
    };
  }, [
    baseTerrain,
    edgeAssignmentsByHex,
    elevation,
    feature,
    neighborElevation,
    neighborTerrain,
  ]);

  const lastValidSceneRef = useRef(candidateSceneData);
  const sceneData = useMemo(() => {
    if (validation.isValid) {
      lastValidSceneRef.current = candidateSceneData;
      return candidateSceneData;
    }

    return lastValidSceneRef.current;
  }, [candidateSceneData, validation.isValid]);

  const renderedTile = sceneData.mapData['1,1'];
  const renderedTerrainId = TERRAIN_TYPE_IDS[renderedTile.baseTerrain];
  const renderedBuffer = generateMapBuffer(1, 1, { [renderedTile.hex_id]: renderedTile });
  const renderedFeatureId = renderedBuffer[TILE_BUFFER_OFFSETS.featureType];
  const renderedEdges = createHexEdges(renderedTile.edges);
  const renderedEdgeMask = encodeEdgeMask(renderedEdges);

  useLoadSandboxScene(sceneData, { log: false });
  useSandboxViewportPreset(INSPECTOR_CAMERA_PRESET);

  return (
    <>
      {!validation.isValid ? (
        <div style={errorCardStyle}>ERROR: {validation.reason}</div>
      ) : null}
      <div style={infoCardStyle}>
        <div style={{ marginBottom: 6, fontWeight: 700 }}>Biome Inspector</div>
        <div>Quick Review Preset: {hillPreset}</div>
        <div>Center Hex: (q: {CENTER_HEX_COORD.q}, r: {CENTER_HEX_COORD.r})</div>
        <div>
          Buffer: [1.0, 1.0, {renderedTerrainId.toFixed(1)}, {(renderedTile.elevation ?? 0).toFixed(2)}, {renderedFeatureId.toFixed(1)}, 2.0, {renderedEdgeMask.toFixed(1)}, 0.0]
        </div>
        <div>Selected Relief: {relief}</div>
        <div>Selected Terrain: {TERRAIN_ID_TO_TYPE[terrainType] ?? 'grassland'}</div>
        <div>Neighbor Terrain: {neighborTerrain}</div>
        <div>Selected Feature: {FEATURE_ID_TO_TYPE[featureType] ?? 'none'}</div>
        <div>Selected Visible Sides: N={northLine}, NE={northEastLine}, SE={southEastLine}</div>
        <div>Selected Visible Sides: S={southLine}, SW={southWestLine}, NW={northWestLine}</div>
        <div>Rendered Terrain: {renderedTile.baseTerrain}</div>
        <div>Rendered Relief: {resolveTileRelief(renderedTile)}</div>
        <div>Rendered Feature: {renderedTile.feature}</div>
        <div>Center Owned Edges: NE={renderedEdges.NE}, E={renderedEdges.E}, SE={renderedEdges.SE}</div>
        <div>Visible Owner Map: N=&gt;SE, NE=&gt;E, SE=&gt;NE</div>
        <div>Visible Owner Map: S=&gt;NW.SE, SW=&gt;W.E, NW=&gt;SW.NE</div>
        <div style={{ marginTop: 6, color: 'rgba(242, 239, 227, 0.72)' }}>
          Review presets lock the center tile to legal flat, hill, wooded, rainforest, and mountain combinations so crest motif and clutter tuning can be compared quickly.
        </div>
        <div style={{ marginTop: 6, color: 'rgba(242, 239, 227, 0.72)' }}>
          Visible-side controls resolve ownership through shared math, and the strip overlay is rendered directly from the center hex’s canonical border segments. Red dots are optional corner markers only.
        </div>
      </div>
    </>
  );
}
