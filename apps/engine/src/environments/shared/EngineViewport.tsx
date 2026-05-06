import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { WebGPURenderer } from 'three/webgpu';
import * as THREE from 'three';
import { generateMapBuffer } from '@civ/math';
import {
  DEFAULT_TERRAIN_PALETTE_ID,
  TERRAIN_PALETTE_PRESETS,
  getTerrainPalettePreset,
  type TerrainPalettePreset,
} from '@civ/assets';
import TileGrid from '../../TileGrid';
import HexEdgeOverlay from '../../HexEdgeOverlay';
import ClutterInstanced from '../../ClutterInstanced';
import YieldBillboardInstanced from '../../YieldBillboardInstanced';
import { SplineManager } from '../../terrain/SplineManager';
import { UnitManager } from '../../entities/UnitManager';
import { InputManager } from '../../systems/InputManager';
import { computeWorldBounds, type WorldBounds } from '../../constants';
import { useCartographicTextureAssets } from '../../visuals/factory/AssetLoader';
import {
  DEFAULT_TONE_MAPPING_EXPOSURE,
  createConfiguredWebGPURenderer,
  syncRendererExposure,
} from '../../renderer/createConfiguredWebGPURenderer';
import type {
  SplatUniforms,
  TerrainTextureSet,
} from '../../renderer/materials/SplatMaterial';
import type { EngineSceneData, TileGridDebugView, UnitFocusRequest } from './types';

const DEFAULT_CAMERA_POSITION: [number, number, number] = [24, 60, 120];
const DEFAULT_CAMERA_TARGET: [number, number, number] = [24, 0, 83];
const SHOW_TERRAIN_PALETTE_DEBUG = true;
const ENABLE_TERRAIN_SPLAT_SHADER = false;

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

function SceneLighting({
  azimuth,
  elevation,
  bounds,
  fallbackTarget,
}: {
  azimuth: number;
  elevation: number;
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
      <hemisphereLight args={[0xffffff, 0x444466, 1.2]} position={[targetX, 50, targetZ]} />
      <directionalLight
        ref={lightRef}
        color={0xfff4e0}
        intensity={2.5}
        position={[targetX + offsetX, offsetY, targetZ + offsetZ]}
        castShadow
        shadow-bias={-0.0005}
        shadow-normalBias={0.008}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
      >
        <orthographicCamera
          attach="shadow-camera"
          args={[-shadowExtent, shadowExtent, shadowExtent, -shadowExtent, 0.5, 150]}
        />
      </directionalLight>
    </>
  );
}

interface EngineViewportProps {
  sceneData: EngineSceneData | null;
  cameraPosition?: [number, number, number];
  fallbackCameraTarget?: [number, number, number];
  selectedUnitId?: string | null;
  focusRequest?: UnitFocusRequest | null;
  background?: string;
  enableDebugTools?: boolean;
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
  cameraPosition = DEFAULT_CAMERA_POSITION,
  fallbackCameraTarget = DEFAULT_CAMERA_TARGET,
  selectedUnitId,
  background = '#0a0a0a',
  enableDebugTools = false,
  splatThresholds,
  tileDebugView = 'terrain',
  canvasOverlay,
  children,
}: EngineViewportProps) {
  const initialParams = useMemo(
    () => (
      enableDebugTools
        ? new URLSearchParams(window.location.search)
        : new URLSearchParams()
    ),
    [enableDebugTools],
  );
  const showLightDebug = enableDebugTools && initialParams.has('lightdebug');
  const showTerrainGrid = enableDebugTools && initialParams.has('terraingrid');
  const showSplineDebug = enableDebugTools && initialParams.has('splines');
  const showYieldsDefault = enableDebugTools && initialParams.has('yields');

  const [lightAzimuth, setLightAzimuth] = useState(63);
  const [lightElevation, setLightElevation] = useState(61);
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
      sceneData
        ? generateMapBuffer(sceneData.width, sceneData.height, sceneData.mapData)
        : null
    ),
    [sceneData],
  );
  const worldBounds = useMemo(
    () => (
      sceneData ? computeWorldBounds(sceneData.width, sceneData.height) : null
    ),
    [sceneData],
  );
  const { parchmentTexture, inkCloudMaskTexture } = useCartographicTextureAssets();
  const rendererRef = useRef<WebGPURenderer | null>(null);
  const splatUniformsRef = useRef<SplatUniforms | null>(null);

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

  const cameraTarget = worldBounds
    ? ([worldBounds.centerX, 0, worldBounds.centerZ] as [number, number, number])
    : fallbackCameraTarget;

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
        shadows
        style={{ width: '100%', height: '100%' }}
      >
        <SceneLighting
          azimuth={lightAzimuth}
          elevation={lightElevation}
          bounds={worldBounds}
          fallbackTarget={fallbackCameraTarget}
        />
        {sceneData && (
          <InputManager
            onToggleYieldBillboards={() => setShowYieldBillboards((value) => !value)}
          />
        )}

        {mapBuffer && sceneData && (
          <>
            <TileGrid
              mapBuffer={mapBuffer}
              count={sceneData.width * sceneData.height}
              terrainPalette={terrainPalette}
              debugView={tileDebugView}
              showGrid={showTerrainGrid}
              terrainTextures={terrainTextures ?? undefined}
              parchmentTexture={parchmentTexture ?? undefined}
              cloudMaskTexture={inkCloudMaskTexture ?? undefined}
              onSplatReady={(uniforms) => {
                splatUniformsRef.current = uniforms;
                if (splatThresholds) {
                  splatUniformsRef.current.edge0.value = splatThresholds.edge0;
                  splatUniformsRef.current.edge1.value = splatThresholds.edge1;
                }
              }}
            />
            <HexEdgeOverlay mapData={sceneData.mapData} edgeOverlay={sceneData.edgeOverlay} />
          </>
        )}

        {sceneData && (
          <>
            <YieldBillboardInstanced
              mapData={sceneData.mapData}
              visible={showYieldBillboards}
            />
            <Suspense fallback={null}>
              <ClutterInstanced
                mapData={sceneData.mapData}
                terrainPalette={terrainPalette}
              />
            </Suspense>
            {showSplineDebug && (
              <SplineManager mapData={sceneData.mapData} worldScale={1.0} />
            )}
          </>
        )}

        {sceneData && sceneData.units.length > 0 && (
          <UnitManager
            units={sceneData.units}
            worldScale={1.0}
            selectedUnitId={selectedUnitId}
            terrainPalette={terrainPalette}
          />
        )}

        <OrbitControls makeDefault target={cameraTarget} />
      </Canvas>
      {canvasOverlay}
      {children}
    </div>
  );
}
