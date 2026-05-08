import {
  createHexEdges,
  isWaterTerrain,
  type BaseTerrainType,
  type OwnedHexEdge,
  type HexCoordinate,
  type HexEdgeType,
  type HexId,
  type Tile,
} from "@civ/types";

const SQRT3 = Math.sqrt(3);
export const HEX_LAYOUT = "flat-top" as const;
export const HEX_GEOMETRY_THETA_START = Math.PI / 6;
export const HEX_GEOMETRY_RADIAL_SEGMENTS = 6 as const;
export const HEX_DIRECTIONS = {
  E: { q: +1, r: 0 },
  W: { q: -1, r: 0 },
  SE: { q: 0, r: +1 },
  NW: { q: 0, r: -1 },
  NE: { q: +1, r: -1 },
  SW: { q: -1, r: +1 },
} as const;
export const VISIBLE_HEX_SIDES = ["N", "NE", "SE", "S", "SW", "NW"] as const;

export type HexDirection = keyof typeof HEX_DIRECTIONS;
export type VisibleHexSide = typeof VISIBLE_HEX_SIDES[number];
export type HexTopFacePoint = readonly [number, number];
export type HexEdgeSegment = readonly [HexTopFacePoint, HexTopFacePoint];
export type HexVertexName = keyof HexTopFaceVertexPoints;
export type HexBorderStripPoints = readonly [
  outerStart: HexTopFacePoint,
  outerEnd: HexTopFacePoint,
  innerEnd: HexTopFacePoint,
  innerStart: HexTopFacePoint,
];

export interface HexTopFaceVertexPoints {
  readonly topLeft: HexTopFacePoint;
  readonly topRight: HexTopFacePoint;
  readonly right: HexTopFacePoint;
  readonly bottomRight: HexTopFacePoint;
  readonly bottomLeft: HexTopFacePoint;
  readonly left: HexTopFacePoint;
}

export interface HexVertex {
  readonly id: string;
  readonly x: number;
  readonly z: number;
}

export interface HexVertexPoints {
  readonly topLeft: HexVertex;
  readonly topRight: HexVertex;
  readonly right: HexVertex;
  readonly bottomRight: HexVertex;
  readonly bottomLeft: HexVertex;
  readonly left: HexVertex;
}

export interface SharedEdgeResolution {
  readonly edge: OwnedHexEdge;
  readonly owner: HexCoordinate;
}

interface VisibleHexBorderResolution extends SharedEdgeResolution {
  readonly side: VisibleHexSide;
}

export interface VertexEdgeReference extends SharedEdgeResolution {
  readonly ownerHexId: HexId;
  readonly adjacentHexIds: readonly [HexId, HexId];
  readonly vertices: readonly [HexVertex, HexVertex];
}

export type NearestCoastDistanceField = Record<HexId, number>;

const OWNED_EDGE_TO_VISIBLE_SIDE: Record<OwnedHexEdge, VisibleHexSide> = {
  NE: "SE",
  E: "NE",
  SE: "N",
};

const VISIBLE_SIDE_TO_OWNER_OFFSET: Record<
  VisibleHexSide,
  {
    readonly ownerOffset: HexCoordinate;
    readonly edge: OwnedHexEdge;
  }
> = {
  N: {
    ownerOffset: { q: 0, r: 0 },
    edge: "SE",
  },
  NE: {
    ownerOffset: { q: 0, r: 0 },
    edge: "E",
  },
  SE: {
    ownerOffset: { q: 0, r: 0 },
    edge: "NE",
  },
  S: {
    ownerOffset: { q: 0, r: -1 },
    edge: "SE",
  },
  SW: {
    ownerOffset: { q: -1, r: 0 },
    edge: "E",
  },
  NW: {
    ownerOffset: { q: -1, r: +1 },
    edge: "NE",
  },
};

const HEX_VERTEX_OFFSETS: Record<HexVertexName, readonly [number, number]> = {
  topRight: [1, 1],
  right: [2, 0],
  bottomRight: [1, -1],
  bottomLeft: [-1, -1],
  left: [-2, 0],
  topLeft: [-1, 1],
};

const VERTEX_EDGE_ENDPOINTS: Record<OwnedHexEdge, readonly [HexVertexName, HexVertexName]> = {
  NE: ["right", "bottomRight"],
  E: ["topRight", "right"],
  SE: ["topLeft", "topRight"],
};

const VERTEX_LABELS: readonly HexVertexName[] = [
  "topLeft",
  "topRight",
  "right",
  "bottomRight",
  "bottomLeft",
  "left",
];

export function hexKey(coord: HexCoordinate): HexId {
  return `${coord.q},${coord.r}`;
}

export function parseHexKey(key: HexId): HexCoordinate {
  const [q, r] = key.split(",").map(Number);
  return { q, r };
}

export interface HexWrapOptions {
  readonly wrap?: boolean;
  readonly mapWidth?: number;
}

function isWrapEnabled(options?: HexWrapOptions): options is Required<HexWrapOptions> {
  return options?.wrap === true && typeof options.mapWidth === "number" && options.mapWidth > 0;
}

function getRowQOffset(row: number): number {
  return Math.floor(row / 2);
}

function toColumnIndex(coord: HexCoordinate): number {
  return coord.q + getRowQOffset(coord.r);
}

export function wrapAxialQ(q: number, mapWidth: number): number {
  const wrapped = q % mapWidth;
  return wrapped < 0 ? wrapped + mapWidth : wrapped;
}

export function wrapHexCoordinate(coord: HexCoordinate, mapWidth: number): HexCoordinate {
  const wrappedColumn = wrapAxialQ(toColumnIndex(coord), mapWidth);
  return {
    q: wrappedColumn - getRowQOffset(coord.r),
    r: coord.r,
  };
}

function cubeDistance(a: HexCoordinate, b: HexCoordinate): number {
  return (
    (Math.abs(a.q - b.q) +
      Math.abs(a.q + a.r - b.q - b.r) +
      Math.abs(a.r - b.r)) /
    2
  );
}

export function hexDistance(
  a: HexCoordinate,
  b: HexCoordinate,
  options?: HexWrapOptions,
): number {
  if (!isWrapEnabled(options)) {
    return cubeDistance(a, b);
  }

  const directDistance = cubeDistance(a, b);
  const leftWrappedDistance = cubeDistance(a, { q: b.q - options.mapWidth, r: b.r });
  const rightWrappedDistance = cubeDistance(a, { q: b.q + options.mapWidth, r: b.r });
  return Math.min(directDistance, leftWrappedDistance, rightWrappedDistance);
}

export function hexNeighbours(coord: HexCoordinate, options?: HexWrapOptions): HexId[] {
  return Object.values(HEX_DIRECTIONS).map((direction) => {
    const neighbor = {
      q: coord.q + direction.q,
      r: coord.r + direction.r,
    };
    const resolvedNeighbor = isWrapEnabled(options)
      ? wrapHexCoordinate(neighbor, options.mapWidth)
      : neighbor;
    return hexKey(resolvedNeighbor);
  });
}

export function isAdjacent(
  a: HexCoordinate,
  b: HexCoordinate,
  options?: HexWrapOptions,
): boolean {
  return hexDistance(a, b, options) === 1;
}

export function hexRing(
  center: HexCoordinate,
  radius: number,
  options?: HexWrapOptions,
): HexId[] {
  if (radius === 0) return [hexKey(isWrapEnabled(options) ? wrapHexCoordinate(center, options.mapWidth) : center)];

  const results: HexId[] = [];
  let current: HexCoordinate = {
    q: center.q + HEX_DIRECTIONS.NE.q * radius,
    r: center.r + HEX_DIRECTIONS.NE.r * radius,
  };

  for (const direction of Object.values(HEX_DIRECTIONS)) {
    for (let step = 0; step < radius; step++) {
      const resolvedCurrent = isWrapEnabled(options)
        ? wrapHexCoordinate(current, options.mapWidth)
        : current;
      results.push(hexKey(resolvedCurrent));
      current = {
        q: current.q + direction.q,
        r: current.r + direction.r,
      };
    }
  }

  return Array.from(new Set(results));
}

export function hexArea(
  center: HexCoordinate,
  radius: number,
  options?: HexWrapOptions,
): HexId[] {
  const results = new Set<HexId>();

  for (let q = -radius; q <= radius; q++) {
    for (
      let r = Math.max(-radius, -q - radius);
      r <= Math.min(radius, -q + radius);
      r++
    ) {
      const coord = { q: center.q + q, r: center.r + r };
      const resolvedCoord = isWrapEnabled(options)
        ? wrapHexCoordinate(coord, options.mapWidth)
        : coord;
      results.add(hexKey(resolvedCoord));
    }
  }

  return Array.from(results);
}

export function hexPath(
  start: HexId,
  end: HexId,
  costFn: (hexId: HexId) => number,
  options?: HexWrapOptions,
): HexId[] {
  if (start === end) return [start];

  const frontier: Array<{ readonly hexId: HexId; readonly cost: number }> = [
    { hexId: start, cost: 0 },
  ];
  const cameFrom: Record<HexId, HexId | null> = { [start]: null };
  const bestCost: Record<HexId, number> = { [start]: 0 };

  while (frontier.length > 0) {
    frontier.sort((a, b) => (
      a.cost === b.cost
        ? a.hexId.localeCompare(b.hexId)
        : a.cost - b.cost
    ));

    const current = frontier.shift()!;
    if (current.hexId === end) break;

    const neighbours = hexNeighbours(parseHexKey(current.hexId), options);
    for (const neighbour of neighbours) {
      const stepCost = costFn(neighbour);
      if (!Number.isFinite(stepCost) || stepCost <= 0) continue;

      const nextCost = current.cost + stepCost;
      const knownCost = bestCost[neighbour];
      if (knownCost !== undefined && knownCost <= nextCost) continue;

      bestCost[neighbour] = nextCost;
      cameFrom[neighbour] = current.hexId;
      frontier.push({ hexId: neighbour, cost: nextCost });
    }
  }

  if (!(end in cameFrom)) return [];

  const reversedPath: HexId[] = [];
  let cursor: HexId | null = end;

  while (cursor !== null) {
    reversedPath.push(cursor);
    cursor = cameFrom[cursor] ?? null;
  }

  return reversedPath.reverse();
}

export function getWrappedWorldBandOffset(
  mapWidth: number,
  size: number,
): [number, number] {
  return axialToWorld(mapWidth, 0, size);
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

/**
 * Mirrors the top-face vertex generation used by Three's CylinderGeometry for
 * the flat-top hex meshes in the engine: x = sin(theta), z = cos(theta).
 */
export function buildHexTopFaceVertexRing(size: number): readonly HexTopFacePoint[] {
  return Array.from({ length: HEX_GEOMETRY_RADIAL_SEGMENTS }, (_, index) => {
    const theta = (index / HEX_GEOMETRY_RADIAL_SEGMENTS) * (Math.PI * 2) + HEX_GEOMETRY_THETA_START;
    return [
      Math.sin(theta) * size,
      Math.cos(theta) * size,
    ] as HexTopFacePoint;
  });
}

export function getHexTopFaceVertexPoints(size: number): HexTopFaceVertexPoints {
  const ring = buildHexTopFaceVertexRing(size);

  return {
    topRight: ring[0],
    right: ring[1],
    bottomRight: ring[2],
    bottomLeft: ring[3],
    left: ring[4],
    topLeft: ring[5],
  };
}

function createHexVertex(x: number, z: number): HexVertex {
  return {
    id: `${x},${z}`,
    x,
    z,
  };
}

function tryResolveVertexHex(
  x: number,
  z: number,
  label: HexVertexName,
): { coord: HexCoordinate; label: HexVertexName } | null {
  const [offsetX, offsetZ] = HEX_VERTEX_OFFSETS[label];
  const qNumerator = x - offsetX;
  if (qNumerator % 3 !== 0) return null;

  const q = qNumerator / 3;
  const rNumerator = z - q - offsetZ;
  if (rNumerator % 2 !== 0) return null;

  return {
    coord: { q, r: rNumerator / 2 },
    label,
  };
}

function getIncidentOwnedEdges(label: HexVertexName): readonly OwnedHexEdge[] {
  switch (label) {
    case "topLeft":
      return ["SE"];
    case "topRight":
      return ["SE", "E"];
    case "right":
      return ["E", "NE"];
    case "bottomRight":
      return ["NE"];
    case "bottomLeft":
    case "left":
      return [];
  }
}

function getAdjacentHexForOwnedEdge(
  owner: HexCoordinate,
  edge: OwnedHexEdge,
): HexCoordinate {
  switch (edge) {
    case "NE":
      return { q: owner.q + 1, r: owner.r - 1 };
    case "E":
      return { q: owner.q + 1, r: owner.r };
    case "SE":
      return { q: owner.q, r: owner.r + 1 };
  }
}

export function getHexVertices(coord: HexCoordinate): HexVertexPoints {
  const baseX = coord.q * 3;
  const baseZ = (coord.r * 2) + coord.q;

  return {
    topRight: createHexVertex(baseX + 1, baseZ + 1),
    right: createHexVertex(baseX + 2, baseZ),
    bottomRight: createHexVertex(baseX + 1, baseZ - 1),
    bottomLeft: createHexVertex(baseX - 1, baseZ - 1),
    left: createHexVertex(baseX - 2, baseZ),
    topLeft: createHexVertex(baseX - 1, baseZ + 1),
  };
}

export function getOwnedEdgeVertices(
  origin: HexCoordinate,
  edge: OwnedHexEdge,
): readonly [HexVertex, HexVertex] {
  const vertices = getHexVertices(origin);
  const [startLabel, endLabel] = VERTEX_EDGE_ENDPOINTS[edge];
  return [vertices[startLabel], vertices[endLabel]] as const;
}

export function getEdgesFromVertex(vertex: HexVertex): readonly VertexEdgeReference[] {
  const seen = new Set<string>();
  const edges: VertexEdgeReference[] = [];

  for (const label of VERTEX_LABELS) {
    const resolved = tryResolveVertexHex(vertex.x, vertex.z, label);
    if (!resolved) continue;

    for (const edge of getIncidentOwnedEdges(label)) {
      const ownerHexId = hexKey(resolved.coord);
      const key = `${ownerHexId}:${edge}`;
      if (seen.has(key)) continue;

      const vertices = getOwnedEdgeVertices(resolved.coord, edge);
      if (vertices[0].id !== vertex.id && vertices[1].id !== vertex.id) continue;

      const adjacent = getAdjacentHexForOwnedEdge(resolved.coord, edge);
      edges.push({
        owner: resolved.coord,
        edge,
        ownerHexId,
        adjacentHexIds: [ownerHexId, hexKey(adjacent)] as const,
        vertices,
      });
      seen.add(key);
    }
  }

  return edges;
}

export function getVisibleHexSideForOwnedEdge(edge: OwnedHexEdge): VisibleHexSide {
  return OWNED_EDGE_TO_VISIBLE_SIDE[edge];
}

export function getVisibleHexBorderLocalSegments(
  size: number,
): Record<VisibleHexSide, HexEdgeSegment> {
  const points = getHexTopFaceVertexPoints(size);

  return {
    N: [points.topLeft, points.topRight],
    NE: [points.topRight, points.right],
    SE: [points.right, points.bottomRight],
    S: [points.bottomRight, points.bottomLeft],
    SW: [points.bottomLeft, points.left],
    NW: [points.left, points.topLeft],
  };
}

export function getVisibleHexBorderWorldSegment(
  origin: HexCoordinate,
  side: VisibleHexSide,
  size: number,
): HexEdgeSegment {
  const [centerX, centerZ] = axialToWorld(origin.q, origin.r, size);
  const [start, end] = getVisibleHexBorderLocalSegments(size)[side];

  return [
    [centerX + start[0], centerZ + start[1]],
    [centerX + end[0], centerZ + end[1]],
  ] as const;
}

export function getVisibleHexBorderStripLocalPoints(
  side: VisibleHexSide,
  size: number,
  depth: number,
): HexBorderStripPoints {
  const [outerStart, outerEnd] = getVisibleHexBorderLocalSegments(size)[side];
  const midpointX = (outerStart[0] + outerEnd[0]) / 2;
  const midpointZ = (outerStart[1] + outerEnd[1]) / 2;
  const inwardLength = Math.hypot(midpointX, midpointZ);

  if (inwardLength === 0) {
    throw new Error(`Failed to derive inward direction for visible side ${side}.`);
  }

  const inwardX = (-midpointX / inwardLength) * depth;
  const inwardZ = (-midpointZ / inwardLength) * depth;
  const innerStart: HexTopFacePoint = [outerStart[0] + inwardX, outerStart[1] + inwardZ];
  const innerEnd: HexTopFacePoint = [outerEnd[0] + inwardX, outerEnd[1] + inwardZ];

  return [
    outerStart,
    outerEnd,
    innerEnd,
    innerStart,
  ] as const;
}

export function getVisibleHexBorderStripWorldPoints(
  origin: HexCoordinate,
  side: VisibleHexSide,
  size: number,
  depth: number,
): HexBorderStripPoints {
  const [centerX, centerZ] = axialToWorld(origin.q, origin.r, size);
  const [outerStart, outerEnd, innerEnd, innerStart] = getVisibleHexBorderStripLocalPoints(side, size, depth);

  return [
    [centerX + outerStart[0], centerZ + outerStart[1]],
    [centerX + outerEnd[0], centerZ + outerEnd[1]],
    [centerX + innerEnd[0], centerZ + innerEnd[1]],
    [centerX + innerStart[0], centerZ + innerStart[1]],
  ] as const;
}

export function resolveVisibleHexBorderOwner(
  origin: HexCoordinate,
  side: VisibleHexSide,
): VisibleHexBorderResolution {
  const resolution = VISIBLE_SIDE_TO_OWNER_OFFSET[side];

  return {
    side,
    edge: resolution.edge,
    owner: {
      q: origin.q + resolution.ownerOffset.q,
      r: origin.r + resolution.ownerOffset.r,
    },
  };
}

/**
 * Canonical shared-edge segment derivation for the flat-top axial layout.
 *
 * The border between two adjacent hexes is the perpendicular bisector between
 * their centers, with a half-length of `size / 2` because a regular hex's side
 * length equals its circumradius.
 */
export function getSharedHexEdgeWorldSegment(
  a: HexCoordinate,
  b: HexCoordinate,
  size: number,
): HexEdgeSegment | null {
  if (!areAdjacentHexCoordinates(a, b)) {
    return null;
  }

  const [ax, az] = axialToWorld(a.q, a.r, size);
  const [bx, bz] = axialToWorld(b.q, b.r, size);
  const dx = bx - ax;
  const dz = bz - az;
  const centerDistance = Math.hypot(dx, dz);

  if (centerDistance === 0) {
    return null;
  }

  const midpointX = (ax + bx) / 2;
  const midpointZ = (az + bz) / 2;
  const tangentHalfLength = size / 2;
  const tangentX = (-dz / centerDistance) * tangentHalfLength;
  const tangentZ = (dx / centerDistance) * tangentHalfLength;

  return [
    [midpointX - tangentX, midpointZ - tangentZ],
    [midpointX + tangentX, midpointZ + tangentZ],
  ] as const;
}

export function getOwnedHexEdgeWorldSegment(
  origin: HexCoordinate,
  edge: OwnedHexEdge,
  size: number,
): HexEdgeSegment {
  return getVisibleHexBorderWorldSegment(origin, getVisibleHexSideForOwnedEdge(edge), size);
}

export function getOwnedHexEdgeLocalSegments(
  size: number,
): Record<OwnedHexEdge, HexEdgeSegment> {
  const visibleSegments = getVisibleHexBorderLocalSegments(size);

  return {
    NE: visibleSegments[getVisibleHexSideForOwnedEdge("NE")],
    E: visibleSegments[getVisibleHexSideForOwnedEdge("E")],
    SE: visibleSegments[getVisibleHexSideForOwnedEdge("SE")],
  };
}

export function getOppositeVertexOnEdge(
  edge: Pick<VertexEdgeReference, "vertices">,
  vertex: HexVertex,
): HexVertex {
  return edge.vertices[0].id === vertex.id ? edge.vertices[1] : edge.vertices[0];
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

function areAdjacentHexCoordinates(a: HexCoordinate, b: HexCoordinate): boolean {
  return resolveHexDirection(a, b) !== null;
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

export function buildNearestCoastDistanceField<T extends Pick<Tile, "coord" | "baseTerrain">>(
  map: Record<HexId, T>,
  options?: HexWrapOptions,
): NearestCoastDistanceField {
  const distances: NearestCoastDistanceField = {};
  const queue: HexCoordinate[] = [];
  let cursor = 0;

  for (const tile of Object.values(map)) {
    if (isWaterTerrain(tile.baseTerrain)) {
      distances[hexKey(tile.coord)] = 0;
      queue.push(tile.coord);
    } else {
      distances[hexKey(tile.coord)] = Number.POSITIVE_INFINITY;
    }
  }

  while (cursor < queue.length) {
    const current = queue[cursor]!;
    cursor += 1;
    const currentHexId = hexKey(current);
    const currentDistance = distances[currentHexId] ?? Number.POSITIVE_INFINITY;

    for (const neighborHexId of hexNeighbours(current, options)) {
      if (!(neighborHexId in map)) continue;

      const nextDistance = currentDistance + 1;
      if (nextDistance >= (distances[neighborHexId] ?? Number.POSITIVE_INFINITY)) continue;

      distances[neighborHexId] = nextDistance;
      queue.push(parseHexKey(neighborHexId));
    }
  }

  return distances;
}

export function findNearestCoast(
  coord: HexCoordinate,
  distances: NearestCoastDistanceField,
): number {
  return distances[hexKey(coord)] ?? Number.POSITIVE_INFINITY;
}
