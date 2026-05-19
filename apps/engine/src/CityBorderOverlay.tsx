import { useMemo } from 'react';
import * as THREE from 'three';
import {
  getVisibleHexBorderStripWorldPoints,
  VISIBLE_HEX_SIDES,
  type VisibleHexSide,
} from '@civ/math';
import type { EngineTileSnapshot } from '@civ/protocol';
import { resolveTileRelief } from '@civ/types';
import type {
  EngineCityBorderOverlayConfig,
  EngineRenderProfile,
} from './environments/shared/types';
import {
  LOW_POLY_FACETS_THEME,
  isLowPolyFacetsProfile,
  lightenLowPolyCityBorder,
} from './environments/shared/lowPolyTheme';
import { HexConstants } from './constants';
import {
  applyWrappedWorldOffset,
  type WorldCurvatureSettings,
  type WrappedWorldBand,
} from './terrain/wrappedWorld';

interface CityBorderOverlayProps {
  mapData: Record<string, EngineTileSnapshot>;
  cityBorderOverlay?: EngineCityBorderOverlayConfig;
  renderProfile?: EngineRenderProfile;
  wrapBand?: WrappedWorldBand;
  curvature?: WorldCurvatureSettings | null;
}

interface BorderStripInstance {
  key: string;
  geometry: THREE.BufferGeometry;
  color: string;
  emissive: string;
  opacity: number;
  renderOrder: number;
  polygonOffsetFactor: number;
  polygonOffsetUnits: number;
}

const HEX_TOP_SURFACE_Y = 0.25;
const BORDER_SURFACE_EPSILON = 0.003;
const DEFAULT_STROKE_INSET = 0.11;
const DEFAULT_GLOW_INSET = 0.08;
const DEFAULT_STROKE_DEPTH = 0.07;
const DEFAULT_GLOW_DEPTH = 0.12;
const DEFAULT_GLOW_OPACITY = 0.34;
const CORE_OPACITY = 0.96;
const CORE_RENDER_ORDER = 7;
const GLOW_RENDER_ORDER = 6;
const CORE_POLYGON_OFFSET_FACTOR = -3;
const CORE_POLYGON_OFFSET_UNITS = -3;
const GLOW_POLYGON_OFFSET_FACTOR = -2;
const GLOW_POLYGON_OFFSET_UNITS = -2;
const GLOW_LIGHTEN_FACTOR = 0.45;
const EMISSIVE_LIGHTEN_FACTOR = 0.20;
const FOG_OPACITY_FACTOR = 0.7;

function buildStripGeometry(
  vertices: readonly [
    [number, number, number],
    [number, number, number],
    [number, number, number],
    [number, number, number],
  ],
): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(vertices.flat(), 3),
  );
  geometry.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute([
      0, 1, 0,
      0, 1, 0,
      0, 1, 0,
      0, 1, 0,
    ], 3),
  );
  geometry.setAttribute(
    'uv',
    new THREE.Float32BufferAttribute([
      0, 0,
      1, 0,
      1, 1,
      0, 1,
    ], 2),
  );
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  return geometry;
}

function resolveEdgeSurfaceLift(tile: EngineTileSnapshot): number {
  const elevation = tile.elevation ?? 0.3;
  const relief = resolveTileRelief(tile);
  const isMountainRelief = relief === 'mountains' || tile.feature === 'volcano' || elevation >= 0.75;
  const isHillRelief = relief === 'hills' || elevation >= 0.45;

  if (isMountainRelief) {
    return elevation * 1.18 * 0.22;
  }

  if (isHillRelief) {
    return elevation * 0.22;
  }

  return 0;
}

function resolveVisibleSideNeighbor(
  origin: { q: number; r: number },
  side: VisibleHexSide,
): { q: number; r: number } {
  switch (side) {
    case 'N':
      return { q: origin.q, r: origin.r + 1 };
    case 'NE':
      return { q: origin.q + 1, r: origin.r };
    case 'SE':
      return { q: origin.q + 1, r: origin.r - 1 };
    case 'S':
      return { q: origin.q, r: origin.r - 1 };
    case 'SW':
      return { q: origin.q - 1, r: origin.r };
    case 'NW':
      return { q: origin.q - 1, r: origin.r + 1 };
  }
}

function lightenColor(hex: string, amount: number): string {
  const color = new THREE.Color(hex);
  color.lerp(new THREE.Color('#ffffff'), amount);
  return `#${color.getHexString()}`;
}

function buildBorderStrip(
  key: string,
  tile: EngineTileSnapshot,
  side: VisibleHexSide,
  outerInset: number,
  depth: number,
  color: string,
  opacity: number,
  renderOrder: number,
  polygonOffsetFactor: number,
  polygonOffsetUnits: number,
  wrapBand: WrappedWorldBand,
  curvature?: WorldCurvatureSettings | null,
): BorderStripInstance | null {
  if ((tile.visibility ?? 0) === 0) {
    return null;
  }

  const stripY =
    HEX_TOP_SURFACE_Y +
    resolveEdgeSurfaceLift(tile) +
    BORDER_SURFACE_EPSILON;
  // Build an inset ownership band by stitching together the inner rails of two
  // canonical strip samples instead of introducing a second edge primitive.
  const [, , outerEnd, outerStart] = getVisibleHexBorderStripWorldPoints(
    tile.coord,
    side,
    HexConstants.SIZE,
    outerInset,
  );
  const [, , innerEnd, innerStart] = getVisibleHexBorderStripWorldPoints(
    tile.coord,
    side,
    HexConstants.SIZE,
    outerInset + depth,
  );

  return {
    key,
    geometry: buildStripGeometry([
      applyWrappedWorldOffset(new THREE.Vector3(outerStart[0], stripY, outerStart[1]), wrapBand, curvature).toArray() as [number, number, number],
      applyWrappedWorldOffset(new THREE.Vector3(outerEnd[0], stripY, outerEnd[1]), wrapBand, curvature).toArray() as [number, number, number],
      applyWrappedWorldOffset(new THREE.Vector3(innerEnd[0], stripY, innerEnd[1]), wrapBand, curvature).toArray() as [number, number, number],
      applyWrappedWorldOffset(new THREE.Vector3(innerStart[0], stripY, innerStart[1]), wrapBand, curvature).toArray() as [number, number, number],
    ]),
    color,
    emissive: lightenColor(color, EMISSIVE_LIGHTEN_FACTOR),
    opacity: (tile.visibility ?? 0) === 1 ? opacity * FOG_OPACITY_FACTOR : opacity,
    renderOrder,
    polygonOffsetFactor,
    polygonOffsetUnits,
  };
}

export default function CityBorderOverlay({
  mapData,
  cityBorderOverlay,
  renderProfile = 'default',
  wrapBand = { key: 'center', x: 0, z: 0 },
  curvature,
}: CityBorderOverlayProps) {
  const borderStrips = useMemo(() => {
    if (!cityBorderOverlay || cityBorderOverlay.territoryHexIds.length === 0) {
      return [];
    }

    const territorySet = new Set(cityBorderOverlay.territoryHexIds);
    const strokeDepth = cityBorderOverlay.strokeDepth ?? DEFAULT_STROKE_DEPTH;
    const glowDepth = cityBorderOverlay.glowDepth ?? DEFAULT_GLOW_DEPTH;
    const glowOpacity = cityBorderOverlay.glowOpacity ?? DEFAULT_GLOW_OPACITY;
    const coreColor = cityBorderOverlay.playerColor;
    const lowPolyBorder = isLowPolyFacetsProfile(renderProfile);
    const glowColor = lowPolyBorder
      ? lightenLowPolyCityBorder(coreColor, LOW_POLY_FACETS_THEME.cityBorder.glowLighten)
      : lightenColor(coreColor, GLOW_LIGHTEN_FACTOR);
    const strips: BorderStripInstance[] = [];

    for (const hexId of cityBorderOverlay.territoryHexIds) {
      const tile = mapData[hexId];
      if (!tile) continue;

      for (const side of VISIBLE_HEX_SIDES) {
        const neighbor = resolveVisibleSideNeighbor(tile.coord, side);
        const neighborHexId = `${neighbor.q},${neighbor.r}`;
        if (territorySet.has(neighborHexId)) {
          continue;
        }

        const glowStrip = buildBorderStrip(
          `${hexId}:${side}:glow`,
          tile,
          side,
          DEFAULT_GLOW_INSET,
          glowDepth,
          glowColor,
          lowPolyBorder ? glowOpacity * 0.8 : glowOpacity,
          GLOW_RENDER_ORDER,
          GLOW_POLYGON_OFFSET_FACTOR,
          GLOW_POLYGON_OFFSET_UNITS,
          wrapBand,
          curvature,
        );
        if (glowStrip) {
          strips.push(glowStrip);
        }

        const coreStrip = buildBorderStrip(
          `${hexId}:${side}:core`,
          tile,
          side,
          DEFAULT_STROKE_INSET,
          strokeDepth,
          coreColor,
          CORE_OPACITY,
          CORE_RENDER_ORDER,
          CORE_POLYGON_OFFSET_FACTOR,
          CORE_POLYGON_OFFSET_UNITS,
          wrapBand,
          curvature,
        );
        if (coreStrip) {
          strips.push(coreStrip);
        }
      }
    }

    return strips;
  }, [cityBorderOverlay, curvature, mapData, renderProfile, wrapBand]);

  return (
    <group>
      {borderStrips.map((strip) => (
        <mesh
          key={strip.key}
          renderOrder={strip.renderOrder}
          geometry={strip.geometry}
        >
          <meshStandardMaterial
            color={strip.color}
            emissive={strip.emissive}
            emissiveIntensity={0.95}
            transparent
            opacity={strip.opacity}
            side={THREE.DoubleSide}
            polygonOffset
            polygonOffsetFactor={strip.polygonOffsetFactor}
            polygonOffsetUnits={strip.polygonOffsetUnits}
          />
        </mesh>
      ))}
    </group>
  );
}
