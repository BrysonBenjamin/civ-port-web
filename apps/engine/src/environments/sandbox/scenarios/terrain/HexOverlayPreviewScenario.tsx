import { useMemo } from 'react';
import {
  hexKey,
  resolveVisibleHexBorderOwner,
  TILE_VISIBILITY_FOG_OF_WAR,
  TILE_VISIBILITY_VISIBLE,
  type VisibleHexSide,
} from '@civ/math';
import { type OwnedHexEdge } from '@civ/types';
import { useLoadSandboxScene, useSandboxViewportPreset } from '../context';
import { createTileSnapshot } from '../helpers';

const CENTER_HEX_COORD = { q: 1, r: 1 } as const;
const CAMERA_PRESET = {
  cameraPosition: [1.5, 8.5, 2.599] as [number, number, number],
  cameraTarget: [1.5, 0.15, 2.598] as [number, number, number],
};

const infoCardStyle = {
  position: 'absolute',
  left: 16,
  bottom: 16,
  zIndex: 15,
  width: 340,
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

const INSPECTOR_HEX_COORDS = [
  CENTER_HEX_COORD,
  { q: 1, r: 0 },
  { q: 2, r: 0 },
  { q: 2, r: 1 },
  { q: 1, r: 2 },
  { q: 0, r: 2 },
  { q: 0, r: 1 },
] as const;

const VISIBLE_SIDE_STYLES: Record<VisibleHexSide, 'river' | 'cliff'> = {
  N: 'river',
  NE: 'cliff',
  SE: 'river',
  S: 'cliff',
  SW: 'river',
  NW: 'cliff',
};

export function HexOverlayPreviewScenario() {
  const sceneData = useMemo(() => {
    const edgeAssignmentsByHex = new Map<string, Partial<Record<OwnedHexEdge, 'river' | 'cliff'>>>();

    (Object.entries(VISIBLE_SIDE_STYLES) as Array<[VisibleHexSide, 'river' | 'cliff']>).forEach(([side, edgeType]) => {
      const resolution = resolveVisibleHexBorderOwner(CENTER_HEX_COORD, side);
      const key = hexKey(resolution.owner);
      const existing = edgeAssignmentsByHex.get(key) ?? {};
      existing[resolution.edge] = edgeType;
      edgeAssignmentsByHex.set(key, existing);
    });

    const mapData = Object.fromEntries(
      INSPECTOR_HEX_COORDS.map((coord) => {
        const isCenter = coord.q === CENTER_HEX_COORD.q && coord.r === CENTER_HEX_COORD.r;

        return [
          hexKey(coord),
          createTileSnapshot(coord.q, coord.r, {
            baseTerrain: isCenter ? 'grassland' : 'ocean',
            feature: 'none',
            visibility: isCenter ? TILE_VISIBILITY_VISIBLE : TILE_VISIBILITY_FOG_OF_WAR,
            elevation: isCenter ? 0.32 : 0.02,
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
  }, []);

  useLoadSandboxScene(sceneData, { log: false });
  useSandboxViewportPreset(CAMERA_PRESET);

  return (
    <div style={infoCardStyle}>
      <div style={{ marginBottom: 6, fontWeight: 700 }}>Hex Overlay Preview</div>
      <div>Center hex only, with all six visible border segments pre-populated.</div>
      <div>Rivers: N, SE, SW</div>
      <div>Cliffs: NE, S, NW</div>
      <div>Neighbors stay fogged and low so the center silhouette reads cleanly.</div>
      <div style={{ marginTop: 6, color: 'rgba(242, 239, 227, 0.72)' }}>
        This scene renders the canonical top-face strip overlay on the center hex only. The red dots are corner markers for the underlying flat-top ring.
      </div>
    </div>
  );
}
