import { describe, expect, it } from "vitest";
import {
  buildHexTopFaceVertexRing,
  getVisibleHexBorderLocalSegments,
  getVisibleHexBorderStripLocalPoints,
  getVisibleHexBorderStripWorldPoints,
  getVisibleHexBorderWorldSegment,
  getVisibleHexSideForOwnedEdge,
  getHexTopFaceVertexPoints,
  getOwnedHexEdgeLocalSegments,
  getOwnedHexEdgeWorldSegment,
  resolveVisibleHexBorderOwner,
  getSharedHexEdgeWorldSegment,
} from "@civ/math";

function expectSegmentToMatch(
  segment: readonly [readonly [number, number], readonly [number, number]],
  expectedA: readonly [number, number],
  expectedB: readonly [number, number],
) {
  const matchesForward =
    Math.abs(segment[0][0] - expectedA[0]) < 1e-6 &&
    Math.abs(segment[0][1] - expectedA[1]) < 1e-6 &&
    Math.abs(segment[1][0] - expectedB[0]) < 1e-6 &&
    Math.abs(segment[1][1] - expectedB[1]) < 1e-6;
  const matchesReverse =
    Math.abs(segment[0][0] - expectedB[0]) < 1e-6 &&
    Math.abs(segment[0][1] - expectedB[1]) < 1e-6 &&
    Math.abs(segment[1][0] - expectedA[0]) < 1e-6 &&
    Math.abs(segment[1][1] - expectedA[1]) < 1e-6;

  expect(matchesForward || matchesReverse).toBe(true);
}

function expectPointToMatch(
  point: readonly [number, number],
  expected: readonly [number, number],
) {
  expect(point[0]).toBeCloseTo(expected[0], 6);
  expect(point[1]).toBeCloseTo(expected[1], 6);
}

describe("canonical hex geometry", () => {
  it("matches the flat-top top-face vertex ring used by the engine mesh", () => {
    const ring = buildHexTopFaceVertexRing(1);

    expect(ring).toHaveLength(6);
    expect(ring[0][0]).toBeCloseTo(0.5, 6);
    expect(ring[0][1]).toBeCloseTo(0.866025, 6);
    expect(ring[1][0]).toBeCloseTo(1.0, 6);
    expect(ring[1][1]).toBeCloseTo(0.0, 6);
    expect(ring[2][0]).toBeCloseTo(0.5, 6);
    expect(ring[2][1]).toBeCloseTo(-0.866025, 6);
    expect(ring[3][0]).toBeCloseTo(-0.5, 6);
    expect(ring[3][1]).toBeCloseTo(-0.866025, 6);
    expect(ring[4][0]).toBeCloseTo(-1.0, 6);
    expect(ring[4][1]).toBeCloseTo(0.0, 6);
    expect(ring[5][0]).toBeCloseTo(-0.5, 6);
    expect(ring[5][1]).toBeCloseTo(0.866025, 6);
  });

  it("derives named vertices and owned edge segments from the same canonical ring", () => {
    const points = getHexTopFaceVertexPoints(1);
    const visibleSegments = getVisibleHexBorderLocalSegments(1);
    const segments = getOwnedHexEdgeLocalSegments(1);

    expect(points.topRight[0]).toBeCloseTo(0.5, 6);
    expect(points.topRight[1]).toBeCloseTo(0.866025, 6);
    expect(points.right[0]).toBeCloseTo(1.0, 6);
    expect(points.right[1]).toBeCloseTo(0.0, 6);
    expect(points.bottomRight[0]).toBeCloseTo(0.5, 6);
    expect(points.bottomRight[1]).toBeCloseTo(-0.866025, 6);

    expectSegmentToMatch(visibleSegments.N, points.topLeft, points.topRight);
    expectSegmentToMatch(visibleSegments.NE, points.topRight, points.right);
    expectSegmentToMatch(visibleSegments.SE, points.right, points.bottomRight);
    expectSegmentToMatch(visibleSegments.S, points.bottomRight, points.bottomLeft);
    expectSegmentToMatch(visibleSegments.SW, points.bottomLeft, points.left);
    expectSegmentToMatch(visibleSegments.NW, points.left, points.topLeft);

    expectSegmentToMatch(segments.SE, points.topLeft, points.topRight);
    expectSegmentToMatch(segments.E, points.topRight, points.right);
    expectSegmentToMatch(segments.NE, points.right, points.bottomRight);
  });

  it("maps owned edges onto visible sides using the flat-top mesh orientation", () => {
    expect(getVisibleHexSideForOwnedEdge("SE")).toBe("N");
    expect(getVisibleHexSideForOwnedEdge("E")).toBe("NE");
    expect(getVisibleHexSideForOwnedEdge("NE")).toBe("SE");
  });

  it("builds border strips whose outer edge matches the canonical corner pair and shifts inward consistently", () => {
    const depth = 0.15;
    const outerSegment = getVisibleHexBorderLocalSegments(1).NE;
    const strip = getVisibleHexBorderStripLocalPoints("NE", 1, depth);

    expectPointToMatch(strip[0], outerSegment[0]);
    expectPointToMatch(strip[1], outerSegment[1]);

    const outerMidpoint: readonly [number, number] = [
      (strip[0][0] + strip[1][0]) / 2,
      (strip[0][1] + strip[1][1]) / 2,
    ];
    const innerMidpoint: readonly [number, number] = [
      (strip[3][0] + strip[2][0]) / 2,
      (strip[3][1] + strip[2][1]) / 2,
    ];

    expect(Math.hypot(outerMidpoint[0], outerMidpoint[1]) - Math.hypot(innerMidpoint[0], innerMidpoint[1])).toBeCloseTo(depth, 6);
    expect(strip[3][0] - strip[0][0]).toBeCloseTo(strip[2][0] - strip[1][0], 6);
    expect(strip[3][1] - strip[0][1]).toBeCloseTo(strip[2][1] - strip[1][1], 6);
  });

  it("resolves opposite visible sides through neighbor ownership without ad hoc geometry", () => {
    const center = { q: 1, r: 1 } as const;
    const south = resolveVisibleHexBorderOwner(center, "S");
    const southWest = resolveVisibleHexBorderOwner(center, "SW");
    const northWest = resolveVisibleHexBorderOwner(center, "NW");

    expect(south.owner).toEqual({ q: 1, r: 0 });
    expect(south.edge).toBe("SE");
    expect(southWest.owner).toEqual({ q: 0, r: 1 });
    expect(southWest.edge).toBe("E");
    expect(northWest.owner).toEqual({ q: 0, r: 2 });
    expect(northWest.edge).toBe("NE");

    expectSegmentToMatch(
      getOwnedHexEdgeWorldSegment(south.owner, south.edge, 1),
      ...getVisibleHexBorderWorldSegment(center, "S", 1),
    );
    expectSegmentToMatch(
      getOwnedHexEdgeWorldSegment(southWest.owner, southWest.edge, 1),
      ...getVisibleHexBorderWorldSegment(center, "SW", 1),
    );
    expectSegmentToMatch(
      getOwnedHexEdgeWorldSegment(northWest.owner, northWest.edge, 1),
      ...getVisibleHexBorderWorldSegment(center, "NW", 1),
    );

    const southStrip = getVisibleHexBorderStripWorldPoints(center, "S", 1, 0.15);
    expectSegmentToMatch(
      [southStrip[0], southStrip[1]],
      ...getVisibleHexBorderWorldSegment(center, "S", 1),
    );
  });

  it("derives shared borders from adjacent hex centers", () => {
    const eastSharedSegment = getSharedHexEdgeWorldSegment({ q: 0, r: 0 }, { q: 1, r: 0 }, 1);
    const northEastOwnedSegment = getOwnedHexEdgeWorldSegment({ q: 0, r: 0 }, "NE", 1);

    expect(eastSharedSegment).not.toBeNull();
    expectSegmentToMatch(northEastOwnedSegment, [1, 0], [0.5, -0.8660254037844386]);
    expectSegmentToMatch(
      eastSharedSegment as readonly [readonly [number, number], readonly [number, number]],
      [0.5, 0.8660254037844386],
      [1, 0],
    );
  });
});
