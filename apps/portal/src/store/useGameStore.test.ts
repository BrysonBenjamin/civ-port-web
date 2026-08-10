import { describe, expect, it } from "vitest";
import {
  buildAuthoritativeGameSnapshot,
  createPlayGameSetup,
} from "./useGameStore";

describe("authoritative play game setup", () => {
  it("bootstraps state and analysis from one non-square world snapshot", () => {
    const setup = createPlayGameSetup({
      mapType: "continents",
      mapSize: 16,
      seed: 4_242,
    });

    expect(setup.worldSnapshot.width).toBe(26);
    expect(setup.worldSnapshot.height).toBe(16);
    expect(setup.state.mapSize).toEqual({ width: 26, height: 16 });
    expect(setup.state.worldgen).toEqual(setup.worldSnapshot.worldgen);
    expect(Object.keys(setup.state.map)).toEqual(
      Object.keys(setup.worldSnapshot.map),
    );

    const firstHexId = Object.keys(setup.state.map)[0];
    expect(firstHexId).toBeDefined();
    if (!firstHexId) return;
    expect(setup.state.map[firstHexId]).toMatchObject({
      baseTerrain: setup.worldSnapshot.map[firstHexId]?.baseTerrain,
      relief: setup.worldSnapshot.map[firstHexId]?.relief,
      feature: setup.worldSnapshot.map[firstHexId]?.feature,
      resource: setup.worldSnapshot.map[firstHexId]?.resource,
    });
    expect(setup.state.map).not.toBe(setup.worldSnapshot.map);
  });

  it("projects the current game map instead of the retained baseline map", () => {
    const setup = createPlayGameSetup({ mapSize: 16, seed: 9_001 });
    const changedHexId = Object.keys(setup.state.map)[0];
    expect(changedHexId).toBeDefined();
    if (!changedHexId) return;

    const changedState = {
      ...setup.state,
      map: {
        ...setup.state.map,
        [changedHexId]: {
          ...setup.state.map[changedHexId]!,
          ownerId: "p1",
          improvement: "farm" as const,
        },
      },
    };
    const projected = buildAuthoritativeGameSnapshot(
      changedState,
      setup.worldSnapshot,
    );

    expect(projected.map).toBe(changedState.map);
    expect(projected.map[changedHexId]).toMatchObject({
      ownerId: "p1",
      improvement: "farm",
    });
    expect(setup.worldSnapshot.map[changedHexId]).not.toMatchObject({
      ownerId: "p1",
      improvement: "farm",
    });
  });

  it("rejects retained analysis from a different world topology", () => {
    const setup = createPlayGameSetup({ mapSize: 16, seed: 123 });

    expect(() => buildAuthoritativeGameSnapshot(
      {
        ...setup.state,
        mapSize: { width: setup.state.mapSize.width + 1, height: setup.state.mapSize.height },
      },
      setup.worldSnapshot,
    )).toThrow(/does not match the authoritative GameState map topology/);
  });
});
