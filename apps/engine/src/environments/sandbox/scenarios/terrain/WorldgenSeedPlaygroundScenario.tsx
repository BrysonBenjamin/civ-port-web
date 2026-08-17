import { useEffect, useMemo, useState } from 'react';
import { folder, useControls } from 'leva';
import { generateWorldSnapshot } from '@civ/logic';
import { axialToWorld } from '@civ/math';
import type { EngineToPortalMessage } from '@civ/protocol';
import { WORLDGEN_OVERLAY_LAYERS, resolveTileRelief, type WorldgenOverlayLayerId } from '@civ/types';
import type {
  BaseTerrainType,
  MapGenerationType,
  ReliefType,
  TerrainFeature,
  Tile,
} from '@civ/types';
import { computeWorldBoundsFromMapData } from '../../../../constants';
import { isEngineToPortalMessage } from '../../../shared/portalMessages';
import { isTrustedSelfMessageEvent } from '../../../shared/portalTransport';
import type { EngineCameraPolicy, EngineSceneData, EngineViewportPreset } from '../../../shared/types';
import { useLoadSandboxScene, useSandboxViewportPreset } from '../context';

type PlaygroundLayer = WorldgenOverlayLayerId;

const MAP_TYPE_OPTIONS: Record<string, MapGenerationType> = {
  Pangaea: 'pangaea',
  Continents: 'continents',
};

const LAYER_OPTIONS: Record<string, PlaygroundLayer> = Object.fromEntries(
  WORLDGEN_OVERLAY_LAYERS.map((layer) => [layer.label, layer.id]),
) as Record<string, PlaygroundLayer>;

const LAYER_DESCRIPTION_BY_ID: Record<PlaygroundLayer, string> = Object.fromEntries(
  WORLDGEN_OVERLAY_LAYERS.map((layer) => [layer.id, layer.description]),
) as Record<PlaygroundLayer, string>;

const panelStyle = {
  position: 'absolute',
  zIndex: 16,
  padding: 12,
  borderRadius: 12,
  background: 'rgba(9, 12, 15, 0.84)',
  color: '#f2efe3',
  border: '1px solid rgba(242, 239, 227, 0.12)',
  boxShadow: '0 18px 36px rgba(0, 0, 0, 0.24)',
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  fontSize: 12,
  lineHeight: 1.45,
  pointerEvents: 'none',
} as const;

const STANDARD_CAMERA_YAW_DEGREES = -30;

function formatRatio(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function formatFloat(value: number): string {
  return value.toFixed(2);
}

function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function formatScale(value: number): string {
  return `${value.toFixed(2)}x`;
}

function resolveBandTerrain(value: number): BaseTerrainType {
  if (value < 0.2) return 'snow';
  if (value < 0.38) return 'tundra';
  if (value < 0.56) return 'plains';
  if (value < 0.74) return 'grassland';
  return 'desert';
}

function transformTileForLayer(
  tile: Tile,
  layer: PlaygroundLayer,
  debug: ReturnType<typeof generateWorldSnapshot>['debug'][string],
): Tile {
  const relief = debug.relief;

  if (layer === 'terrain') {
    return tile;
  }

  if (layer === 'ownership') {
    return {
      ...tile,
      baseTerrain: tile.baseTerrain === 'ocean'
        ? 'ocean'
        : tile.baseTerrain === 'coast'
          ? 'coast'
          : tile.baseTerrain === 'lake'
            ? 'lake'
            : 'plains',
      relief,
      feature: tile.feature === 'volcano' ? 'volcano' : 'none',
    };
  }

  if (layer === 'hydrology') {
    if (tile.baseTerrain === 'ocean' || tile.baseTerrain === 'coast' || tile.baseTerrain === 'lake') {
      return {
        ...tile,
        relief: 'flat',
        feature: 'none',
      };
    }

    if (debug.riverSourceScore !== null) {
      return {
        ...tile,
        baseTerrain: 'snow',
        relief: 'mountains',
        feature: 'none',
      };
    }

    if (debug.riverTermination === 'confluence') {
      return {
        ...tile,
        baseTerrain: 'grassland',
        relief,
        feature: 'woods',
      };
    }

    if (debug.riverTermination === 'outlet') {
      return {
        ...tile,
        baseTerrain: 'desert',
        relief,
        feature: 'none',
      };
    }

    if (debug.riverTermination === 'lake') {
      return {
        ...tile,
        baseTerrain: 'lake',
        relief: 'flat',
        feature: 'none',
      };
    }

    if (debug.riverTermination === 'water') {
      return {
        ...tile,
        baseTerrain: 'coast',
        relief: 'flat',
        feature: 'none',
      };
    }

    if (debug.riverFlowProgress !== null) {
      if (debug.riverFlowProgress < 0.22) {
        return {
          ...tile,
          baseTerrain: 'snow',
          relief: 'mountains',
          feature: 'none',
        };
      }

      if (debug.riverFlowProgress < 0.5) {
        return {
          ...tile,
          baseTerrain: 'tundra',
          relief,
          feature: 'woods',
        };
      }

      if (debug.riverFlowProgress < 0.8) {
        return {
          ...tile,
          baseTerrain: 'grassland',
          relief,
          feature: 'woods',
        };
      }

      return {
        ...tile,
        baseTerrain: 'plains',
        relief,
        feature: 'none',
      };
    }

    if (debug.hasRiver) {
      return {
        ...tile,
        baseTerrain: (debug.riverDistanceToWater <= 2 ? 'grassland' : 'plains'),
        relief,
        feature: 'none',
      };
    }

    return {
      ...tile,
      baseTerrain: debug.riverDistanceToWater <= 2 ? 'tundra' : 'snow',
      relief,
      feature: 'none',
    };
  }

  if (layer === 'elevation') {
    if (debug.heightValue < 0.36) {
      return { ...tile, baseTerrain: 'ocean', relief: 'flat', feature: 'none' };
    }
    if (debug.heightValue < 0.43) {
      return { ...tile, baseTerrain: 'coast', relief: 'flat', feature: 'none' };
    }
    if (debug.elevation > 0.84) {
      return {
        ...tile,
        baseTerrain: 'snow',
        relief: 'mountains',
        feature: tile.feature === 'volcano' ? 'volcano' : 'none',
      };
    }
    if (debug.elevation > 0.56) {
      return { ...tile, baseTerrain: 'tundra', relief: 'hills', feature: 'none' };
    }
    return { ...tile, baseTerrain: resolveBandTerrain(debug.heightValue), relief: 'flat', feature: 'none' };
  }

  if (layer === 'moisture') {
    const feature: TerrainFeature =
      debug.moisture > 0.82
        ? 'rainforest'
        : debug.moisture > 0.68
          ? 'woods'
          : debug.moisture > 0.54
            ? 'marsh'
            : 'none';

    return {
      ...tile,
      baseTerrain:
        debug.moisture < 0.24
          ? 'desert'
          : debug.moisture < 0.44
            ? 'plains'
            : debug.moisture < 0.64
              ? 'grassland'
            : debug.moisture < 0.82
                ? 'tundra'
                : 'grassland',
      relief,
      feature,
    };
  }

  if (layer === 'temperature') {
    return {
      ...tile,
      baseTerrain: resolveBandTerrain(debug.temperature),
      relief,
      feature:
        debug.temperature > 0.76
          ? 'none'
          : debug.temperature > 0.56
            ? 'woods'
            : debug.temperature < 0.2
              ? 'ice'
              : 'none',
    };
  }

  return {
    ...tile,
    baseTerrain:
      debug.tectonicPressure < 0.18
        ? 'snow'
        : debug.tectonicPressure < 0.34
          ? 'tundra'
          : debug.tectonicPressure < 0.52
            ? 'plains'
          : debug.tectonicPressure < 0.7
              ? 'grassland'
              : 'desert',
    relief: (
      debug.tectonicPressure > 0.82
        ? 'mountains'
        : debug.tectonicPressure > 0.6
          ? 'hills'
          : 'flat'
    ) satisfies ReliefType,
    feature:
      debug.tectonicPressure > 0.82 && tile.feature === 'volcano'
        ? 'volcano'
        : 'none',
  };
}

function buildViewportPreset(sceneData: EngineSceneData): EngineViewportPreset | null {
  const bounds = computeWorldBoundsFromMapData(sceneData.mapData);
  if (!bounds) return null;

  const radius = Math.max(bounds.worldWidth, bounds.worldHeight);
  const cameraTarget = [bounds.centerX, 0.15, bounds.centerZ] as [number, number, number];
  const verticalOffset = Math.max(24, radius * 0.72);
  const depthOffset = Math.max(20, radius * 0.66);
  const yawRadians = STANDARD_CAMERA_YAW_DEGREES * (Math.PI / 180);
  const rotatedOffsetX = Math.sin(yawRadians) * depthOffset;
  const rotatedOffsetZ = Math.cos(yawRadians) * depthOffset;
  const cameraPosition = [
    bounds.centerX + rotatedOffsetX,
    verticalOffset,
    bounds.centerZ + rotatedOffsetZ,
  ] as [number, number, number];

  const cameraPolicy: EngineCameraPolicy = {
    mode: 'standardizedWrapped',
    horizontalSpeed: Math.max(14, radius * 0.18),
    verticalSpeed: Math.max(12, radius * 0.15),
    verticalClampMargin: Math.max(3.5, radius * 0.08),
    fixedOffset: [
      cameraPosition[0] - cameraTarget[0],
      cameraPosition[1] - cameraTarget[1],
      cameraPosition[2] - cameraTarget[2],
    ],
    wrapEastWest: sceneData.worldgen?.isWrapped ?? false,
    maxDistanceFactor: 1.65,
    followDamping: 9,
  };

  return { cameraPosition, cameraTarget, cameraPolicy };
}

function summarizeOwnedEdges(tile: Tile | null): string {
  if (!tile) return 'none';

  return (Object.entries(tile.edges ?? {})
    .filter(([, edgeType]) => edgeType !== 'flat')
    .map(([edge, edgeType]) => `${edge}:${edgeType}`)
    .join(', ')) || 'none';
}

function summarizeClimateGates(
  focusedDebug: ReturnType<typeof generateWorldSnapshot>["debug"][string],
): string {
  return `tropics ${formatPercent(focusedDebug.tropicalBiomeBias)} · tropical bias ${formatScale(focusedDebug.tropicalRainforestBias)} · rain ${focusedDebug.rainforestClimateMatch ? 'open' : 'closed'} · woods ${focusedDebug.woodsClimateMatch ? 'open' : 'closed'}`;
}

export function WorldgenSeedPlaygroundScenario() {
  const controls = useControls('Worldgen Playground', {
    'World Seed': folder({
      mapType: {
        value: MAP_TYPE_OPTIONS.Pangaea,
        options: MAP_TYPE_OPTIONS,
        label: 'map type',
      },
      seed: {
        value: 42,
        step: 1,
        min: 1,
        max: 999999,
        label: 'seed',
      },
      riverDensity: {
        value: 1,
        step: 0.1,
        min: 0.2,
        max: 2.5,
        label: 'river density',
      },
      mapSize: {
        value: 48,
        step: 4,
        min: 16,
        max: 80,
        label: 'map size',
      },
      layer: {
        value: LAYER_OPTIONS.Terrain,
        options: LAYER_OPTIONS,
        label: 'layer',
      },
    }),
    'Wrapped World': folder({
      isWrapped: {
        value: false,
        label: 'wrap east-west',
      },
      showCornerMarkers: {
        value: true,
        label: 'corners',
      },
      curvedHorizon: {
        value: false,
        label: 'curved horizon',
      },
      curvatureFactor: {
        value: 0.0015,
        min: 0.0001,
        max: 0.01,
        step: 0.0001,
        label: 'curvature',
      },
    }),
  });

  const mapType = controls.mapType as MapGenerationType;
  const seed = controls.seed as number;
  const riverDensity = controls.riverDensity as number;
  const mapSize = controls.mapSize as number;
  const layer = controls.layer as PlaygroundLayer;
  const isWrapped = controls.isWrapped as boolean;
  const showCornerMarkers = controls.showCornerMarkers as boolean;
  const curvedHorizon = controls.curvedHorizon as boolean;
  const curvatureFactor = controls.curvatureFactor as number;
  const snapshot = useMemo(
    () => generateWorldSnapshot(mapSize, mapSize, { mapType, seed, riverDensity, isWrapped }),
    [isWrapped, mapSize, mapType, riverDensity, seed],
  );
  const riverPathPreview = snapshot.riverPaths.slice(0, 4);
  const [selectedHexId, setSelectedHexId] = useState<string | null>(
    () => snapshot.spawnRecommendations[0]?.hexId ?? null,
  );

  // Re-select the recommended spawn whenever a new snapshot is generated.
  // Render-phase reset instead of a synchronous setState inside an effect.
  const [prevSnapshot, setPrevSnapshot] = useState(snapshot);
  if (prevSnapshot !== snapshot) {
    setPrevSnapshot(snapshot);
    setSelectedHexId(snapshot.spawnRecommendations[0]?.hexId ?? null);
  }

  useEffect(() => {
    const handleMessage = (event: MessageEvent<unknown>) => {
      if (!isTrustedSelfMessageEvent(event)) return;
      if (!isEngineToPortalMessage(event.data)) return;
      const message = event.data as EngineToPortalMessage;
      if (message.type !== 'HEX_CLICKED') return;
      setSelectedHexId(`${message.coord.q},${message.coord.r}`);
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const focusHexId = selectedHexId ?? snapshot.spawnRecommendations[0]?.hexId ?? null;
  const sceneData = useMemo<EngineSceneData>(() => {
    const mapData = Object.fromEntries(
      Object.values(snapshot.map).map((tile) => {
        const debugTile = snapshot.debug[tile.hex_id]!;
        return [tile.hex_id, transformTileForLayer(tile, layer, debugTile)];
      }),
    );

    return {
      width: snapshot.width,
      height: snapshot.height,
      mapData,
      units: [],
      worldgen: snapshot.worldgen,
      wrappedWorld: {
        curvatureEnabled: curvedHorizon,
        curvatureFactor,
      },
      edgeOverlay: focusHexId
        ? {
          focusHexId,
          showAllEdges: true,
          showCornerMarkers,
        }
        : undefined,
    };
  }, [curvatureFactor, curvedHorizon, focusHexId, layer, showCornerMarkers, snapshot]);
  const viewportPreset = useMemo(() => buildViewportPreset(sceneData), [sceneData]);
  const focusedTile = focusHexId ? snapshot.map[focusHexId] ?? null : null;
  const focusedDebug = focusHexId ? snapshot.debug[focusHexId] ?? null : null;
  const focusedSpawnScore = focusHexId ? snapshot.spawnScores[focusHexId] ?? null : null;
  const focusedWorld = focusHexId && focusedTile
    ? axialToWorld(focusedTile.coord.q, focusedTile.coord.r, 1)
    : null;

  useLoadSandboxScene(sceneData, { log: false });
  useSandboxViewportPreset(viewportPreset);

  return (
    <>
      <div style={{ ...panelStyle, top: 16, left: 16, width: 340 }}>
        <div style={{ marginBottom: 8, fontWeight: 700 }}>Seed Playground</div>
        <div>{snapshot.worldgen.mapType} · seed {snapshot.worldgen.seed} · rivers {formatFloat(snapshot.worldgen.riverDensity)} · {snapshot.width}x{snapshot.height}</div>
        <div>layer: {layer}</div>
        <div style={{ marginTop: 8, fontWeight: 700 }}>Wrapped World</div>
        <div>wrap: {snapshot.worldgen.isWrapped ? 'on' : 'off'} · seam: east-west</div>
        <div>curvature: {curvedHorizon ? 'on' : 'off'}{curvedHorizon ? ` · factor ${formatFloat(curvatureFactor)}` : ''}</div>
        <div>camera: standardized · arrows move · wheel zoom</div>
        <div>land {formatRatio(snapshot.summary.landRatio)} · clusters {snapshot.summary.landClusters}</div>
        <div>center land {formatRatio(snapshot.summary.centerLandRatio)} · edge water {formatRatio(snapshot.summary.edgeWaterRatio)}</div>
        <div>rivers {snapshot.summary.riverEdges} · lakes {snapshot.summary.lakeTiles} · cliffs {snapshot.summary.cliffEdges}</div>
        <div>sources {snapshot.summary.riverSources} · paths {snapshot.riverPaths.length} · avg len {formatFloat(snapshot.summary.averageRiverLength)}</div>
        <div>mouths {snapshot.summary.riverWaterTerminations} · confluences {snapshot.summary.riverConfluenceTerminations} · outlets {snapshot.summary.riverOutletTerminations} · lake sinks {snapshot.summary.riverLakeTerminations}</div>
        <div>avg temp {formatFloat(snapshot.summary.averageTemperature)} · avg moisture {formatFloat(snapshot.summary.averageMoisture)}</div>
        <div>tropics {snapshot.summary.tropicalLandTiles} · rainforest {snapshot.summary.tropicalRainforestTiles}</div>
        <div>hill woods {snapshot.summary.hillWoodsTiles} · hill rainforest {snapshot.summary.hillRainforestTiles}</div>
        <div style={{ marginTop: 8, opacity: 0.8 }}>
          Click a tile to inspect its worldgen values and owned river/cliff edges.
        </div>
        <div style={{ marginTop: 8 }}>
          spawn picks: {snapshot.spawnRecommendations.slice(0, 4).map((candidate) => candidate.hexId).join(' · ')}
        </div>
      </div>

      <div style={{ ...panelStyle, right: 16, top: 16, width: 340 }}>
        <div style={{ marginBottom: 8, fontWeight: 700 }}>Layer Legend</div>
        <div>{LAYER_DESCRIPTION_BY_ID[layer]}</div>

        <div style={{ marginTop: 12, fontWeight: 700 }}>River Paths</div>
        <div style={{ display: 'grid', gap: 8, marginTop: 8, maxHeight: '24vh', overflow: 'auto' }}>
          {riverPathPreview.length === 0 && <div style={{ opacity: 0.75 }}>No accepted river paths yet.</div>}
          {riverPathPreview.map((path) => (
            <div key={`${path.sourceHexId}:${path.terminationHexId}`} style={{ padding: 8, borderRadius: 10, background: 'rgba(255, 255, 255, 0.04)', border: '1px solid rgba(242, 239, 227, 0.08)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span>{path.sourceHexId} → {path.terminationHexId}</span>
                <span style={{ opacity: 0.7 }}>{path.termination}</span>
              </div>
              <div style={{ opacity: 0.72, marginTop: 4 }}>len {path.edgeCount} · source {path.sourceRainfallScore.toFixed(2)}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ ...panelStyle, left: 16, bottom: 16, width: 360 }}>
        <div style={{ marginBottom: 8, fontWeight: 700 }}>Tile Inspector</div>
        {(!focusedTile || !focusedDebug) && <div>Select a tile to inspect.</div>}
        {focusedTile && focusedDebug && (
          <>
            <div>{focusedTile.hex_id} · {focusedTile.baseTerrain} · relief {resolveTileRelief(focusedTile)} · feature {focusedTile.feature}</div>
            <div>resource: {focusedTile.resource ?? 'none'} · elevation {formatFloat(focusedDebug.elevation)}</div>
            <div>temperature {formatFloat(focusedDebug.temperature)} · moisture {formatFloat(focusedDebug.moisture)}</div>
            <div>climate gates: {summarizeClimateGates(focusedDebug)}</div>
            <div>height {formatFloat(focusedDebug.heightValue)} · mountain {formatFloat(focusedDebug.mountainSignal)}</div>
            <div>tectonic {formatFloat(focusedDebug.tectonicPressure)} · volcanic {formatFloat(focusedDebug.volcanicSignal)}</div>
            <div>river dist: {formatFloat(focusedDebug.riverDistanceToWater)} · source score {focusedDebug.riverSourceScore === null ? 'none' : formatFloat(focusedDebug.riverSourceScore)}</div>
            <div>river path: {focusedDebug.riverPathLength === null ? 'none' : focusedDebug.riverPathLength} · flow {focusedDebug.riverFlowProgress === null ? 'none' : formatRatio(focusedDebug.riverFlowProgress)} · termination {focusedDebug.riverTermination ?? 'none'}</div>
            <div>flow source: {focusedDebug.riverPathSourceHexId ?? 'none'}</div>
            <div>spawn score: {focusedSpawnScore === null ? 'blocked' : formatFloat(focusedSpawnScore)}</div>
            <div>owned edges: {summarizeOwnedEdges(focusedTile)}</div>
            <div>
              world: {focusedWorld ? `${formatFloat(focusedWorld[0])}, ${formatFloat(focusedWorld[1])}` : 'n/a'}
            </div>
          </>
        )}
      </div>
    </>
  );
}
