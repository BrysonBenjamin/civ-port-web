import { useEffect, useMemo, useState } from 'react';
import { folder, useControls } from 'leva';
import type { EngineCameraPolicy, EngineSceneData, EngineViewportPreset } from '../../../shared/types';
import {
  buildWorldgenOverlayColorsFromTiles,
  generateWorldSnapshot,
  resolveGeneratedElevation,
  sortWorldgenTilesByAxialRowMajor,
} from '@civ/logic';
import type {
  GeneratedRiverPath,
  WorldgenStageName,
  WorldgenStageSnapshot,
} from '@civ/logic';
import { WORLDGEN_OVERLAY_LAYERS, WORLDGEN_STAGE_NAMES, resolveTileRelief } from '@civ/types';
import type { WorldgenOverlayLayerId } from '@civ/types';
import { axialToWorld } from '@civ/math';
import { isEngineToPortalMessage } from '../../../shared/portalMessages';
import { isTrustedSelfMessageEvent } from '../../../shared/portalTransport';
import { useLoadSandboxScene, useSandboxViewportPreset } from '../context';
import { createTileSnapshot } from '../helpers';
import { computeWorldBoundsFromMapData } from '../../../../constants';

const MAP_TYPE_OPTIONS = {
  Pangaea: 'pangaea',
  Continents: 'continents',
} as const;

const STAGE_OPTIONS: Record<string, WorldgenStageName> = {
  Landmass: 'landmass',
  Climate: 'climate',
  Hydrology: 'hydrology',
  Assembly: 'assembly',
};

const LAYER_OPTIONS: Record<string, WorldgenOverlayLayerId> = Object.fromEntries(
  WORLDGEN_OVERLAY_LAYERS.map((layer) => [layer.label, layer.id]),
) as Record<string, WorldgenOverlayLayerId>;

const LAYER_DESCRIPTION_BY_ID: Record<WorldgenOverlayLayerId, string> = Object.fromEntries(
  WORLDGEN_OVERLAY_LAYERS.map((layer) => [layer.id, layer.description]),
) as Record<WorldgenOverlayLayerId, string>;

const PANEL_STYLE = {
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

function summarizeOwnedEdges(tile: ReturnType<typeof createTileSnapshot> | null): string {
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

function buildRiverAssignments(riverPaths: readonly GeneratedRiverPath[] | undefined) {
  const assignments = new Map<string, Partial<Record<'NE' | 'E' | 'SE', 'river'>>>();

  for (const path of riverPaths ?? []) {
    for (const segment of path.segments) {
      const key = segment.edge.ownerHexId;
      const existing = assignments.get(key) ?? {};
      existing[segment.edge.edge] = 'river';
      assignments.set(key, existing);
    }
  }

  return assignments;
}

function buildSceneTiles(
  snapshot: ReturnType<typeof generateWorldSnapshot>,
  stageSnapshot: WorldgenStageSnapshot | null,
) {
  const riverAssignments = buildRiverAssignments(stageSnapshot?.riverPaths);

  if (stageSnapshot?.map) {
    return sortWorldgenTilesByAxialRowMajor(Object.values(stageSnapshot.map));
  }

  if (stageSnapshot?.sampledTiles) {
    return sortWorldgenTilesByAxialRowMajor(
      Object.values(stageSnapshot.sampledTiles).map((sample) =>
        createTileSnapshot(sample.coord.q, sample.coord.r, {
          baseTerrain: sample.baseTerrain,
          relief: sample.provisionalRelief,
          feature: sample.provisionalFeature,
          elevation: resolveGeneratedElevation(
            sample,
            sample.provisionalFeature,
            sample.provisionalRelief,
          ),
          visibility: 1,
          edges: riverAssignments.get(sample.hexId),
        })),
    );
  }

  return sortWorldgenTilesByAxialRowMajor(Object.values(snapshot.map));
}

export function WorldgenStageReplayScenario() {
  const controls = useControls('Worldgen Stage Replay', {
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
        value: 1.1,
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
      stage: {
        value: STAGE_OPTIONS.Landmass,
        options: STAGE_OPTIONS,
        label: 'stage',
      },
      layer: {
        value: LAYER_OPTIONS.Terrain,
        options: LAYER_OPTIONS,
        label: 'overlay',
      },
    }),
    'Wrapped World': folder({
      isWrapped: {
        value: false,
        label: 'wrap east-west',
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

  const mapType = controls.mapType as 'pangaea' | 'continents';
  const seed = controls.seed as number;
  const riverDensity = controls.riverDensity as number;
  const mapSize = controls.mapSize as number;
  const stage = controls.stage as WorldgenStageName;
  const layer = controls.layer as WorldgenOverlayLayerId;
  const isWrapped = controls.isWrapped as boolean;
  const curvedHorizon = controls.curvedHorizon as boolean;
  const curvatureFactor = controls.curvatureFactor as number;

  const snapshot = useMemo(
    () => generateWorldSnapshot(
      mapSize,
      mapSize,
      { mapType, seed, riverDensity, isWrapped },
      { captureStages: WORLDGEN_STAGE_NAMES },
    ),
    [isWrapped, mapSize, mapType, riverDensity, seed],
  );

  const stageSnapshot = useMemo(
    () => snapshot.stages?.find((entry) => entry.stage === stage) ?? null,
    [snapshot.stages, stage],
  );

  const sceneTiles = useMemo(
    () => buildSceneTiles(snapshot, stageSnapshot),
    [snapshot, stageSnapshot],
  );

  const overlayColors = useMemo(
    () => buildWorldgenOverlayColorsFromTiles(sceneTiles, snapshot.debug, layer),
    [layer, sceneTiles, snapshot.debug],
  );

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
      const message = event.data;
      if (message.type !== 'HEX_CLICKED') return;
      setSelectedHexId(`${message.coord.q},${message.coord.r}`);
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const focusHexId = selectedHexId ?? snapshot.spawnRecommendations[0]?.hexId ?? null;
  const sceneData = useMemo<EngineSceneData>(() => {
    const mapData = Object.fromEntries(sceneTiles.map((tile) => [tile.hex_id, tile]));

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
            showCornerMarkers: true,
          }
        : undefined,
      overlayColors: overlayColors ?? undefined,
    };
  }, [curvatureFactor, curvedHorizon, focusHexId, overlayColors, sceneTiles, snapshot.height, snapshot.width, snapshot.worldgen]);

  const viewportPreset = useMemo(() => buildViewportPreset(sceneData), [sceneData]);
  const focusedTile = focusHexId ? sceneData.mapData[focusHexId] ?? null : null;
  const focusedDebug = focusHexId ? snapshot.debug[focusHexId] ?? null : null;
  const focusedSpawnScore = focusHexId ? snapshot.spawnScores[focusHexId] ?? null : null;
  const focusedWorld = focusHexId && focusedTile
    ? axialToWorld(focusedTile.coord.q, focusedTile.coord.r, 1)
    : null;

  useLoadSandboxScene(sceneData, { log: false });
  useSandboxViewportPreset(viewportPreset);

  return (
    <>
      <div style={{ ...PANEL_STYLE, top: 16, left: 16, width: 360 }}>
        <div style={{ marginBottom: 8, fontWeight: 700 }}>Stage Replay</div>
        <div>{snapshot.worldgen.mapType} · seed {snapshot.worldgen.seed} · rivers {formatFloat(snapshot.worldgen.riverDensity)} · {snapshot.width}x{snapshot.height}</div>
        <div>stage: {stage} · overlay: {layer}</div>
        <div style={{ marginTop: 8, fontWeight: 700 }}>Captured Stages</div>
        <div>{snapshot.stages?.map((entry) => entry.stage).join(' · ') ?? 'assembly'}</div>
        <div style={{ marginTop: 8, fontWeight: 700 }}>Replay Notes</div>
        <div>{LAYER_DESCRIPTION_BY_ID[layer]}</div>
        <div>land {formatRatio(snapshot.summary.landRatio)} · rivers {snapshot.summary.riverEdges} · lakes {snapshot.summary.lakeTiles}</div>
        <div>tropics {snapshot.summary.tropicalLandTiles} · rainforest {snapshot.summary.tropicalRainforestTiles}</div>
        <div>hill woods {snapshot.summary.hillWoodsTiles} · hill rainforest {snapshot.summary.hillRainforestTiles}</div>
        <div>sources {snapshot.summary.riverSources} · avg len {formatFloat(snapshot.summary.averageRiverLength)}</div>
        <div>camera: standardized · arrows move · wheel zoom</div>
        <div style={{ marginTop: 8, opacity: 0.8 }}>Click a tile to inspect the replayed stage and final analysis side by side.</div>
      </div>

      <div style={{ ...PANEL_STYLE, right: 16, top: 16, width: 360 }}>
        <div style={{ marginBottom: 8, fontWeight: 700 }}>Overlay Legend</div>
        <div>{LAYER_DESCRIPTION_BY_ID[layer]}</div>
        <div style={{ marginTop: 8, fontWeight: 700 }}>Stage Path</div>
        <div>{stageSnapshot ? `${stageSnapshot.stage} · ${stageSnapshot.map ? 'resolved map' : 'sampled tiles'}` : 'final assembly only'}</div>
      </div>

      <div style={{ ...PANEL_STYLE, left: 16, bottom: 16, width: 360 }}>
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
