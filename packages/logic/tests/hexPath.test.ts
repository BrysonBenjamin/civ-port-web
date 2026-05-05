import { describe, expect, it } from "vitest";
import { hexPath } from "../src/utils/hexMath";

describe("hexPath", () => {
  it("returns the cheapest reachable path between two hexes", () => {
    const passable = new Set([
      "0,0",
      "1,0",
      "2,0",
      "0,1",
      "1,1",
      "2,1",
    ]);

    const result = hexPath("0,0", "2,0", (hexId) => {
      if (!passable.has(hexId)) return Number.POSITIVE_INFINITY;
      if (hexId === "1,0") return 5;
      return 1;
    });

    expect(result).toEqual(["0,0", "0,1", "1,1", "2,0"]);
  });

  it("returns an empty array when the destination is unreachable", () => {
    const passable = new Set(["0,0", "1,0", "0,1"]);

    const result = hexPath("0,0", "2,0", (hexId) => (
      passable.has(hexId) ? 1 : Number.POSITIVE_INFINITY
    ));

    expect(result).toEqual([]);
  });

  it("returns the start hex when start and end are the same", () => {
    expect(hexPath("1,1", "1,1", () => 1)).toEqual(["1,1"]);
  });
});
