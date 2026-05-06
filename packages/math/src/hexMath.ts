import {
  createHexEdges,
  type HexCoordinate,
  type HexEdgeType,
  type HexId,
  type OwnedHexEdge,
  type Tile,
} from "@civ/types";

const SQRT3 = Math.sqrt(3);
export const HEX_LAYOUT = "flat-top" as const;
export const HEX_GEOMETRY_THETA_START = Math.PI / 6;
export const HEX_DIRECTIONS = {
  E: { q: +1, r: 0 },
  W: { q: -1, r: 0 },
  SE: { q: 0, r: +1 },
  NW: { q: 0, r: -1 },
  NE: { q: +1, r: -1 },
  SW: { q: -1, r: +1 },
} as const;

export type HexDirection = keyof typeof HEX_DIRECTIONS;

interface SharedEdgeResolution {
  readonly edge: OwnedHexEdge;
  readonly owner: HexCoordinate;
}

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

function resolveHexDirection(from: HexCoordinate, to: HexCoordinate): HexDirection | null {
  const dq = to.q - from.q;
  const dr = to.r - from.r;

  for (const [direction, delta] of Object.entries(HEX_DIRECTIONS) as Array<[HexDirection, HexCoordinate]>) {
    if (delta.q === dq && delta.r === dr) {
      return direction;
    }
  }

  return null;
}

export function resolveSharedEdge(a: HexCoordinate, b: HexCoordinate): SharedEdgeResolution | null {
  const direction = resolveHexDirection(a, b);
  if (!direction) return null;

  switch (direction) {
    case "NE":
      return { owner: a, edge: "NE" };
    case "E":
      return { owner: a, edge: "E" };
    case "SE":
      return { owner: a, edge: "SE" };
    case "SW":
      return { owner: b, edge: "NE" };
    case "W":
      return { owner: b, edge: "E" };
    case "NW":
      return { owner: b, edge: "SE" };
  }
}

export function getSharedEdgeType(
  hexA: Pick<Tile, "coord" | "edges">,
  hexB: Pick<Tile, "coord" | "edges">,
): HexEdgeType | null {
  const sharedEdge = resolveSharedEdge(hexA.coord, hexB.coord);
  if (!sharedEdge) return null;

  const ownerEdges = (
    sharedEdge.owner.q === hexA.coord.q &&
    sharedEdge.owner.r === hexA.coord.r
  )
    ? createHexEdges(hexA.edges)
    : createHexEdges(hexB.edges);

  return ownerEdges[sharedEdge.edge];
}

export function areHexesSeparatedByRiver(
  hexA: Pick<Tile, "coord" | "edges">,
  hexB: Pick<Tile, "coord" | "edges">,
): boolean {
  return getSharedEdgeType(hexA, hexB) === "river";
}

export function areHexesSeparatedByCliff(
  hexA: Pick<Tile, "coord" | "edges">,
  hexB: Pick<Tile, "coord" | "edges">,
): boolean {
  return getSharedEdgeType(hexA, hexB) === "cliff";
}
