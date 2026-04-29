import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { WebGPURenderer } from 'three/webgpu'
import { ACESFilmicToneMapping, SRGBColorSpace } from 'three'
import * as THREE from 'three'
import { generateMapBuffer } from '@civ/math'
import {
  DEFAULT_TERRAIN_PALETTE_ID,
  TERRAIN_PALETTE_PRESETS,
  getTerrainPalettePreset,
  type TerrainPalettePreset,
} from '@civ/assets'
import TileGrid from './TileGrid'
import ClutterInstanced from './ClutterInstanced'
import { SplineManager } from './terrain/SplineManager'
import { UnitManager } from './entities/UnitManager'
import { InputManager } from './systems/InputManager'
import { computeWorldBounds, type WorldBounds } from './constants'
import type { IpcMessage } from '@civ/protocol'
import type { SplatUniforms } from './renderer/materials/SplatMaterial'
import type { TerrainFeature } from '@civ/types'

const SEARCH_PARAMS = new URLSearchParams(window.location.search);
const SHOW_LIGHT_DEBUG = SEARCH_PARAMS.has('lightdebug');
const SHOW_TERRAIN_GRID = SEARCH_PARAMS.has('terraingrid');
const SHOW_SPLINE_DEBUG = SEARCH_PARAMS.has('splines');
const SHOW_SPLAT_DEBUG = SEARCH_PARAMS.has('splatdebug');
const SHOW_TERRAIN_PALETTE_DEBUG = true;
const DEFAULT_CAMERA_TARGET: [number, number, number] = [24, 0, 83];
const DEFAULT_EXPOSURE = 1.15;

// ─── Procedural placeholder textures ────────────────────────────────────────
// Replace these with TextureLoader calls once real asset files are available.
// The DataTextures use a simple hash-noise pattern so they look reasonable even
// at this small (64×64) resolution.

function hashNoise(x: number, y: number): number {
  const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return v - Math.floor(v);
}

function makeProceduralTexture(
  size: number,
  fn: (x: number, y: number) => [number, number, number],
): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const [r, g, b] = fn(x, y);
      data[idx]     = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

const GRASS_TEXTURE = makeProceduralTexture(64, (x, y) => {
  const n = hashNoise(x, y);
  return [
    Math.round(55  + n * 25),
    Math.round(100 + n * 45),
    Math.round(35  + n * 20),
  ];
});

const ROCK_TEXTURE = makeProceduralTexture(64, (x, y) => {
  const n = hashNoise(x * 2.3, y * 1.7);
  const base = Math.round(85 + n * 40);
  return [base, Math.round(base * 0.93), Math.round(base * 0.85)];
});

function paletteSwatch(colorValue: string): string {
  return colorValue;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function parseClampedNumber(value: string | null, fallback: number, min: number, max: number): number {
  if (value === null) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? clamp(parsed, min, max) : fallback;
}

function sphericalToCartesian(azimuthDeg: number, elevationDeg: number, radius: number): [number, number, number] {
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
      <div style={{ marginBottom: 10, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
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
      <div style={{ marginBottom: 10, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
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
                border: selected ? '1px solid rgba(255, 244, 194, 0.72)' : '1px solid rgba(242, 239, 227, 0.12)',
                background: selected ? 'rgba(255, 244, 194, 0.12)' : 'rgba(255, 255, 255, 0.03)',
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

function SplatDebugPanel({ uniforms }: { uniforms: SplatUniforms }) {
  const [edge0, setEdge0] = useState(uniforms.edge0.value);
  const [edge1, setEdge1] = useState(uniforms.edge1.value);

  return (
    <div
      style={{
        position: 'absolute',
        bottom: 16,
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
      <div style={{ marginBottom: 10, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
        Splat Threshold
      </div>

      <label style={{ display: 'block', marginBottom: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
          <span>Edge 0 (rock start)</span>
          <span>{edge0.toFixed(2)}</span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={edge0}
          onChange={(e) => {
            const v = Number(e.target.value);
            setEdge0(v);
            uniforms.edge0.value = v;
          }}
          style={{ width: '100%' }}
        />
      </label>

      <label style={{ display: 'block' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
          <span>Edge 1 (grass start)</span>
          <span>{edge1.toFixed(2)}</span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={edge1}
          onChange={(e) => {
            const v = Number(e.target.value);
            setEdge1(v);
            uniforms.edge1.value = v;
          }}
          style={{ width: '100%' }}
        />
      </label>
    </div>
  );
}

function SceneLighting({
  azimuth,
  elevation,
  bounds,
}: {
  azimuth: number;
  elevation: number;
  bounds: WorldBounds | null;
}) {
  const lightRef = useRef<THREE.DirectionalLight>(null);
  const targetRef = useRef(new THREE.Object3D());
  const scene = useThree((state) => state.scene);
  const targetX = bounds?.centerX ?? DEFAULT_CAMERA_TARGET[0];
  const targetZ = bounds?.centerZ ?? DEFAULT_CAMERA_TARGET[2];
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

export default function App() {
  const [mapBuffer, setMapBuffer]       = useState<Float32Array | null>(null);
  const [hexCount,  setHexCount]        = useState<number>(0);
  const [mapDataStore, setMapDataStore] = useState<Record<string, unknown> | null>(null);
  const [unitStore, setUnitStore] = useState<unknown[] | null>(null);
  const [worldBounds, setWorldBounds] = useState<WorldBounds | null>(null);
  const [lightAzimuth, setLightAzimuth] = useState<number>(63);
  const [lightElevation, setLightElevation] = useState<number>(61);
  const [toneMappingExposure, setToneMappingExposure] = useState<number>(
    parseClampedNumber(SEARCH_PARAMS.get('exposure'), DEFAULT_EXPOSURE, 1, 1.3),
  );
  const [terrainPaletteId, setTerrainPaletteId] = useState<string>(
    getTerrainPalettePreset(SEARCH_PARAMS.get('plainspalette') ?? DEFAULT_TERRAIN_PALETTE_ID).id,
  );

  const terrainPalette = useMemo<TerrainPalettePreset>(
    () => getTerrainPalettePreset(terrainPaletteId),
    [terrainPaletteId],
  );

  const rendererRef       = useRef<WebGPURenderer | null>(null);
  const splatUniformsRef  = useRef<SplatUniforms | null>(null);
  const [splatUniformsReady, setSplatUniformsReady] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    params.set('plainspalette', terrainPaletteId);
    params.set('exposure', toneMappingExposure.toFixed(2));
    const query = params.toString();
    window.history.replaceState({}, '', query ? `${window.location.pathname}?${query}` : window.location.pathname);
  }, [terrainPaletteId, toneMappingExposure]);

  useEffect(() => {
    if (!rendererRef.current) return;
    rendererRef.current.toneMappingExposure = toneMappingExposure;
  }, [toneMappingExposure]);

  useEffect(() => {
    const handler = (event: MessageEvent) => {
      const data = event.data as IpcMessage;
      if (data?.type === 'INIT_MAP') {
        console.log('[Engine] INIT_MAP:', data.width, '×', data.height);
        const { width, height, mapData, units } = data;
        const generatedBuffer = generateMapBuffer(width, height, mapData);
        const bounds = computeWorldBounds(width, height);
        setMapBuffer(generatedBuffer);
        setHexCount(width * height);
        setWorldBounds(bounds);
        setMapDataStore(mapData as Record<string, unknown>);
        setUnitStore(units as unknown[]);
      }
    };

    window.addEventListener('message', handler);

    if (window.top === window.self) {
      console.log('[Engine] Standalone sandbox mode.');
      const width = 64;
      const height = 64;
      const mockMapData: Record<string, unknown> = {};

      const lakes = [
        { q: 10, r: 15, radius: 6 },
        { q: 40, r: 35, radius: 7 },
        { q: 25, r: 55, radius: 5 },
      ];

      const explorationCenter = { q: 20, r: 25 };
      const explorationRadius = 18;

      for (let row = 0; row < height; row++) {
        const qOffset = Math.floor(row / 2);
        for (let col = -qOffset; col < width - qOffset; col++) {
          const q = col;
          const r = row;
          const screenCol = col + qOffset;
          const normalizedX = width > 1 ? screenCol / (width - 1) : 0;
          const normalizedY = height > 1 ? row / (height - 1) : 0;

          let isLake = false;
          let lakeMoisture = 0;
          for (const lake of lakes) {
            const dist = Math.hypot(q - lake.q, r - lake.r);
            if (dist <= lake.radius) {
              isLake = true;
              break;
            }

            const moistureFalloff = Math.max(0, 1 - dist / (lake.radius + 8));
            lakeMoisture = Math.max(lakeMoisture, moistureFalloff);
          }

          const distFromCenter = Math.hypot(q - explorationCenter.q, r - explorationCenter.r);
          const visibility = distFromCenter <= explorationRadius ? 1.0 : 0.0;
          const edgeDryness = Math.hypot(normalizedX - 0.5, normalizedY - 0.5) * 2.2;
          const macroMoisture =
            Math.sin(q * 0.14) * 0.55 +
            Math.cos(r * 0.11) * 0.45 +
            Math.sin((q + r) * 0.07) * 0.4 +
            Math.cos((q - r) * 0.09) * 0.25 +
            lakeMoisture * 1.1 -
            edgeDryness * 0.95;
          const ridgeSignal =
            Math.abs(
              Math.sin(q * 0.23) * 0.95 +
              Math.cos(r * 0.19) * 0.65 +
              Math.sin((q - r) * 0.11) * 0.55,
            ) -
            lakeMoisture * 0.65 +
            edgeDryness * 0.12;
          const canopySignal = macroMoisture + lakeMoisture * 0.35;
          const baseTerrain = isLake
            ? 'ocean'
            : macroMoisture > 0.55
              ? 'grassland'
              : macroMoisture > -0.1
                ? 'plains'
                : 'desert';
          let feature: TerrainFeature = 'none';

          if (!isLake) {
            if (ridgeSignal > 1.02 && macroMoisture < 0.35) {
              feature = 'mountains';
            } else if (canopySignal > 0.92) {
              feature = 'rainforest';
            } else if (canopySignal > 0.25) {
              feature = 'woods';
            }
          }

          mockMapData[`${col},${row}`] = {
            baseTerrain,
            visibility,
            feature,
            coord: { q: col, r: row },
          };
        }
      }

      window.postMessage({ type: 'INIT_MAP', width, height, mapData: mockMapData, units: [] }, '*');
    }

    return () => window.removeEventListener('message', handler);
  }, []);

  const cameraTarget = worldBounds
    ? ([worldBounds.centerX, 0, worldBounds.centerZ] as [number, number, number])
    : DEFAULT_CAMERA_TARGET;

  return (
    <div style={{ width: '100vw', height: '100vh', background: '#0a0a0a' }}>
      {SHOW_LIGHT_DEBUG && (
        <LightDebugPanel
          azimuth={lightAzimuth}
          elevation={lightElevation}
          exposure={toneMappingExposure}
          onAzimuthChange={setLightAzimuth}
          onElevationChange={setLightElevation}
          onExposureChange={setToneMappingExposure}
        />
      )}
      {SHOW_TERRAIN_PALETTE_DEBUG && (
        <TerrainPaletteDebugPanel
          paletteId={terrainPaletteId}
          onPaletteChange={setTerrainPaletteId}
        />
      )}
      {SHOW_SPLAT_DEBUG && splatUniformsReady && splatUniformsRef.current && (
        <SplatDebugPanel uniforms={splatUniformsRef.current} />
      )}
      <Canvas
        gl={async (props: Record<string, unknown>) => {
          const renderer = new WebGPURenderer({
            canvas: props.canvas as HTMLCanvasElement,
            antialias: true,
          });
          await renderer.init();
          renderer.toneMapping = ACESFilmicToneMapping;
          renderer.toneMappingExposure = toneMappingExposure;
          renderer.outputColorSpace = SRGBColorSpace;
          rendererRef.current = renderer;
          return renderer;
        }}
        camera={{ position: [24, 60, 120], fov: 45 }}
        shadows
        style={{ width: '100%', height: '100%' }}
      >
        <SceneLighting azimuth={lightAzimuth} elevation={lightElevation} bounds={worldBounds} />
        <InputManager />

        {mapBuffer && (
          <TileGrid
            mapBuffer={mapBuffer}
            count={hexCount}
            terrainPalette={terrainPalette}
            showGrid={SHOW_TERRAIN_GRID}
            grassTexture={GRASS_TEXTURE}
            rockTexture={ROCK_TEXTURE}
            onSplatReady={(u) => { splatUniformsRef.current = u; setSplatUniformsReady(true); }}
          />
        )}

        {mapDataStore && (
          <>
            <Suspense fallback={null}>
              <ClutterInstanced
                mapData={mapDataStore as Record<string, { feature: TerrainFeature; coord: { q: number; r: number } }>}
                terrainPalette={terrainPalette}
              />
            </Suspense>
            {SHOW_SPLINE_DEBUG && <SplineManager mapData={mapDataStore} worldScale={1.0} />}
          </>
        )}
        {unitStore && (
          <UnitManager
            units={unitStore as never[]}
            worldScale={1.0}
            terrainPalette={terrainPalette}
          />
        )}

        <OrbitControls makeDefault target={cameraTarget} />
      </Canvas>
    </div>
  );
}
