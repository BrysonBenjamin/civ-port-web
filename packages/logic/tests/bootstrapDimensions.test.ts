import { describe, expect, it } from "vitest";
import {
  createInitialStateFromSnapshot,
  generateWorldSnapshot,
} from "../src";

describe("initial state snapshot dimensions", () => {
  it("preserves the authoritative snapshot width and height", () => {
    const snapshot = generateWorldSnapshot(12, 8, {
      mapType: "continents",
      mapSize: 8,
      seed: 2_025,
    });
    const state = createInitialStateFromSnapshot(
      snapshot,
      snapshot.worldgen,
    );

    expect(state.mapSize).toEqual({ width: 12, height: 8 });
    expect(Object.keys(state.map)).toHaveLength(96);
    expect(state.units.every((unit) => state.map[unit.position])).toBe(true);
  });
});
