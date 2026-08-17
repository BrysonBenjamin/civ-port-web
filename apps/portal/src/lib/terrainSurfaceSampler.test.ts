import { axialToWorld } from "@civ/math";
import type { EngineTileSnapshot } from "@civ/protocol";
import { describe, expect, it } from "vitest";
import { createTerrainSurfaceSampler } from "../../../engine/src/terrain/terrainSurfaceSampler";
import { TILE_TOP_Y } from "../../../engine/src/terrain/reliefProfiles";

const ZERO_YIELDS = {
  food: 0,
  production: 0,
  gold: 0,
  science: 0,
  culture: 0,
  faith: 0,
} as const;

function createTile(
  hex_id: string,
  q: number,
  r: number,
  overrides: Partial<EngineTileSnapshot> = {},
): EngineTileSnapshot {
  return {
    hex_id,
    coord: { q, r },
    baseTerrain: "grassland",
    feature: "none",
    relief: "flat",
    elevation: 0.3,
    visibility: 2,
    edges: { NE: "flat", E: "flat", SE: "flat" },
    resource: null,
    ownerId: null,
    improvement: null,
    unitIds: [],
    cityId: null,
    yields: ZERO_YIELDS,
    ...overrides,
  };
}

describe("terrain surface sampler", () => {
  it("tracks low-poly hill lift from crest toward shoulder", () => {
    const mapData = {
      "0,0": createTile("0,0", 0, 0, {
        baseTerrain: "grassland",
        relief: "hills",
        elevation: 0.54,
      }),
    };
    const sampler = createTerrainSurfaceSampler(mapData, "lowPolyFacets");
    const [centerX, centerZ] = axialToWorld(0, 0, 1);
    const crest = sampler.sample(centerX, centerZ);
    const shoulder = sampler.sample(centerX + 0.68, centerZ);

    expect(crest?.tileHexId).toBe("0,0");
    expect(shoulder?.tileHexId).toBe("0,0");
    expect(crest?.y ?? 0).toBeGreaterThan(TILE_TOP_Y + 0.3);
    expect((crest?.y ?? 0) - (shoulder?.y ?? 0)).toBeGreaterThan(0.06);
  });

  it("keeps low-poly mountains notably taller than hills at the tile center", () => {
    const mapData = {
      "0,0": createTile("0,0", 0, 0, {
        baseTerrain: "grassland",
        relief: "hills",
        elevation: 0.54,
      }),
      "1,0": createTile("1,0", 1, 0, {
        baseTerrain: "tundra",
        relief: "mountains",
        elevation: 0.88,
      }),
    };
    const sampler = createTerrainSurfaceSampler(mapData, "lowPolyFacets");
    const [hillX, hillZ] = axialToWorld(0, 0, 1);
    const [mountainX, mountainZ] = axialToWorld(1, 0, 1);
    const hill = sampler.sample(hillX, hillZ);
    const mountain = sampler.sample(mountainX, mountainZ);

    expect(hill?.tileHexId).toBe("0,0");
    expect(mountain?.tileHexId).toBe("1,0");
    expect(mountain?.y ?? 0).toBeGreaterThan((hill?.y ?? 0) + 0.45);
  });
});
