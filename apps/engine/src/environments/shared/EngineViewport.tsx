import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ElementRef, ReactNode, RefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { WebGPURenderer } from 'three/webgpu';
import * as THREE from 'three';
import { axialToWorld, generateMapBuffer, parseHexKey } from '@civ/math';
import {
  buildEnginePerfMetricEvent,
  type EnginePerfMetricPhase,
  type EnginePerfMetricsByPhase,
  type EngineRenderDebugEvent,
  type EngineRenderDebugScope,
  type EngineTelemetryContext,
} from '@civ/protocol';
import {
  postMessageToPortal,
  subscribeToPortalMessages,
} from './portalTransport';
import {
  DEFAULT_TERRAIN_PALETTE_ID,
  TERRAIN_PALETTE_PRESETS,
  getTerrainPalettePreset,
  type TerrainPalettePreset,
} from '@civ/assets';
import TileGrid from '../../TileGrid';
import CityBorderOverlay from '../../CityBorderOverlay';
import { CityManager } from '../../entities/CityManager';
import HexEdgeOverlay from '../../HexEdgeOverlay';
import ClutterInstanced from '../../ClutterInstanced';
import LowPolySceneProps from '../../LowPolySceneProps';
import {
  buildLowPolySceneDebugSnapshot,
  type LowPolySceneDebugSnapshot,
} from '../../lowPolySceneBatches';
import ReliefPrimitiveInstanced from '../../ReliefPrimitiveInstanced';
import YieldBillboardInstanced from '../../YieldBillboardInstanced';
import { SplineManager } from '../../terrain/SplineManager';
import { createTerrainSurfaceSampler } from '../../terrain/terrainSurfaceSampler';
import {
  buildWrappedWorldBands,
  type WorldCurvatureSettings,
} from '../../terrain/wrappedWorld';
import {
  clampVerticalScalar,
  composeCameraPosition,
  createCameraAxisFrame,
  normalizeHorizontalScalar,
  projectCameraPosition,
} from '../../camera/standardizedWrappedCamera';
import { UnitManager } from '../../entities/UnitManager';
import { InputManager } from '../../systems/InputManager';
import { computeWorldBounds, computeWorldBoundsFromMapData, type WorldBounds } from '../../constants';
import { useCartographicTextureAssets } from '../../visuals/factory/AssetLoader';
import ParchmentBackground, { type ParchmentVariant } from '../../ParchmentBackground';
import {
  DEFAULT_TONE_MAPPING_EXPOSURE,
  createConfiguredWebGPURenderer,
  syncRendererExposure,
} from '../../renderer/createConfiguredWebGPURenderer';
import type {
  SplatUniforms,
  TerrainTextureSet,
} from '../../renderer/materials/SplatMaterial';
import type {
  EngineCameraPolicy,
  EngineRenderProfile,
  EngineSceneData,
  TileGridDebugView,
  UnitFocusRequest,
} from './types';
import { getEngineRenderProfileConfig } from './renderProfiles';

const DEFAULT_CAMERA_POSITION: [number, number, number] = [24, 60, 120];
const DEFAULT_CAMERA_TARGET: [number, number, number] = [24, 0, 83];
const SHOW_TERRAIN_PALETTE_DEBUG = true;
const ENABLE_TERRAIN_SPLAT_SHADER = false;
const MIN_CAMERA_DISTANCE_FLOOR = 14;
const MAX_CAMERA_DISTANCE_FLOOR = 160;
const PERF_STEADY_SAMPLE_FRAMES = 240;
const PERF_LONG_FRAME_MS = 20;

function nextStandardizedZoomDistance(
  currentDistance: number,
  deltaY: number,
  limits: Pick<OrbitDistanceLimits, 'minDistance' | 'maxDistance'>,
): number {
  // Wheel input is pixel-based for trackpads and typically line-based for mice.
  // An exponential distance adjustment makes both inputs feel proportional,
  // while clamping one event prevents an OS momentum spike from skipping the
  // usable zoom range.
  const boundedDelta = clamp(deltaY, -240, 240);
  return clamp(
    currentDistance * Math.exp(boundedDelta * 0.001),
    limits.minDistance,
    limits.maxDistance,
  );
}

function hashNoise(x: number, y: number): number {
  const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return value - Math.floor(value);
}

function makeProceduralTexture(
  size: number,
  colorAt: (x: number, y: number) => [number, number, number],
): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const [r, g, b] = colorAt(x, y);
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }

  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

function hexToRgb(hex: string): [number, number, number] {
  const normalized = hex.replace('#', '');
  const expanded = normalized.length === 3
    ? normalized.split('').map((char) => `${char}${char}`).join('')
    : normalized;

  return [
    Number.parseInt(expanded.slice(0, 2), 16),
    Number.parseInt(expanded.slice(2, 4), 16),
    Number.parseInt(expanded.slice(4, 6), 16),
  ];
}

function clampByte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function blendRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): [number, number, number] {
  return [
    clampByte(a[0] + (b[0] - a[0]) * t),
    clampByte(a[1] + (b[1] - a[1]) * t),
    clampByte(a[2] + (b[2] - a[2]) * t),
  ];
}

function makeBiomeTexture(
  baseHex: string,
  accentHex: string,
  shadowHex: string,
  scale = 1,
): THREE.DataTexture {
  const base = hexToRgb(baseHex);
  const accent = hexToRgb(accentHex);
  const shadow = hexToRgb(shadowHex);

  return makeProceduralTexture(64, (x, y) => {
    const coarse = hashNoise(x * 0.6 * scale, y * 0.6 * scale);
    const fine = hashNoise(x * 1.8 * scale + 19, y * 1.4 * scale + 31);
    const blend = Math.min(1, Math.max(0, coarse * 0.7 + fine * 0.3));
    const mixed = blendRgb(base, accent, blend * 0.55);
    return blendRgb(shadow, mixed, 0.52 + fine * 0.4);
  });
}

function makeWaterTexture(
  baseHex: string,
  highlightHex: string,
  foamHex: string,
): THREE.DataTexture {
  const base = hexToRgb(baseHex);
  const highlight = hexToRgb(highlightHex);
  const foam = hexToRgb(foamHex);

  return makeProceduralTexture(64, (x, y) => {
    const wave =
      (Math.sin(x * 0.22) + Math.cos(y * 0.31) + Math.sin((x + y) * 0.15)) / 3;
    const ripple = hashNoise(x * 0.9 + 13, y * 1.3 + 29);
    const mixAmount = clamp(0.3 + wave * 0.25 + ripple * 0.2, 0, 1);
    const water = blendRgb(base, highlight, mixAmount);
    return blendRgb(water, foam, clamp(ripple - 0.8, 0, 0.2) * 2.5);
  });
}

function createTerrainTextureSet(terrainPalette: TerrainPalettePreset): TerrainTextureSet {
  return {
    plains: makeBiomeTexture(terrainPalette.terrain.plains, '#d4da7d', '#8c9350', 0.8),
    grassland: makeBiomeTexture(terrainPalette.terrain.grassland, '#7ecf62', '#3e7a35', 0.9),
    tundra: makeBiomeTexture(terrainPalette.terrain.tundra, '#b4cedb', '#6f8794', 0.75),
    desert: makeBiomeTexture(terrainPalette.terrain.desert, '#f0ca7f', '#b88642', 0.65),
    snow: makeBiomeTexture(terrainPalette.terrain.snow, '#ffffff', '#cfdceb', 0.6),
    coast: makeWaterTexture(terrainPalette.terrain.coast, '#9edff4', '#f6f8ff'),
    ocean: makeWaterTexture(terrainPalette.terrain.ocean, '#4a92e3', '#d6efff'),
    lake: makeWaterTexture(terrainPalette.terrain.lake, '#bcfdff', '#f7ffff'),
    rock: makeBiomeTexture(terrainPalette.cliffBase, '#b6977d', terrainPalette.cliffShadow, 1.1),
  };
}

function paletteSwatch(colorValue: string): string {
  return colorValue;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function parseClampedNumber(
  value: string | null,
  fallback: number,
  min: number,
  max: number,
): number {
  if (value === null) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? clamp(parsed, min, max) : fallback;
}

function roundPerformanceMetric(value: number): number {
  return Number(value.toFixed(2));
}

function summarizeFrameSamples(samples: readonly number[]) {
  const sorted = [...samples].sort((a, b) => a - b);
  const total = samples.reduce((sum, sample) => sum + sample, 0);
  const percentileIndex = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));

  return {
    meanMs: total / samples.length,
    p95Ms: sorted[percentileIndex] ?? 0,
    maxMs: sorted[sorted.length - 1] ?? 0,
  };
}

function postEnginePerfMetric<Phase extends EnginePerfMetricPhase>(
  phase: Phase,
  sceneId: string,
  tileCount: number,
  context: EngineTelemetryContext,
  metrics: EnginePerfMetricsByPhase[Phase],
) {
  const message = buildEnginePerfMetricEvent({
    phase,
    sceneId,
    tileCount,
    capturedAtEpochMs: Date.now(),
    context,
    metrics,
  });
  postMessageToPortal(message);
}

function postEngineRenderDebug(
  scope: EngineRenderDebugScope,
  payload: Record<string, unknown>,
) {
  const message: EngineRenderDebugEvent = {
    type: 'ENGINE_RENDER_DEBUG',
    scope,
    payload,
  };
  postMessageToPortal(message);
}

function sphericalToCartesian(
  azimuthDeg: number,
  elevationDeg: number,
  radius: number,
): [number, number, number] {
  const azimuth = azimuthDeg * (Math.PI / 180);
  const elevation = elevationDeg * (Math.PI / 180);
  const cosElevation = Math.cos(elevation);

  return [
    Math.sin(azimuth) * cosElevation * radius,
    Math.sin(elevation) * radius,
    Math.cos(azimuth) * cosElevation * radius,
  ];
}

function LightDebugPanel({
  azimuth,
  elevation,
  exposure,
  onAzimuthChange,
  onElevationChange,
  onExposureChange,
}: {
  azimuth: number;
  elevation: number;
  exposure: number;
  onAzimuthChange: (value: number) => void;
  onElevationChange: (value: number) => void;
  onExposureChange: (value: number) => void;
}) {
  return (
    <div
      style={{
        position: 'absolute',
        top: 16,
        left: 16,
        zIndex: 20,
        width: 220,
        padding: 12,
        borderRadius: 10,
        background: 'rgba(14, 18, 20, 0.82)',
        color: '#f2efe3',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: 12,
        backdropFilter: 'blur(10px)',
        border: '1px solid rgba(242, 239, 227, 0.14)',
        boxShadow: '0 12px 30px rgba(0, 0, 0, 0.22)',
      }}
    >
      <div
        style={{
          marginBottom: 10,
          fontWeight: 700,
          letterSpacing: '0.04em',
          textTransform: 'uppercase',
        }}
      >
        Light Debug
      </div>

      <label style={{ display: 'block', marginBottom: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
          <span>Azimuth</span>
          <span>{azimuth.toFixed(0)}°</span>
        </div>
        <input
          type="range"
          min={-180}
          max={180}
          step={1}
          value={azimuth}
          onChange={(event) => onAzimuthChange(Number(event.target.value))}
          style={{ width: '100%' }}
        />
      </label>

      <label style={{ display: 'block', marginTop: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
          <span>Exposure</span>
          <span>{exposure.toFixed(2)}</span>
        </div>
        <input
          type="range"
          min={1}
          max={1.3}
          step={0.01}
          value={exposure}
          onChange={(event) => onExposureChange(Number(event.target.value))}
          style={{ width: '100%' }}
        />
      </label>

      <label style={{ display: 'block' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
          <span>Elevation</span>
          <span>{elevation.toFixed(0)}°</span>
        </div>
        <input
          type="range"
          min={5}
          max={85}
          step={1}
          value={elevation}
          onChange={(event) => onElevationChange(Number(event.target.value))}
          style={{ width: '100%' }}
        />
      </label>
    </div>
  );
}

function TerrainPaletteDebugPanel({
  paletteId,
  onPaletteChange,
}: {
  paletteId: string;
  onPaletteChange: (id: string) => void;
}) {
  return (
    <div
      style={{
        position: 'absolute',
        top: 16,
        right: 16,
        zIndex: 20,
        width: 244,
        padding: 12,
        borderRadius: 10,
        background: 'rgba(14, 18, 20, 0.82)',
        color: '#f2efe3',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: 12,
        backdropFilter: 'blur(10px)',
        border: '1px solid rgba(242, 239, 227, 0.14)',
        boxShadow: '0 12px 30px rgba(0, 0, 0, 0.22)',
      }}
    >
      <div
        style={{
          marginBottom: 10,
          fontWeight: 700,
          letterSpacing: '0.04em',
          textTransform: 'uppercase',
        }}
      >
        Terrain Palette
      </div>

      <div style={{ display: 'grid', gap: 8 }}>
        {TERRAIN_PALETTE_PRESETS.map((preset) => {
          const selected = preset.id === paletteId;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onPaletteChange(preset.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                width: '100%',
                padding: '8px 10px',
                borderRadius: 8,
                border: selected
                  ? '1px solid rgba(255, 244, 194, 0.72)'
                  : '1px solid rgba(242, 239, 227, 0.12)',
                background: selected
                  ? 'rgba(255, 244, 194, 0.12)'
                  : 'rgba(255, 255, 255, 0.03)',
                color: '#f2efe3',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <span>{preset.label}</span>
              <span style={{ display: 'flex', gap: 4 }}>
                <span
                  style={{
                    width: 16,
                    height: 16,
                    borderRadius: 4,
                    background: paletteSwatch(preset.terrain.plains),
                    border: '1px solid rgba(0, 0, 0, 0.18)',
                  }}
                />
                <span
                  style={{
                    width: 16,
                    height: 16,
                    borderRadius: 4,
                    background: paletteSwatch(preset.cliffShadow),
                    border: '1px solid rgba(0, 0, 0, 0.18)',
                  }}
                />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface SceneFeatureDebugSummary {
  readonly woodsTiles: number;
  readonly rainforestTiles: number;
  readonly visibleFeatureTiles: number;
  readonly fogFeatureTiles: number;
}

function RenderDebugPanel({
  renderProfile,
  sceneFeatureDebug,
  lowPolyDebug,
  lowPolyThemeActive,
}: {
  renderProfile: EngineRenderProfile;
  sceneFeatureDebug: SceneFeatureDebugSummary;
  lowPolyDebug: LowPolySceneDebugSnapshot | null;
  lowPolyThemeActive: boolean;
}) {
  return (
    <div
      data-testid="render-debug-panel"
      style={{
        position: 'absolute',
        top: 16,
        right: 16,
        zIndex: 24,
        width: 320,
        padding: 12,
        borderRadius: 10,
        background: 'rgba(14, 18, 20, 0.9)',
        color: '#f2efe3',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: 12,
        lineHeight: 1.45,
        backdropFilter: 'blur(10px)',
        border: '1px solid rgba(242, 239, 227, 0.14)',
        boxShadow: '0 12px 30px rgba(0, 0, 0, 0.22)',
        whiteSpace: 'pre-wrap',
      }}
    >
      <div
        style={{
          marginBottom: 10,
          fontWeight: 700,
          letterSpacing: '0.04em',
          textTransform: 'uppercase',
        }}
      >
        Render Debug
      </div>
      <div>{`Profile: ${renderProfile}`}</div>
      <div>{`Low Poly Theme: ${lowPolyThemeActive ? 'active' : 'inactive'}`}</div>
      <div>{`Scene woods tiles: ${sceneFeatureDebug.woodsTiles}`}</div>
      <div>{`Scene rainforest tiles: ${sceneFeatureDebug.rainforestTiles}`}</div>
      <div>{`Scene visible tree tiles: ${sceneFeatureDebug.visibleFeatureTiles}`}</div>
      <div>{`Scene fog tree tiles: ${sceneFeatureDebug.fogFeatureTiles}`}</div>
      {lowPolyDebug ? (
        <>
          <div style={{ marginTop: 10 }}>{`Low poly wrap band: ${lowPolyDebug.wrapBandKey}`}</div>
          <div>{`Low poly visible tiles: ${lowPolyDebug.totalVisibleTiles}`}</div>
          <div>{`Low poly woods tiles: ${lowPolyDebug.woodsTiles}`}</div>
          <div>{`Low poly rainforest tiles: ${lowPolyDebug.rainforestTiles}`}</div>
          <div>{`Low poly suppressed tree tiles: ${lowPolyDebug.suppressedTreeTiles}`}</div>
          <div>{`Low poly prop batches: ${lowPolyDebug.propBatchCount} (${lowPolyDebug.propInstanceCount} instances)`}</div>
          <div>{`Low poly asset batches: ${lowPolyDebug.assetBatchCount} (${lowPolyDebug.assetInstanceCount} instances)`}</div>
          <div style={{ marginTop: 8, fontWeight: 700 }}>Asset batches</div>
          {lowPolyDebug.assetBatches.length === 0 ? (
            <div>none</div>
          ) : (
            lowPolyDebug.assetBatches.map((batch) => (
              <div key={batch.key}>
                {`${batch.key}: ${batch.instanceCount} instances, ${batch.status}${batch.renderableCount !== undefined ? `, ${batch.renderableCount} meshes` : ''}${batch.errorMessage ? `, error=${batch.errorMessage}` : ''}`}
              </div>
            ))
          )}
        </>
      ) : (
        <div style={{ marginTop: 10 }}>Low poly debug snapshot pending.</div>
      )}
    </div>
  );
}

function SceneLighting({
  azimuth,
  elevation,
  enableDirectionalShadows,
  bounds,
  fallbackTarget,
}: {
  azimuth: number;
  elevation: number;
  enableDirectionalShadows: boolean;
  bounds: WorldBounds | null;
  fallbackTarget: [number, number, number];
}) {
  const lightRef = useRef<THREE.DirectionalLight>(null);
  const targetRef = useRef(new THREE.Object3D());
  const scene = useThree((state) => state.scene);
  const targetX = bounds?.centerX ?? fallbackTarget[0];
  const targetZ = bounds?.centerZ ?? fallbackTarget[2];
  const [offsetX, offsetY, offsetZ] = useMemo(
    () => sphericalToCartesian(azimuth, elevation, 92),
    [azimuth, elevation],
  );
  const worldSpan = bounds ? Math.max(bounds.worldWidth, bounds.worldHeight) : 120;
  const shadowExtent = Math.min(60, Math.max(42, worldSpan * 0.36));

  useLayoutEffect(() => {
    const light = lightRef.current;
    const target = targetRef.current;
    if (!light) return;

    target.position.set(targetX, 0, targetZ);
    if (!target.parent) {
      scene.add(target);
    }

    light.target = target;
    target.updateMatrixWorld();
    light.target.updateMatrixWorld();

    return () => {
      if (target.parent === scene) {
        scene.remove(target);
      }
    };
  }, [scene, targetX, targetZ]);

  return (
    <>
      <hemisphereLight args={[0xfff4e0, 0x444466, 1.5]} position={[targetX, 50, targetZ]} />
      <directionalLight
        ref={lightRef}
        color={0xfff4e0}
        intensity={1.6}
        position={[targetX + offsetX, offsetY, targetZ + offsetZ]}
        castShadow={enableDirectionalShadows}
        shadow-bias={-0.0005}
        shadow-normalBias={0.008}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      >
        <orthographicCamera
          attach="shadow-camera"
          args={[-shadowExtent, shadowExtent, shadowExtent, -shadowExtent, 0.5, 150]}
        />
      </directionalLight>
    </>
  );
}

type OrbitControlsHandle = ElementRef<typeof OrbitControls>;

function isEditableKeyboardTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  return (
    target.isContentEditable ||
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT'
  );
}

function resolveUnitWorldTarget(
  sceneData: EngineSceneData,
  unitId: string,
): { x: number; z: number } | null {
  const unit = sceneData.units.find((candidate) => candidate.unit_id === unitId);
  if (!unit) return null;

  const tile = sceneData.mapData[unit.position];
  const coord = tile?.coord ?? parseHexKey(unit.position);
  const [x, z] = axialToWorld(coord.q, coord.r, 1);
  return { x, z };
}

interface StandardizedCameraControllerProps {
  cameraPosition: [number, number, number];
  fallbackCameraTarget: [number, number, number];
  cameraPolicy: EngineCameraPolicy;
  orbitDistanceLimits: {
    minDistance: number;
    maxDistance: number;
  };
  controlsRef: RefObject<OrbitControlsHandle | null>;
  focusRequest?: UnitFocusRequest | null;
  sceneData: EngineSceneData | null;
  worldBounds: WorldBounds | null;
}

function StandardizedCameraController({
  cameraPosition,
  fallbackCameraTarget,
  cameraPolicy,
  orbitDistanceLimits,
  controlsRef,
  focusRequest,
  sceneData,
  worldBounds,
}: StandardizedCameraControllerProps) {
  const camera = useThree((state) => state.camera);
  const canvas = useThree((state) => state.gl.domElement);
  const keyStateRef = useRef({
    left: false,
    right: false,
    up: false,
    down: false,
  });
  const actualScalarsRef = useRef<{ horizontal: number; vertical: number } | null>(null);
  const desiredScalarsRef = useRef<{ horizontal: number; vertical: number } | null>(null);
  const actualZoomDistanceRef = useRef(0);
  const desiredZoomDistanceRef = useRef(0);
  const { minDistance, maxDistance } = orbitDistanceLimits;
  const sceneWidth = sceneData?.width;

  const frame = useMemo(
    () => (
      sceneWidth !== undefined && worldBounds
        ? createCameraAxisFrame(worldBounds, sceneWidth)
        : null
    ),
    [sceneWidth, worldBounds],
  );
  const wrapEastWest = (cameraPolicy.wrapEastWest ?? false) && (sceneData?.worldgen?.isWrapped ?? false);
  const horizontalSpeed = cameraPolicy.horizontalSpeed ?? 18;
  const verticalSpeed = cameraPolicy.verticalSpeed ?? 16;
  const verticalClampMargin = cameraPolicy.verticalClampMargin ?? 4;
  const followDamping = cameraPolicy.followDamping ?? 9;
  const focusY = fallbackCameraTarget[1] ?? 0;
  const fixedOffset = useMemo(() => {
    const [offsetX, offsetY, offsetZ] = cameraPolicy.fixedOffset ?? [
      cameraPosition[0] - fallbackCameraTarget[0],
      cameraPosition[1] - fallbackCameraTarget[1],
      cameraPosition[2] - fallbackCameraTarget[2],
    ];
    return new THREE.Vector3(offsetX, offsetY, offsetZ);
  }, [cameraPolicy.fixedOffset, cameraPosition, fallbackCameraTarget]);
  const offsetDirection = useMemo(() => fixedOffset.clone().normalize(), [fixedOffset]);

  useEffect(() => {
    if (!frame) return;

    const controls = controlsRef.current;
    if (!controls) return;

    const initialProjected = projectCameraPosition(
      { x: fallbackCameraTarget[0], z: fallbackCameraTarget[2] },
      frame,
    );
    const normalizedHorizontal = normalizeHorizontalScalar(
      initialProjected.horizontal,
      frame,
      wrapEastWest,
    );
    const normalizedScalars = {
      horizontal: normalizedHorizontal.value,
      vertical: clampVerticalScalar(initialProjected.vertical, frame, verticalClampMargin),
    };
    const initialPlanar = composeCameraPosition(normalizedScalars, frame);

    actualScalarsRef.current = normalizedScalars;
    desiredScalarsRef.current = normalizedScalars;
    actualZoomDistanceRef.current = fixedOffset.length();
    desiredZoomDistanceRef.current = fixedOffset.length();
    controls.target.set(initialPlanar.x, focusY, initialPlanar.z);
    camera.position.set(
      initialPlanar.x + offsetDirection.x * actualZoomDistanceRef.current,
      focusY + offsetDirection.y * actualZoomDistanceRef.current,
      initialPlanar.z + offsetDirection.z * actualZoomDistanceRef.current,
    );
    camera.lookAt(controls.target);
    controls.update();
  }, [
    camera,
    controlsRef,
    fallbackCameraTarget,
    fixedOffset,
    focusY,
    frame,
    offsetDirection,
    verticalClampMargin,
    wrapEastWest,
  ]);

  useEffect(() => {
    if (!frame || !focusRequest) return;

    let focusTarget: { x: number; z: number } | null = null;
    if (focusRequest.hexCoord) {
      const [x, z] = axialToWorld(focusRequest.hexCoord.q, focusRequest.hexCoord.r, 1);
      focusTarget = { x, z };
    } else if (focusRequest.unitId && sceneData) {
      focusTarget = resolveUnitWorldTarget(sceneData, focusRequest.unitId);
    }
    if (!focusTarget) return;

    const projected = projectCameraPosition(focusTarget, frame);
    desiredScalarsRef.current = {
      horizontal: normalizeHorizontalScalar(projected.horizontal, frame, wrapEastWest).value,
      vertical: clampVerticalScalar(projected.vertical, frame, verticalClampMargin),
    };
  }, [focusRequest, frame, sceneData, verticalClampMargin, wrapEastWest]);

  useEffect(() => {
    const resetKeys = () => {
      keyStateRef.current.left = false;
      keyStateRef.current.right = false;
      keyStateRef.current.up = false;
      keyStateRef.current.down = false;
    };

    const handleKey = (pressed: boolean) => (event: KeyboardEvent) => {
      if (pressed && isEditableKeyboardTarget(event.target)) {
        return;
      }

      switch (event.key) {
        case 'ArrowLeft':
          keyStateRef.current.left = pressed;
          break;
        case 'ArrowRight':
          keyStateRef.current.right = pressed;
          break;
        case 'ArrowUp':
          keyStateRef.current.up = pressed;
          break;
        case 'ArrowDown':
          keyStateRef.current.down = pressed;
          break;
        default:
          return;
      }

      event.preventDefault();
    };

    const handleKeyDown = handleKey(true);
    const handleKeyUp = handleKey(false);

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', resetKeys);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', resetKeys);
    };
  }, []);

  useEffect(() => {
    const applyZoom = (deltaY: number) => {
      desiredZoomDistanceRef.current = nextStandardizedZoomDistance(
        desiredZoomDistanceRef.current,
        deltaY,
        { minDistance, maxDistance },
      );
    };

    return subscribeToPortalMessages((message) => {
      if (message.type === 'INPUT_KEY') {
        const pressed = message.phase === 'keydown';
        switch (message.key) {
          case 'ArrowLeft':  keyStateRef.current.left  = pressed; break;
          case 'ArrowRight': keyStateRef.current.right = pressed; break;
          case 'ArrowUp':    keyStateRef.current.up    = pressed; break;
          case 'ArrowDown':  keyStateRef.current.down  = pressed; break;
        }
        return;
      }

      if (message.type === 'INPUT_WHEEL') {
        applyZoom(message.deltaY);
      }
    });
  }, [maxDistance, minDistance]);

  useEffect(() => {
    const handleWheel = (event: WheelEvent) => {
      // Browser and operating-system zoom gestures remain available. Normal
      // wheel input is owned by the map only while the pointer is on its canvas;
      // portal panels live in the parent document and keep native scrolling.
      if (event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      desiredZoomDistanceRef.current = nextStandardizedZoomDistance(
        desiredZoomDistanceRef.current,
        event.deltaY,
        { minDistance, maxDistance },
      );
    };

    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleWheel);
  }, [canvas, maxDistance, minDistance]);

  useFrame((_, delta) => {
    if (!frame) return;

    const controls = controlsRef.current;
    if (!controls) return;

    if (!actualScalarsRef.current || !desiredScalarsRef.current) {
      const projected = projectCameraPosition(
        { x: fallbackCameraTarget[0], z: fallbackCameraTarget[2] },
        frame,
      );
      const initScalars = {
        horizontal: normalizeHorizontalScalar(projected.horizontal, frame, wrapEastWest).value,
        vertical: clampVerticalScalar(projected.vertical, frame, verticalClampMargin),
      };
      actualScalarsRef.current = { ...initScalars };
      desiredScalarsRef.current = { ...initScalars };
      actualZoomDistanceRef.current = fixedOffset.length();
      desiredZoomDistanceRef.current = fixedOffset.length();
      const initTarget = composeCameraPosition(initScalars, frame);
      controls.target.set(initTarget.x, focusY, initTarget.z);
      camera.position.set(
        initTarget.x + offsetDirection.x * actualZoomDistanceRef.current,
        focusY + offsetDirection.y * actualZoomDistanceRef.current,
        initTarget.z + offsetDirection.z * actualZoomDistanceRef.current,
      );
      camera.lookAt(controls.target);
      controls.update();
      return;
    }

    const actualScalars = actualScalarsRef.current;
    const desiredScalars = desiredScalarsRef.current;

    const horizontalIntent = (keyStateRef.current.right ? 1 : 0) - (keyStateRef.current.left ? 1 : 0);
    const verticalIntent = (keyStateRef.current.down ? 1 : 0) - (keyStateRef.current.up ? 1 : 0);
    const nextDesired = {
      horizontal: desiredScalars.horizontal,
      vertical: desiredScalars.vertical,
    };

    if (horizontalIntent !== 0) {
      nextDesired.horizontal += horizontalIntent * horizontalSpeed * delta;
      const normalizedHorizontal = normalizeHorizontalScalar(
        nextDesired.horizontal,
        frame,
        wrapEastWest,
      );
      if (wrapEastWest && normalizedHorizontal.wraps !== 0) {
        const adjustment = -normalizedHorizontal.wraps * frame.horizontalSpan;
        nextDesired.horizontal = normalizedHorizontal.value;
        actualScalars.horizontal += adjustment;
        controls.target.x += frame.horizontalUnitX * adjustment;
        controls.target.z += frame.horizontalUnitZ * adjustment;
        camera.position.set(
          camera.position.x + frame.horizontalUnitX * adjustment,
          camera.position.y,
          camera.position.z + frame.horizontalUnitZ * adjustment,
        );
      } else {
        nextDesired.horizontal = normalizedHorizontal.value;
      }
    }

    if (verticalIntent !== 0) {
      nextDesired.vertical = clampVerticalScalar(
        nextDesired.vertical + verticalIntent * verticalSpeed * delta,
        frame,
        verticalClampMargin,
      );
    }

    desiredScalarsRef.current = nextDesired;

    const smoothing = 1 - Math.exp(-followDamping * delta);
    actualScalars.horizontal += (nextDesired.horizontal - actualScalars.horizontal) * smoothing;
    actualScalars.vertical += (nextDesired.vertical - actualScalars.vertical) * smoothing;
    actualZoomDistanceRef.current += (desiredZoomDistanceRef.current - actualZoomDistanceRef.current) * smoothing;

    const nextTarget = composeCameraPosition(actualScalars, frame);
    controls.target.set(nextTarget.x, focusY, nextTarget.z);
    camera.position.set(
      nextTarget.x + offsetDirection.x * actualZoomDistanceRef.current,
      focusY + offsetDirection.y * actualZoomDistanceRef.current,
      nextTarget.z + offsetDirection.z * actualZoomDistanceRef.current,
    );
    controls.update();
  });

  return null;
}

function EnginePerformanceProbe({
  perfCapture,
  tileCount,
  telemetryContext,
}: {
  perfCapture?: EngineSceneData['perfCapture'];
  tileCount: number;
  telemetryContext: EngineTelemetryContext;
}) {
  const invalidate = useThree((state) => state.invalidate);
  const sampleFrameTarget = useMemo(
    () => parseClampedNumber(
      new URLSearchParams(window.location.search).get('perfframes'),
      PERF_STEADY_SAMPLE_FRAMES,
      30,
      PERF_STEADY_SAMPLE_FRAMES,
    ),
    [],
  );
  const runRef = useRef<{
    key: string | null;
    sceneId: string;
    portalPrepMs: number;
    portalPreparedAtEpochMs: number;
    tileCount: number;
    firstFrameLogged: boolean;
    frameSamples: number[];
    completed: boolean;
  }>({
    key: null,
    sceneId: '',
    portalPrepMs: 0,
    portalPreparedAtEpochMs: 0,
    tileCount: 0,
    firstFrameLogged: false,
    frameSamples: [],
    completed: true,
  });

  useEffect(() => {
    if (!perfCapture) {
      runRef.current.completed = true;
      return;
    }

    const runKey = `${perfCapture.sceneId}:${telemetryContext.renderProfile}:${telemetryContext.environment}:${telemetryContext.scenarioId ?? ''}:${perfCapture.portalPreparedAtEpochMs}`;
    if (runRef.current.key === runKey) {
      return;
    }

    runRef.current = {
      key: runKey,
      sceneId: perfCapture.sceneId,
      portalPrepMs: perfCapture.portalPrepMs,
      portalPreparedAtEpochMs: perfCapture.portalPreparedAtEpochMs,
      tileCount,
      firstFrameLogged: false,
      frameSamples: [],
      completed: false,
    };

    const sceneMetrics = {
      portalPrepMs: roundPerformanceMetric(perfCapture.portalPrepMs),
      ...(perfCapture.snapshotMs === undefined
        ? {}
        : { snapshotMs: roundPerformanceMetric(perfCapture.snapshotMs) }),
      ...(perfCapture.scenePreviewMs === undefined
        ? {}
        : { scenePreviewMs: roundPerformanceMetric(perfCapture.scenePreviewMs) }),
      ...(perfCapture.overlayMs === undefined
        ? {}
        : { overlayMs: roundPerformanceMetric(perfCapture.overlayMs) }),
    };
    postEnginePerfMetric('scene', perfCapture.sceneId, tileCount, telemetryContext, sceneMetrics);
    console.log('[Perf][engine][scene]', JSON.stringify({
      sceneId: perfCapture.sceneId,
      context: telemetryContext,
      tiles: tileCount,
      ...sceneMetrics,
    }));
  }, [
    perfCapture,
    telemetryContext,
    tileCount,
  ]);

  useEffect(() => {
    if (!perfCapture) {
      return undefined;
    }

    let frameId = 0;
    const requestPerfFrame = () => {
      if (runRef.current.completed) {
        return;
      }

      invalidate();
      frameId = window.requestAnimationFrame(requestPerfFrame);
    };

    frameId = window.requestAnimationFrame(requestPerfFrame);
    return () => window.cancelAnimationFrame(frameId);
  }, [invalidate, perfCapture]);

  useFrame((_, delta) => {
    const currentRun = runRef.current;
    if (currentRun.completed || !currentRun.key) {
      return;
    }

    if (!currentRun.firstFrameLogged) {
      currentRun.firstFrameLogged = true;
      const portalPreparedToFirstFrameMs = Date.now() - currentRun.portalPreparedAtEpochMs;
      const firstFrameMetrics = {
        portalPrepMs: roundPerformanceMetric(currentRun.portalPrepMs),
        portalPreparedToFirstFrameMs: roundPerformanceMetric(portalPreparedToFirstFrameMs),
        loadToPlayMs: roundPerformanceMetric(currentRun.portalPrepMs + portalPreparedToFirstFrameMs),
      };
      postEnginePerfMetric('first-frame', currentRun.sceneId, currentRun.tileCount, telemetryContext, firstFrameMetrics);
      console.log('[Perf][engine][first-frame]', JSON.stringify({
        sceneId: currentRun.sceneId,
        context: telemetryContext,
        tiles: currentRun.tileCount,
        ...firstFrameMetrics,
      }));
      return;
    }

    currentRun.frameSamples.push(delta * 1000);
    if (currentRun.frameSamples.length < sampleFrameTarget) {
      return;
    }

    const summary = summarizeFrameSamples(currentRun.frameSamples);
    const longFrames = currentRun.frameSamples.filter((sample) => sample > PERF_LONG_FRAME_MS).length;
    const steadyMetrics = {
      sampleFrames: currentRun.frameSamples.length,
      meanFrameMs: roundPerformanceMetric(summary.meanMs),
      p95FrameMs: roundPerformanceMetric(summary.p95Ms),
      maxFrameMs: roundPerformanceMetric(summary.maxMs),
      meanFps: roundPerformanceMetric(1000 / summary.meanMs),
      longFrameThresholdMs: PERF_LONG_FRAME_MS,
      longFramePct: roundPerformanceMetric((longFrames / currentRun.frameSamples.length) * 100),
    };
    postEnginePerfMetric('steady', currentRun.sceneId, currentRun.tileCount, telemetryContext, steadyMetrics);
    console.log('[Perf][engine][steady]', JSON.stringify({
      sceneId: currentRun.sceneId,
      context: telemetryContext,
      tiles: currentRun.tileCount,
      ...steadyMetrics,
    }));
    currentRun.completed = true;
  });
  return null;
}

interface OrbitCameraResetControllerProps {
  cameraPosition: [number, number, number];
  fallbackCameraTarget: [number, number, number];
  controlsRef: RefObject<OrbitControlsHandle | null>;
  enabled: boolean;
}

function OrbitCameraResetController({
  cameraPosition,
  fallbackCameraTarget,
  controlsRef,
  enabled,
}: OrbitCameraResetControllerProps) {
  const camera = useThree((state) => state.camera);

  useLayoutEffect(() => {
    if (!enabled) return;

    const frameId = window.requestAnimationFrame(() => {
      const controls = controlsRef.current;
      if (!controls) return;

      controls.target.set(
        fallbackCameraTarget[0],
        fallbackCameraTarget[1],
        fallbackCameraTarget[2],
      );
      camera.position.set(
        cameraPosition[0],
        cameraPosition[1],
        cameraPosition[2],
      );
      camera.lookAt(...controls.target.toArray());
      controls.update();
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [camera, cameraPosition, controlsRef, enabled, fallbackCameraTarget]);

  return null;
}

interface EngineViewportProps {
  sceneData: EngineSceneData | null;
  telemetryContext: EngineTelemetryContext;
  cameraPosition?: [number, number, number];
  fallbackCameraTarget?: [number, number, number];
  cameraPolicy?: EngineCameraPolicy;
  worldBoundsOverride?: WorldBounds;
  selectedUnitId?: string | null;
  selectedHexId?: string | null;
  focusRequest?: UnitFocusRequest | null;
  background?: string;
  parchmentVariant?: ParchmentVariant;
  enableDebugTools?: boolean;
  renderProfile?: EngineRenderProfile;
  splatThresholds?: {
    edge0: number;
    edge1: number;
  };
  tileDebugView?: TileGridDebugView;
  canvasOverlay?: ReactNode;
  children?: ReactNode;
}

export default function EngineViewport({
  sceneData,
  telemetryContext,
  cameraPosition = DEFAULT_CAMERA_POSITION,
  fallbackCameraTarget = DEFAULT_CAMERA_TARGET,
  cameraPolicy,
  worldBoundsOverride,
  selectedUnitId,
  selectedHexId,
  focusRequest,
  background = '#2d1a0a',
  parchmentVariant = 'textured',
  enableDebugTools = false,
  renderProfile = 'default',
  splatThresholds,
  tileDebugView = 'terrain',
  canvasOverlay,
  children,
}: EngineViewportProps) {
  const sceneMapData = sceneData?.mapData;
  const sceneWidth = sceneData?.width;
  const sceneHeight = sceneData?.height;
  const sceneWorldgen = sceneData?.worldgen;
  const sceneWrappedWorld = sceneData?.wrappedWorld;
  const sceneEdgeOverlay = sceneData?.edgeOverlay;
  const initialParams = useMemo(
    () => (typeof window === 'undefined' ? new URLSearchParams() : new URLSearchParams(window.location.search)),
    [],
  );
  const showLightDebug = enableDebugTools && initialParams.has('lightdebug');
  const showTerrainGrid = enableDebugTools && initialParams.has('terraingrid');
  const showSplineDebug = enableDebugTools && initialParams.has('splines');
  const showYieldsDefault = enableDebugTools && initialParams.has('yields');
  const renderDebugEnabled = initialParams.get('renderdebug') === '1';
  const renderProfileConfig = getEngineRenderProfileConfig(renderProfile);
  const enableSceneShadows = renderProfileConfig.enableSceneShadows;
  const terrainSurfaceSampler = useMemo(
    () => (sceneMapData ? createTerrainSurfaceSampler(sceneMapData, renderProfile) : undefined),
    [renderProfile, sceneMapData],
  );

  // Lower elevation = sun closer to horizon = longer side-cast shadows that
  // reveal vertical relief (hill peaks, cliffs) instead of a flat overhead wash.
  const [lightAzimuth, setLightAzimuth] = useState(255);
  const [lightElevation, setLightElevation] = useState(35);
  const [toneMappingExposure, setToneMappingExposure] = useState(
    enableDebugTools
      ? parseClampedNumber(
        initialParams.get('exposure'),
        DEFAULT_TONE_MAPPING_EXPOSURE,
        1,
        1.3,
      )
      : DEFAULT_TONE_MAPPING_EXPOSURE,
  );
  const [terrainPaletteId, setTerrainPaletteId] = useState(
    enableDebugTools
      ? getTerrainPalettePreset(
        initialParams.get('plainspalette') ?? DEFAULT_TERRAIN_PALETTE_ID,
      ).id
      : DEFAULT_TERRAIN_PALETTE_ID,
  );
  const [showYieldBillboards, setShowYieldBillboards] = useState(showYieldsDefault);
  const [lowPolySceneDebug, setLowPolySceneDebug] = useState<LowPolySceneDebugSnapshot | null>(null);
  const terrainPalette = useMemo<TerrainPalettePreset>(
    () => getTerrainPalettePreset(terrainPaletteId),
    [terrainPaletteId],
  );
  const terrainTextures = useMemo(
    () => (ENABLE_TERRAIN_SPLAT_SHADER ? createTerrainTextureSet(terrainPalette) : null),
    [terrainPalette],
  );
  const mapBuffer = useMemo(
    () => (
      sceneMapData && sceneWidth !== undefined && sceneHeight !== undefined
        ? generateMapBuffer(sceneWidth, sceneHeight, sceneMapData)
        : null
    ),
    [sceneHeight, sceneMapData, sceneWidth],
  );
  const computedWorldBounds = useMemo(
    () => (
      !worldBoundsOverride && sceneMapData && sceneWidth !== undefined && sceneHeight !== undefined
        ? computeWorldBoundsFromMapData(sceneMapData)
          ?? computeWorldBounds(sceneWidth, sceneHeight)
        : null
    ),
    [sceneHeight, sceneMapData, sceneWidth, worldBoundsOverride],
  );
  const worldBounds = worldBoundsOverride ?? computedWorldBounds;
  const effectiveEdgeOverlay = useMemo(
    () => (
      selectedHexId
        ? {
          ...sceneEdgeOverlay,
          focusHexId: selectedHexId,
          showAllEdges: sceneEdgeOverlay?.showAllEdges ?? true,
        }
        : sceneEdgeOverlay
    ),
    [sceneEdgeOverlay, selectedHexId],
  );
  const { parchmentTexture, inkCloudMaskTexture } = useCartographicTextureAssets();
  const rendererRef = useRef<WebGPURenderer | null>(null);
  const splatUniformsRef = useRef<SplatUniforms | null>(null);
  const orbitControlsRef = useRef<OrbitControlsHandle | null>(null);

  useEffect(() => {
    if (!enableDebugTools) return;

    const params = new URLSearchParams(window.location.search);
    params.set('plainspalette', terrainPaletteId);
    params.set('exposure', toneMappingExposure.toFixed(2));
    if (showYieldBillboards) {
      params.set('yields', '1');
    } else {
      params.delete('yields');
    }
    const query = params.toString();
    window.history.replaceState(
      {},
      '',
      query ? `${window.location.pathname}?${query}` : window.location.pathname,
    );
  }, [enableDebugTools, showYieldBillboards, terrainPaletteId, toneMappingExposure]);

  useEffect(() => {
    if (!rendererRef.current) return;
    syncRendererExposure(rendererRef.current, toneMappingExposure);
  }, [toneMappingExposure]);

  useEffect(() => {
    if (!terrainTextures) return;
    return () => {
      Object.values(terrainTextures).forEach((texture) => texture.dispose());
    };
  }, [terrainTextures]);

  useEffect(() => {
    if (!splatUniformsRef.current || !splatThresholds) return;
    splatUniformsRef.current.edge0.value = splatThresholds.edge0;
    splatUniformsRef.current.edge1.value = splatThresholds.edge1;
  }, [splatThresholds]);

  const cameraTarget = useMemo<[number, number, number]>(
    () => (worldBounds
      ? [worldBounds.centerX, 0, worldBounds.centerZ]
      : fallbackCameraTarget),
    [worldBounds, fallbackCameraTarget],
  );
  const wrappedWorldBands = useMemo(
    () => (
      sceneWidth !== undefined
        ? buildWrappedWorldBands(sceneWidth, sceneWorldgen)
        : [{ key: 'center', x: 0, z: 0 }]
    ),
    [sceneWidth, sceneWorldgen],
  );
  const curvature = useMemo<WorldCurvatureSettings | null>(
    () => (
      sceneWrappedWorld?.curvatureEnabled
        ? {
          enabled: true,
          factor: sceneWrappedWorld.curvatureFactor ?? 0.0015,
          focusX: cameraTarget[0],
          focusZ: cameraTarget[2],
        }
        : null
    ),
    [cameraTarget, sceneWrappedWorld],
  );
  const orbitDistanceLimits = useMemo(() => {
    const worldSpan = worldBounds ? Math.max(worldBounds.worldWidth, worldBounds.worldHeight) : 120;
    const maxDistanceFactor = cameraPolicy?.mode === 'standardizedWrapped'
      ? cameraPolicy.maxDistanceFactor ?? 1.65
      : 2.4;
    return {
      minDistance: Math.max(MIN_CAMERA_DISTANCE_FLOOR, Math.min(24, worldSpan * 0.12)),
      maxDistance: Math.max(MAX_CAMERA_DISTANCE_FLOOR, worldSpan * maxDistanceFactor),
    };
  }, [cameraPolicy, worldBounds]);
  const reliefPrimitiveStyle = renderProfileConfig.reliefPrimitiveStyle;
  const lowPolySceneTheme = renderProfileConfig.themeId === 'lowPolyFacets';
  const sceneFeatureDebug = useMemo<SceneFeatureDebugSummary>(() => {
    let woodsTiles = 0;
    let rainforestTiles = 0;
    let visibleFeatureTiles = 0;
    let fogFeatureTiles = 0;

    for (const tile of Object.values(sceneMapData ?? {})) {
      if (tile.feature !== 'woods' && tile.feature !== 'rainforest') {
        continue;
      }

      if (tile.feature === 'woods') {
        woodsTiles += 1;
      } else {
        rainforestTiles += 1;
      }

      const visibility = tile.visibility ?? 2;
      if (visibility === 1) {
        fogFeatureTiles += 1;
      } else if (visibility > 1) {
        visibleFeatureTiles += 1;
      }
    }

    return {
      woodsTiles,
      rainforestTiles,
      visibleFeatureTiles,
      fogFeatureTiles,
    };
  }, [sceneMapData]);
  const lowPolySceneDebugPreview = useMemo<LowPolySceneDebugSnapshot | null>(() => {
    if (!renderDebugEnabled || !lowPolySceneTheme || !sceneMapData) {
      return null;
    }

    return buildLowPolySceneDebugSnapshot(
      sceneMapData,
      terrainSurfaceSampler,
      wrappedWorldBands[0] ?? { key: 'center', x: 0, z: 0 },
      curvature,
    );
  }, [curvature, lowPolySceneTheme, renderDebugEnabled, sceneMapData, terrainSurfaceSampler, wrappedWorldBands]);
  // When the render profile switches away from the low-poly theme, drop any
  // captured debug snapshot. Done during render (guarded so it runs at most
  // once per transition) instead of in an effect to avoid a cascading render.
  if (!lowPolySceneTheme && lowPolySceneDebug !== null) {
    setLowPolySceneDebug(null);
  }
  const effectiveLowPolySceneDebug = lowPolySceneDebug ?? lowPolySceneDebugPreview;
  const debugAssetPaths = useMemo(
    () => Array.from(new Set((effectiveLowPolySceneDebug?.assetBatches ?? []).map((batch) => batch.assetPath))),
    [effectiveLowPolySceneDebug],
  );

  useEffect(() => {
    if (!renderDebugEnabled) {
      return;
    }

    const payload = {
      renderProfile,
      lowPolyThemeActive: lowPolySceneTheme,
      sceneFeatureDebug,
    };
    console.warn('[RenderDebug][sceneFeatures]', JSON.stringify(payload));
    postEngineRenderDebug('sceneFeatures', payload);
  }, [lowPolySceneTheme, renderDebugEnabled, renderProfile, sceneFeatureDebug]);

  useEffect(() => {
    if (!renderDebugEnabled || !effectiveLowPolySceneDebug) {
      return;
    }

    console.warn('[RenderDebug][lowPolySceneProps]', JSON.stringify(effectiveLowPolySceneDebug));
    postEngineRenderDebug('lowPolySceneProps', effectiveLowPolySceneDebug as unknown as Record<string, unknown>);
  }, [effectiveLowPolySceneDebug, renderDebugEnabled]);

  useEffect(() => {
    if (!renderDebugEnabled || debugAssetPaths.length === 0) {
      return;
    }

    let cancelled = false;

    void Promise.all(debugAssetPaths.map(async (assetPath) => {
      try {
        const response = await fetch(assetPath, { method: 'HEAD' });
        return {
          assetPath,
          ok: response.ok,
          status: response.status,
        };
      } catch (error) {
        return {
          assetPath,
          ok: false,
          error: error instanceof Error ? error.message : String(error),
        };
      }
    })).then((results) => {
      if (cancelled) {
        return;
      }

      console.warn('[RenderDebug][assetFetch]', JSON.stringify(results));
      postEngineRenderDebug('assetFetch', { results });
    });

    return () => {
      cancelled = true;
    };
  }, [debugAssetPaths, renderDebugEnabled]);

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', background }}>
      {showLightDebug && (
        <LightDebugPanel
          azimuth={lightAzimuth}
          elevation={lightElevation}
          exposure={toneMappingExposure}
          onAzimuthChange={setLightAzimuth}
          onElevationChange={setLightElevation}
          onExposureChange={setToneMappingExposure}
        />
      )}
      {enableDebugTools && SHOW_TERRAIN_PALETTE_DEBUG && (
        <TerrainPaletteDebugPanel
          paletteId={terrainPaletteId}
          onPaletteChange={setTerrainPaletteId}
        />
      )}
      {renderDebugEnabled && (
        <RenderDebugPanel
          renderProfile={renderProfile}
          sceneFeatureDebug={sceneFeatureDebug}
          lowPolyDebug={effectiveLowPolySceneDebug}
          lowPolyThemeActive={lowPolySceneTheme}
        />
      )}
      <Canvas
        gl={async (props: Record<string, unknown>) => {
          const renderer = await createConfiguredWebGPURenderer(
            props.canvas as HTMLCanvasElement,
            toneMappingExposure,
          );
          rendererRef.current = renderer;
          return renderer;
        }}
        camera={{ position: cameraPosition, fov: 45 }}
        shadows={enableSceneShadows}
        style={{ width: '100%', height: '100%' }}
      >
        <ParchmentBackground
          worldBounds={worldBounds}
          parchmentTexture={parchmentTexture ?? undefined}
          noiseTexture={inkCloudMaskTexture ?? undefined}
          variant={parchmentVariant}
        />
        <SceneLighting
          azimuth={lightAzimuth}
          elevation={lightElevation}
          enableDirectionalShadows={enableSceneShadows}
          bounds={worldBounds}
          fallbackTarget={fallbackCameraTarget}
        />
        {sceneData && (
          <InputManager
            terrainSurfaceSampler={terrainSurfaceSampler}
            curvature={curvature ?? undefined}
            onToggleYieldBillboards={() => setShowYieldBillboards((value) => !value)}
          />
        )}

        {sceneData?.perfCapture && (
          <EnginePerformanceProbe
            perfCapture={sceneData.perfCapture}
            tileCount={sceneData.width * sceneData.height}
            telemetryContext={telemetryContext}
          />
        )}

        {mapBuffer && sceneData && (
          <>
            {wrappedWorldBands.map((band) => (
              <TileGrid
                key={`tile-grid:${band.key}`}
                mapBuffer={mapBuffer}
                count={sceneData.width * sceneData.height}
                terrainPalette={terrainPalette}
                debugView={tileDebugView}
                showGrid={showTerrainGrid}
                terrainTextures={terrainTextures ?? undefined}
                parchmentTexture={parchmentTexture ?? undefined}
                cloudMaskTexture={inkCloudMaskTexture ?? undefined}
                worldOffset={{ x: band.x, z: band.z }}
                curvature={curvature ?? undefined}
                overlayBuffer={sceneData.overlayColors}
                receiveShadow={enableSceneShadows}
                renderProfile={renderProfile}
                onSplatReady={(uniforms) => {
                  splatUniformsRef.current = uniforms;
                  if (splatThresholds) {
                    splatUniformsRef.current.edge0.value = splatThresholds.edge0;
                    splatUniformsRef.current.edge1.value = splatThresholds.edge1;
                  }
                }}
              />
            ))}
            {wrappedWorldBands.map((band) => (
              <HexEdgeOverlay
                key={`edge-overlay:${band.key}`}
                mapData={sceneData.mapData}
                edgeOverlay={effectiveEdgeOverlay}
                renderProfile={renderProfile}
                wrapBand={band}
                curvature={curvature}
              />
            ))}
            {wrappedWorldBands.map((band) => (
              <CityBorderOverlay
                key={`city-border-overlay:${band.key}`}
                mapData={sceneData.mapData}
                cityBorderOverlay={sceneData.cityBorderOverlay}
                renderProfile={renderProfile}
                wrapBand={band}
                curvature={curvature}
              />
            ))}
            {reliefPrimitiveStyle
              ? wrappedWorldBands.map((band) => (
                <ReliefPrimitiveInstanced
                  key={`relief-primitive:${reliefPrimitiveStyle}:${band.key}`}
                  mapData={sceneData.mapData}
                  terrainPalette={terrainPalette}
                  style={reliefPrimitiveStyle}
                  wrapBand={band}
                  curvature={curvature}
                />
              ))
              : null}
            {lowPolySceneTheme
              ? wrappedWorldBands.map((band) => (
                <LowPolySceneProps
                  key={`low-poly-scene-props:${band.key}`}
                  mapData={sceneData.mapData}
                  terrainSurfaceSampler={terrainSurfaceSampler}
                  wrapBand={band}
                  curvature={curvature}
                  renderDebug={renderDebugEnabled}
                  onDebugSnapshotChange={band.key === 'center' ? setLowPolySceneDebug : undefined}
                />
              ))
              : null}
          </>
        )}

        {sceneData && (
          <>
            {wrappedWorldBands.map((band) => (
              <YieldBillboardInstanced
                key={`yield-billboards:${band.key}`}
                mapData={sceneData.mapData}
                visible={showYieldBillboards}
                renderProfile={renderProfile}
                wrapBand={band}
                curvature={curvature}
              />
            ))}
            {renderProfileConfig.renderGltfClutter
              ? wrappedWorldBands.map((band) => (
              <Suspense key={`clutter:${band.key}`} fallback={null}>
                <ClutterInstanced
                  mapData={sceneData.mapData}
                  terrainSurfaceSampler={terrainSurfaceSampler}
                  terrainPalette={terrainPalette}
                  wrapBand={band}
                  curvature={curvature}
                  animate={renderProfileConfig.animateClutter}
                  castShadow={enableSceneShadows}
                  receiveShadow={enableSceneShadows}
                  renderMountainAssets={renderProfileConfig.renderGltfMountainClutter}
                />
              </Suspense>
              ))
              : null}
            {showSplineDebug && (
              <SplineManager mapData={sceneData.mapData} worldScale={1.0} />
            )}
          </>
        )}

        {sceneData && sceneData.units.length > 0 && (
          <UnitManager
            units={sceneData.units}
            worldScale={1.0}
            terrainSurfaceSampler={terrainSurfaceSampler}
            selectedUnitId={selectedUnitId}
            terrainPalette={terrainPalette}
            renderProfile={renderProfile}
            castShadow={enableSceneShadows}
            receiveShadow={enableSceneShadows}
          />
        )}

        {sceneData && sceneData.cities && sceneData.cities.length > 0 && (
          <CityManager
            cities={sceneData.cities}
            worldScale={1.0}
            terrainSurfaceSampler={terrainSurfaceSampler}
            terrainPalette={terrainPalette}
            renderProfile={renderProfile}
            castShadow={enableSceneShadows}
            receiveShadow={enableSceneShadows}
          />
        )}

        {cameraPolicy?.mode === 'standardizedWrapped' && (
          <StandardizedCameraController
            cameraPosition={cameraPosition}
            fallbackCameraTarget={fallbackCameraTarget}
            cameraPolicy={cameraPolicy}
            orbitDistanceLimits={orbitDistanceLimits}
            controlsRef={orbitControlsRef}
            focusRequest={focusRequest}
            sceneData={sceneData}
            worldBounds={worldBounds}
          />
        )}
        <OrbitCameraResetController
          cameraPosition={cameraPosition}
          fallbackCameraTarget={fallbackCameraTarget}
          controlsRef={orbitControlsRef}
          enabled={cameraPolicy?.mode !== 'standardizedWrapped'}
        />

        <OrbitControls
          ref={orbitControlsRef}
          makeDefault
          {...(cameraPolicy?.mode === 'standardizedWrapped' ? {} : { target: cameraTarget })}
          minDistance={orbitDistanceLimits.minDistance}
          maxDistance={orbitDistanceLimits.maxDistance}
          enableZoom={cameraPolicy?.mode !== 'standardizedWrapped'}
          enablePan={cameraPolicy?.mode !== 'standardizedWrapped'}
          enableRotate={cameraPolicy?.mode !== 'standardizedWrapped'}
        />
      </Canvas>
      {canvasOverlay}
      {children}
    </div>
  );
}
