import { useMemo } from 'react';
import * as THREE from 'three';
import {
  axialToWorld,
  buildHexTopFaceVertexRing,
  getVisibleHexSideForOwnedEdge,
  getVisibleHexBorderStripWorldPoints,
  resolveVisibleHexBorderOwner,
  VISIBLE_HEX_SIDES,
  type VisibleHexSide,
} from '@civ/math';
import type { EngineTileSnapshot } from '@civ/protocol';
import { createHexEdges, resolveTileRelief, type OwnedHexEdge } from '@civ/types';
import type { EngineEdgeOverlayConfig, EngineRenderProfile } from './environments/shared/types';
import {
  isLowPolyFacetsProfile,
  resolveLowPolyEdgeColor,
} from './environments/shared/lowPolyTheme';
import { HexConstants } from './constants';
import {
  applyWrappedWorldOffset,
  type WorldCurvatureSettings,
  type WrappedWorldBand,
} from './terrain/wrappedWorld';

interface HexEdgeOverlayProps {
  mapData: Record<string, EngineTileSnapshot>;
  edgeOverlay?: EngineEdgeOverlayConfig;
  renderProfile?: EngineRenderProfile;
  wrapBand?: WrappedWorldBand;
  curvature?: WorldCurvatureSettings | null;
}

interface EdgeStripInstance {
  key: string;
  geometry: THREE.BufferGeometry;
  outerStart: readonly [number, number];
  outerEnd: readonly [number, number];
  color: string;
  emissive: string;
  emissiveIntensity: number;
  opacity: number;
}

const HEX_TOP_SURFACE_Y = 0.25;
const EDGE_SURFACE_EPSILON = 0.002;
const EDGE_VERTEX_MARKER_RADIUS = 0.13;
const CORNER_MARKER_RADIUS = 0.16;
const DEBUG_MARKER_COLOR = '#ff2f2f';
const DEBUG_MARKER_EMISSIVE = '#7f1010';
const HEX_CORNER_RING = buildHexTopFaceVertexRing(HexConstants.SIZE);

interface DebugMarkerInstance {
  key: string;
  position: [number, number, number];
  radius: number;
}
const STRIP_POLYGON_OFFSET_FACTOR = -1;
const STRIP_POLYGON_OFFSET_UNITS = -1;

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

function resolveEdgeStyle(
  edgeType: 'river' | 'cliff',
  visibility: number | undefined,
  renderProfile: EngineRenderProfile,
): Pick<EdgeStripInstance, 'color' | 'emissive' | 'emissiveIntensity' | 'opacity'> & { depth: number } | null {
  if (isLowPolyFacetsProfile(renderProfile)) {
    const lowPolyStyle = resolveLowPolyEdgeColor(edgeType, visibility);
    if (!lowPolyStyle) {
      return null;
    }

    return {
      color: lowPolyStyle.color,
      emissive: lowPolyStyle.emissive,
      emissiveIntensity: edgeType === 'river' ? 0.42 : 0.2,
      opacity: lowPolyStyle.opacity,
      depth: lowPolyStyle.depth,
    };
  }

  if (visibility === 0) {
    return null;
  }

  const isFogged = visibility === 1;

  if (edgeType === 'river') {
    return {
      color: isFogged ? '#70818d' : '#4ea4eb',
      emissive: isFogged ? '#1f2b33' : '#10304f',
      emissiveIntensity: 0.8,
      opacity: isFogged ? 0.7 : 0.96,
      depth: 0.12,
    };
  }

  return {
    color: isFogged ? '#8a786a' : '#b89679',
    emissive: isFogged ? '#16110d' : '#241a14',
    emissiveIntensity: 0.28,
    opacity: isFogged ? 0.72 : 0.88,
    depth: 0.17,
  };
}

function buildEdgeStrip(
  key: string,
  tile: EngineTileSnapshot,
  edgeType: 'river' | 'cliff',
  stripPoints: readonly [
    readonly [number, number],
    readonly [number, number],
    readonly [number, number],
    readonly [number, number],
  ],
  renderProfile: EngineRenderProfile,
  wrapBand: WrappedWorldBand,
  curvature?: WorldCurvatureSettings | null,
): EdgeStripInstance | null {
  const style = resolveEdgeStyle(edgeType, tile.visibility, renderProfile);
  if (!style) return null;

  const stripY =
    HEX_TOP_SURFACE_Y +
    resolveEdgeSurfaceLift(tile) +
    EDGE_SURFACE_EPSILON;
  const [outerStart, outerEnd, innerEnd, innerStart] = stripPoints;

  return {
    key,
    geometry: buildStripGeometry([
      applyWrappedWorldOffset(new THREE.Vector3(outerStart[0], stripY, outerStart[1]), wrapBand, curvature).toArray() as [number, number, number],
      applyWrappedWorldOffset(new THREE.Vector3(outerEnd[0], stripY, outerEnd[1]), wrapBand, curvature).toArray() as [number, number, number],
      applyWrappedWorldOffset(new THREE.Vector3(innerEnd[0], stripY, innerEnd[1]), wrapBand, curvature).toArray() as [number, number, number],
      applyWrappedWorldOffset(new THREE.Vector3(innerStart[0], stripY, innerStart[1]), wrapBand, curvature).toArray() as [number, number, number],
    ]),
    outerStart,
    outerEnd,
    color: style.color,
    emissive: style.emissive,
    emissiveIntensity: style.emissiveIntensity,
    opacity: style.opacity,
  };
}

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

function buildOwnedEdgeStrip(
  hexId: string,
  tile: EngineTileSnapshot,
  edge: OwnedHexEdge,
  renderProfile: EngineRenderProfile,
  wrapBand: WrappedWorldBand,
  curvature?: WorldCurvatureSettings | null,
): EdgeStripInstance | null {
  const edgeType = createHexEdges(tile.edges)[edge];
  if (edgeType === 'flat') return null;

  const stripPoints = getVisibleHexBorderStripWorldPoints(
    tile.coord,
    getVisibleHexSideForOwnedEdge(edge),
    HexConstants.SIZE,
    resolveEdgeStyle(edgeType, tile.visibility, renderProfile)?.depth ?? 0,
  );
  return buildEdgeStrip(`${hexId}:${edge}:${edgeType}`, tile, edgeType, stripPoints, renderProfile, wrapBand, curvature);
}

function buildVisibleSideStrip(
  centerTile: EngineTileSnapshot,
  mapData: Record<string, EngineTileSnapshot>,
  side: VisibleHexSide,
  renderProfile: EngineRenderProfile,
  wrapBand: WrappedWorldBand,
  curvature?: WorldCurvatureSettings | null,
): EdgeStripInstance | null {
  const resolution = resolveVisibleHexBorderOwner(centerTile.coord, side);
  const ownerTile = mapData[`${resolution.owner.q},${resolution.owner.r}`];
  if (!ownerTile) return null;

  const edgeType = createHexEdges(ownerTile.edges)[resolution.edge];
  if (edgeType === 'flat') return null;

  const stripPoints = getVisibleHexBorderStripWorldPoints(
    centerTile.coord,
    side,
    HexConstants.SIZE,
    resolveEdgeStyle(edgeType, centerTile.visibility, renderProfile)?.depth ?? 0,
  );
  return buildEdgeStrip(
    `${centerTile.hex_id}:${side}:${edgeType}`,
    centerTile,
    edgeType,
    stripPoints,
    renderProfile,
    wrapBand,
    curvature,
  );
}

export default function HexEdgeOverlay({
  mapData,
  edgeOverlay,
  renderProfile = 'default',
  wrapBand = { key: 'center', x: 0, z: 0 },
  curvature,
}: HexEdgeOverlayProps) {
  const { edgeStrips, cornerMarkers } = useMemo(() => {
    const strips: EdgeStripInstance[] = edgeOverlay?.showAllEdges
      ? (() => {
        const nextStrips: EdgeStripInstance[] = [];

        Object.entries(mapData).forEach(([hexId, tile]) => {
          (['NE', 'E', 'SE'] as const).forEach((edge) => {
            const strip = buildOwnedEdgeStrip(hexId, tile, edge, renderProfile, wrapBand, curvature);
            if (strip) {
              nextStrips.push(strip);
            }
          });
        });

        return nextStrips;
      })()
      : edgeOverlay?.focusHexId
        ? (() => {
          const centerTile = mapData[edgeOverlay.focusHexId];
          if (!centerTile) return [];

          return VISIBLE_HEX_SIDES
            .map((side) => buildVisibleSideStrip(centerTile, mapData, side, renderProfile, wrapBand, curvature))
            .filter((strip): strip is EdgeStripInstance => strip !== null);
        })()
        : (() => {
          const nextStrips: EdgeStripInstance[] = [];

          Object.entries(mapData).forEach(([hexId, tile]) => {
            (['NE', 'E', 'SE'] as const).forEach((edge) => {
              const strip = buildOwnedEdgeStrip(hexId, tile, edge, renderProfile, wrapBand, curvature);
              if (strip) {
                nextStrips.push(strip);
              }
            });
          });

          return nextStrips;
      })();

    const primaryTile = edgeOverlay?.focusHexId
      ? mapData[edgeOverlay.focusHexId] ?? null
      : Object.values(mapData)
        .filter((tile) => (tile.visibility ?? 0) > 0)
        .sort((a, b) => {
          const visibilityDelta = (b.visibility ?? 0) - (a.visibility ?? 0);
          if (visibilityDelta !== 0) return visibilityDelta;

          const activeEdgesA = Object.values(createHexEdges(a.edges)).filter((edge) => edge !== 'flat').length;
          const activeEdgesB = Object.values(createHexEdges(b.edges)).filter((edge) => edge !== 'flat').length;
          return activeEdgesB - activeEdgesA;
        })[0] ?? null;

    const primaryMarkerY = primaryTile
      ? HEX_TOP_SURFACE_Y +
        resolveEdgeSurfaceLift(primaryTile) +
        EDGE_VERTEX_MARKER_RADIUS +
        EDGE_SURFACE_EPSILON
      : EDGE_VERTEX_MARKER_RADIUS + EDGE_SURFACE_EPSILON;

    const nextCornerMarkers: DebugMarkerInstance[] =
      edgeOverlay?.showCornerMarkers && primaryTile
      ? (() => {
        const [centerX, centerZ] = axialToWorld(primaryTile.coord.q, primaryTile.coord.r, HexConstants.SIZE);
        const markerY = primaryMarkerY;

        return HEX_CORNER_RING.map(([localX, localZ], index) => ({
          key: `primary-corner:${primaryTile.hex_id}:${index}`,
          position: applyWrappedWorldOffset(
            new THREE.Vector3(centerX + localX, markerY, centerZ + localZ),
            wrapBand,
            curvature,
          ).toArray() as [number, number, number],
          radius: CORNER_MARKER_RADIUS,
        }));
      })()
      : [];

    return {
      edgeStrips: strips,
      cornerMarkers: nextCornerMarkers,
    };
  }, [curvature, edgeOverlay, mapData, renderProfile, wrapBand]);

  return (
    <group>
      {edgeStrips.map((strip) => (
        <mesh
          key={strip.key}
          renderOrder={4}
          geometry={strip.geometry}
        >
          <meshStandardMaterial
            color={strip.color}
            emissive={strip.emissive}
            emissiveIntensity={strip.emissiveIntensity}
            transparent
            opacity={strip.opacity}
            side={THREE.DoubleSide}
            polygonOffset
            polygonOffsetFactor={STRIP_POLYGON_OFFSET_FACTOR}
            polygonOffsetUnits={STRIP_POLYGON_OFFSET_UNITS}
          />
        </mesh>
      ))}
      {cornerMarkers.map((marker) => (
        <mesh
          key={marker.key}
          position={marker.position}
          renderOrder={5}
        >
          <sphereGeometry args={[marker.radius, 18, 18]} />
          <meshStandardMaterial
            color={DEBUG_MARKER_COLOR}
            emissive={DEBUG_MARKER_EMISSIVE}
            emissiveIntensity={1.2}
          />
        </mesh>
      ))}
    </group>
  );
}
