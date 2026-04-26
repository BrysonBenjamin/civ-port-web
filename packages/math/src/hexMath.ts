import type { HexCoordinate, HexId } from "@civ/types";

const SQRT3 = Math.sqrt(3);
export const HEX_LAYOUT = "flat-top" as const;
export const HEX_GEOMETRY_THETA_START = Math.PI / 6;

export function hexKey(coord: HexCoordinate): HexId {
  return `${coord.q},${coord.r}`;
}

export function parseHexKey(key: HexId): HexCoordinate {
  const [q, r] = key.split(",").map(Number);
  return { q, r };
}

export function axialRound(q: number, r: number): HexCoordinate {
  const s = -q - r;
  let rq = Math.round(q);
  let rr = Math.round(r);
  let rs = Math.round(s);

  const qDiff = Math.abs(rq - q);
  const rDiff = Math.abs(rr - r);
  const sDiff = Math.abs(rs - s);

  if (qDiff > rDiff && qDiff > sDiff) {
    rq = -rr - rs;
  } else if (rDiff > sDiff) {
    rr = -rq - rs;
  } else {
    rs = -rq - rr;
  }

  return { q: rq, r: rr };
}

// Flat-top axial projection used by the engine terrain, picking, and bounds math.
export function axialToWorld(q: number, r: number, size: number): [number, number] {
  return [
    size * 1.5 * q,
    size * SQRT3 * (r + q * 0.5),
  ];
}

// Inverse of the shared flat-top axial projection above.
export function worldToAxial(worldX: number, worldZ: number, size: number): [number, number] {
  const q = ((2 / 3) * worldX) / size;
  const r = (((SQRT3 / 3) * worldZ) - (worldX / 3)) / size;
  const rounded = axialRound(q, r);
  return [rounded.q, rounded.r];
}
