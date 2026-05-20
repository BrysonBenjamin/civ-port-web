import { useMemo } from 'react';
import { useControls } from 'leva';
import { axialToWorld, TILE_VISIBILITY_VISIBLE } from '@civ/math';
import { useLoadSandboxScene, useSandboxViewportPreset } from '../context';
import { createTileSnapshot, forEachScenarioTile } from '../helpers';

const CITY_ID = 'sandbox-city-a';
const OWNER_ID = 'sandbox-player-a';
const TERRITORY_HEX_IDS: readonly string[] = [
  '2,2',
  '3,2',
  '3,1',
  '2,1',
  '1,2',
  '1,3',
  '2,3',
  '4,2',
  '3,3',
] as const;
const TERRITORY_SET = new Set<string>(TERRITORY_HEX_IDS);
const MAP_WIDTH = 7;
const MAP_HEIGHT = 6;
const [targetX, targetZ] = axialToWorld(2, 2, 1);
const CAMERA_PRESET = {
  cameraPosition: [targetX + 1.5, 2.6, targetZ + 1.8] as [number, number, number],
  cameraTarget: [targetX, 0.15, targetZ] as [number, number, number],
};

const COLOR_PRESET_OPTIONS = {
  'Civ Blue': 'civ-blue',
  'Reference White': 'reference-white',
  'Empire Red': 'empire-red',
  'Sun Gold': 'sun-gold',
  'Jade Green': 'jade-green',
} as const;

const COLOR_PRESET_VALUES: Record<(typeof COLOR_PRESET_OPTIONS)[keyof typeof COLOR_PRESET_OPTIONS], string> = {
  'civ-blue': '#8fc2ff',
  'reference-white': '#f4fbff',
  'empire-red': '#d96258',
  'sun-gold': '#d7b35a',
  'jade-green': '#4ea483',
};

const infoCardStyle = {
  position: 'absolute',
  left: 16,
  bottom: 16,
  zIndex: 15,
  width: 360,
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

function buildTerritoryTile(q: number, r: number) {
  const hexId = `${q},${r}`;
  const shared = {
    ownerId: OWNER_ID,
    cityId: CITY_ID,
  };

  switch (hexId) {
    case '2,2':
      return {
        ...createTileSnapshot(q, r, {
          baseTerrain: 'grassland',
          elevation: 0.34,
        }),
        ...shared,
      };
    case '3,2':
      return {
        ...createTileSnapshot(q, r, {
          baseTerrain: 'plains',
          elevation: 0.33,
        }),
        ...shared,
      };
    case '3,1':
      return {
        ...createTileSnapshot(q, r, {
          baseTerrain: 'grassland',
          feature: 'woods',
          elevation: 0.35,
        }),
        ...shared,
      };
    case '2,1':
      return {
        ...createTileSnapshot(q, r, {
          baseTerrain: 'plains',
          elevation: 0.32,
        }),
        ...shared,
      };
    case '1,2':
      return {
        ...createTileSnapshot(q, r, {
          baseTerrain: 'grassland',
          elevation: 0.31,
        }),
        ...shared,
      };
    case '1,3':
      return {
        ...createTileSnapshot(q, r, {
          baseTerrain: 'grassland',
          feature: 'woods',
          elevation: 0.36,
        }),
        ...shared,
      };
    case '2,3':
      return {
        ...createTileSnapshot(q, r, {
          baseTerrain: 'plains',
          elevation: 0.34,
        }),
        ...shared,
      };
    case '4,2':
      return {
        ...createTileSnapshot(q, r, {
          baseTerrain: 'plains',
          elevation: 0.35,
        }),
        ...shared,
      };
    case '3,3':
      return {
        ...createTileSnapshot(q, r, {
          baseTerrain: 'grassland',
          elevation: 0.33,
        }),
        ...shared,
      };
    default:
      return {
        ...createTileSnapshot(q, r, {
          baseTerrain: 'grassland',
          elevation: 0.33,
        }),
        ...shared,
      };
  }
}

function buildScenicOuterTile(q: number, r: number) {
  const hexId = `${q},${r}`;

  switch (hexId) {
    case '5,2':
      return createTileSnapshot(q, r, {
        baseTerrain: 'plains',
        relief: 'mountains',
        elevation: 0.9,
      });
    case '4,1':
      return createTileSnapshot(q, r, {
        baseTerrain: 'tundra',
        relief: 'mountains',
        elevation: 0.84,
      });
    case '4,3':
      return createTileSnapshot(q, r, {
        baseTerrain: 'grassland',
        feature: 'woods',
        elevation: 0.34,
      });
    case '0,2':
      return createTileSnapshot(q, r, {
        baseTerrain: 'grassland',
        feature: 'woods',
        elevation: 0.32,
      });
    case '0,3':
      return createTileSnapshot(q, r, {
        baseTerrain: 'coast',
        elevation: 0.06,
      });
    case '0,4':
      return createTileSnapshot(q, r, {
        baseTerrain: 'ocean',
        elevation: 0.02,
      });
    case '1,4':
      return createTileSnapshot(q, r, {
        baseTerrain: 'coast',
        elevation: 0.06,
      });
    case '2,4':
      return createTileSnapshot(q, r, {
        baseTerrain: 'coast',
        elevation: 0.07,
      });
    case '5,1':
      return createTileSnapshot(q, r, {
        baseTerrain: 'desert',
        elevation: 0.29,
      });
    case '3,0':
      return createTileSnapshot(q, r, {
        baseTerrain: 'tundra',
        elevation: 0.28,
      });
    default: {
      const terrainBand = (q * 13 + r * 7) % 4;
      const baseTerrain = terrainBand === 0
        ? 'plains'
        : terrainBand === 1
          ? 'grassland'
          : terrainBand === 2
            ? 'desert'
            : 'tundra';
      const elevation = 0.27 + (((q + r + 9) % 5) * 0.02);

      return createTileSnapshot(q, r, {
        baseTerrain,
        elevation,
      });
    }
  }
}

export function CityBorderVisualSandboxScenario() {
  const controls = useControls('City Border Visual Sandbox', {
    colorPreset: {
      value: COLOR_PRESET_OPTIONS['Civ Blue'],
      options: COLOR_PRESET_OPTIONS,
      label: 'color preset',
    },
    strokeDepth: {
      value: 0.10,
      min: 0.05,
      max: 0.22,
      step: 0.01,
      label: 'stroke depth',
    },
    glowDepth: {
      value: 0.18,
      min: 0.10,
      max: 0.30,
      step: 0.01,
      label: 'glow depth',
    },
    glowOpacity: {
      value: 0.34,
      min: 0.10,
      max: 0.60,
      step: 0.01,
      label: 'glow opacity',
    },
  });

  const sceneData = useMemo(() => {
    const mapData: Record<string, ReturnType<typeof createTileSnapshot>> = {};

    forEachScenarioTile(MAP_WIDTH, MAP_HEIGHT, (q, r) => {
      const hexId = `${q},${r}`;
      mapData[hexId] = TERRITORY_SET.has(hexId)
        ? {
          ...buildTerritoryTile(q, r),
          visibility: TILE_VISIBILITY_VISIBLE,
        }
        : {
          ...buildScenicOuterTile(q, r),
          visibility: TILE_VISIBILITY_VISIBLE,
        };
    });

    return {
      width: MAP_WIDTH,
      height: MAP_HEIGHT,
      mapData,
      units: [],
      cityBorderOverlay: {
        territoryHexIds: TERRITORY_HEX_IDS,
        playerColor: COLOR_PRESET_VALUES[
          controls.colorPreset as keyof typeof COLOR_PRESET_VALUES
        ],
        strokeDepth: controls.strokeDepth,
        glowDepth: controls.glowDepth,
        glowOpacity: controls.glowOpacity,
      },
    };
  }, [controls.colorPreset, controls.glowDepth, controls.glowOpacity, controls.strokeDepth]);

  useLoadSandboxScene(sceneData, { log: false });
  useSandboxViewportPreset(CAMERA_PRESET);

  return (
    <div style={infoCardStyle}>
      <div style={{ marginBottom: 6, fontWeight: 700 }}>City Border Visual Sandbox</div>
      <div>Scoped 9-hex city territory fixture for player-colored border look-dev.</div>
      <div>Mixed border backdrops include woods, mountain relief, and a coast-to-ocean flank.</div>
      <div>Owned tiles carry `ownerId` and `cityId` for fixture clarity; the perimeter is still derived only from `territoryHexIds`.</div>
      <div style={{ marginTop: 6, color: 'rgba(242, 239, 227, 0.72)' }}>
        Use the Leva controls to tune stroke depth, glow depth, and glow opacity without changing the footprint or touching gameplay ownership.
      </div>
    </div>
  );
}
