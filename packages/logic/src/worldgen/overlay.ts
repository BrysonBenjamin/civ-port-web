import type { HexId, Tile, WorldgenOverlayLayerId } from "@civ/types";
import type { WorldgenDebugTile } from "./types";

type RGBA = [number, number, number, number];

const OVERLAY_ALPHA = 0.74;

export function compareWorldgenTilesByAxialRowMajor<T extends Pick<Tile, "coord">>(
  a: T,
  b: T,
): number {
  return (a.coord.r - b.coord.r) || (a.coord.q - b.coord.q);
}

export function sortWorldgenTilesByAxialRowMajor<T extends Pick<Tile, "coord">>(
  tiles: readonly T[],
): T[] {
  return [...tiles].sort(compareWorldgenTilesByAxialRowMajor);
}

function getTileOverlayColor(
  tile: Tile,
  debug: WorldgenDebugTile,
  layer: WorldgenOverlayLayerId,
): RGBA {
  const isWater = tile.baseTerrain === "ocean" || tile.baseTerrain === "coast" || tile.baseTerrain === "lake";

  if (layer === "elevation") {
    if (debug.heightValue < 0.36) return [0.08, 0.15, 0.52, OVERLAY_ALPHA];
    if (debug.heightValue < 0.43) return [0.20, 0.50, 0.82, OVERLAY_ALPHA];
    if (debug.elevation < 0.30) return [0.35, 0.65, 0.32, OVERLAY_ALPHA];
    if (debug.elevation < 0.56) return [0.72, 0.72, 0.22, OVERLAY_ALPHA];
    if (debug.elevation < 0.75) return [0.82, 0.48, 0.12, OVERLAY_ALPHA];
    return [0.92, 0.92, 0.92, OVERLAY_ALPHA];
  }

  if (layer === "moisture") {
    if (isWater) return [0.20, 0.45, 0.78, 0.45];
    if (debug.moisture < 0.24) return [0.82, 0.35, 0.10, OVERLAY_ALPHA];
    if (debug.moisture < 0.44) return [0.82, 0.72, 0.18, OVERLAY_ALPHA];
    if (debug.moisture < 0.64) return [0.42, 0.72, 0.28, OVERLAY_ALPHA];
    if (debug.moisture < 0.82) return [0.18, 0.55, 0.20, OVERLAY_ALPHA];
    return [0.08, 0.38, 0.12, OVERLAY_ALPHA];
  }

  if (layer === "temperature") {
    if (isWater) return [0.15, 0.38, 0.72, 0.45];
    if (debug.temperature < 0.20) return [0.88, 0.93, 0.98, OVERLAY_ALPHA];
    if (debug.temperature < 0.38) return [0.45, 0.68, 0.88, OVERLAY_ALPHA];
    if (debug.temperature < 0.56) return [0.28, 0.65, 0.28, OVERLAY_ALPHA];
    if (debug.temperature < 0.74) return [0.82, 0.75, 0.18, OVERLAY_ALPHA];
    return [0.85, 0.18, 0.10, OVERLAY_ALPHA];
  }

  if (layer === "tectonic") {
    if (isWater) return [0.12, 0.22, 0.55, 0.45];
    if (debug.tectonicPressure < 0.18) return [0.10, 0.20, 0.55, OVERLAY_ALPHA];
    if (debug.tectonicPressure < 0.34) return [0.12, 0.50, 0.62, OVERLAY_ALPHA];
    if (debug.tectonicPressure < 0.52) return [0.28, 0.62, 0.28, OVERLAY_ALPHA];
    if (debug.tectonicPressure < 0.70) return [0.82, 0.52, 0.10, OVERLAY_ALPHA];
    return [0.82, 0.12, 0.08, OVERLAY_ALPHA];
  }

  if (layer === "hydrology") {
    if (tile.baseTerrain === "ocean" || tile.baseTerrain === "coast") return [0.18, 0.42, 0.75, 0.45];
    if (tile.baseTerrain === "lake") return [0.10, 0.68, 0.82, OVERLAY_ALPHA];
    if (debug.riverSourceScore !== null) return [0.00, 0.88, 0.88, 0.90];
    if (debug.riverFlowProgress !== null) {
      if (debug.riverTermination === "confluence") return [0.18, 0.82, 0.35, OVERLAY_ALPHA];
      if (debug.riverTermination === "outlet") return [0.62, 0.22, 0.82, OVERLAY_ALPHA];
      if (debug.riverTermination === "water" || debug.riverTermination === "lake") return [0.12, 0.72, 0.82, OVERLAY_ALPHA];
      if (debug.riverFlowProgress < 0.25) return [0.12, 0.72, 0.95, OVERLAY_ALPHA];
      if (debug.riverFlowProgress < 0.55) return [0.14, 0.58, 0.92, OVERLAY_ALPHA];
      if (debug.riverFlowProgress < 0.85) return [0.16, 0.76, 0.58, OVERLAY_ALPHA];
      return [0.18, 0.86, 0.42, OVERLAY_ALPHA];
    }
    if (debug.hasRiver) return [0.18, 0.48, 0.88, OVERLAY_ALPHA];
    if (debug.riverDistanceToWater <= 2) return [0.35, 0.62, 0.42, 0.50];
    return [0.42, 0.38, 0.32, 0.30];
  }

  if (layer === "ownership") {
    if (isWater) return [0.22, 0.45, 0.75, 0.42];
    if (tile.feature === "mountains" || tile.feature === "volcano") return [0.62, 0.62, 0.62, 0.52];
    return [0.78, 0.72, 0.55, 0.42];
  }

  if (debug.heightValue < 0.36) return [0.08, 0.15, 0.52, OVERLAY_ALPHA];
  if (debug.heightValue < 0.43) return [0.20, 0.50, 0.82, OVERLAY_ALPHA];
  if (debug.elevation < 0.30) return [0.35, 0.65, 0.32, OVERLAY_ALPHA];
  if (debug.elevation < 0.56) return [0.72, 0.72, 0.22, OVERLAY_ALPHA];
  if (debug.elevation < 0.75) return [0.82, 0.48, 0.12, OVERLAY_ALPHA];
  return [0.92, 0.92, 0.92, OVERLAY_ALPHA];
}

export function buildWorldgenOverlayColorsFromTiles(
  tiles: readonly Tile[],
  debugByHex: Record<HexId, WorldgenDebugTile>,
  layer: WorldgenOverlayLayerId,
): Float32Array | null {
  if (layer === "terrain") {
    return null;
  }

  const buf = new Float32Array(tiles.length * 4);
  for (let i = 0; i < tiles.length; i += 1) {
    const tile = tiles[i]!;
    const debug = debugByHex[tile.hex_id];
    if (!debug) {
      continue;
    }

    const [r, g, b, a] = getTileOverlayColor(tile, debug, layer);
    buf[i * 4 + 0] = r;
    buf[i * 4 + 1] = g;
    buf[i * 4 + 2] = b;
    buf[i * 4 + 3] = a;
  }

  return buf;
}
