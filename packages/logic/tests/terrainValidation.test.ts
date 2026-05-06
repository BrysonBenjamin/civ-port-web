import { describe, expect, it } from "vitest";
import {
  areHexesSeparatedByRiver,
  decodeEdgeMask,
  encodeEdgeMask,
  FEATURE_TYPE_IDS,
  generateMapBuffer,
  RESOURCE_TYPE_IDS,
  TERRAIN_TYPE_IDS,
  TILE_BUFFER_OFFSETS,
  TILE_BUFFER_STRIDE,
} from "@civ/math";
import { createHexEdges } from "@civ/types";
import { generateHexMap } from "../src/state/initial";
import { validateTileConfiguration, validateTileSnapshot } from "../src/utils/terrainValidation";

const ZERO_YIELDS = {
  matter: 0,
  energy: 0,
  data: 0,
  credits: 0,
} as const;

describe("hex edge ownership", () => {
  it("resolves rivers across all six adjacent directions", () => {
    const center = { coord: { q: 0, r: 0 }, edges: createHexEdges({ E: "river", NE: "river", SE: "river" }) };
    const east = { coord: { q: 1, r: 0 }, edges: createHexEdges() };
    const northEast = { coord: { q: 1, r: -1 }, edges: createHexEdges() };
    const southEast = { coord: { q: 0, r: 1 }, edges: createHexEdges() };
    const west = { coord: { q: -1, r: 0 }, edges: createHexEdges({ E: "river" }) };
    const southWest = { coord: { q: -1, r: 1 }, edges: createHexEdges({ NE: "river" }) };
    const northWest = { coord: { q: 0, r: -1 }, edges: createHexEdges({ SE: "river" }) };

    expect(areHexesSeparatedByRiver(center, east)).toBe(true);
    expect(areHexesSeparatedByRiver(center, northEast)).toBe(true);
    expect(areHexesSeparatedByRiver(center, southEast)).toBe(true);
    expect(areHexesSeparatedByRiver(center, west)).toBe(true);
    expect(areHexesSeparatedByRiver(center, southWest)).toBe(true);
    expect(areHexesSeparatedByRiver(center, northWest)).toBe(true);
  });

  it("round-trips packed edge masks", () => {
    const mask = encodeEdgeMask({
      NE: "river",
      E: "cliff",
      SE: "flat",
    });

    expect(decodeEdgeMask(mask)).toEqual(createHexEdges({
      NE: "river",
      E: "cliff",
      SE: "flat",
    }));
  });
});

describe("terrain validation", () => {
  it("accepts reefs on coast", () => {
    expect(
      validateTileConfiguration(
        TERRAIN_TYPE_IDS.coast,
        0.08,
        FEATURE_TYPE_IDS.reef,
      ).isValid,
    ).toBe(true);
  });

  it("rejects reefs on ocean", () => {
    const result = validateTileConfiguration(
      TERRAIN_TYPE_IDS.ocean,
      0.04,
      FEATURE_TYPE_IDS.reef,
    );

    expect(result.isValid).toBe(false);
    expect(result.reason).toMatch(/Coast/i);
  });

  it("rejects marsh on elevated grassland", () => {
    const result = validateTileConfiguration(
      TERRAIN_TYPE_IDS.grassland,
      0.62,
      FEATURE_TYPE_IDS.marsh,
    );

    expect(result.isValid).toBe(false);
    expect(result.reason).toMatch(/flat Grassland/i);
  });

  it("accepts geothermal fissures on flat land", () => {
    expect(
      validateTileConfiguration(
        TERRAIN_TYPE_IDS.plains,
        0.36,
        FEATURE_TYPE_IDS.geothermal_fissure,
      ).isValid,
    ).toBe(true);
  });

  it("accepts woods and volcanic soil on hill relief", () => {
    expect(
      validateTileConfiguration(
        TERRAIN_TYPE_IDS.grassland,
        0.58,
        FEATURE_TYPE_IDS.woods,
      ).isValid,
    ).toBe(true);

    expect(
      validateTileConfiguration(
        TERRAIN_TYPE_IDS.plains,
        0.58,
        FEATURE_TYPE_IDS.volcanic_soil,
      ).isValid,
    ).toBe(true);
  });

  it("rejects geothermal fissures on mountain-grade relief", () => {
    const result = validateTileConfiguration(
      TERRAIN_TYPE_IDS.grassland,
      0.88,
      FEATURE_TYPE_IDS.geothermal_fissure,
    );

    expect(result.isValid).toBe(false);
    expect(result.reason).toMatch(/mountain-grade relief/i);
  });

  it("rejects forests on mountain-grade relief", () => {
    const result = validateTileConfiguration(
      TERRAIN_TYPE_IDS.grassland,
      0.88,
      FEATURE_TYPE_IDS.woods,
    );

    expect(result.isValid).toBe(false);
    expect(result.reason).toMatch(/mountain-grade relief/i);
  });

  it("requires a river edge for floodplains", () => {
    expect(
      validateTileSnapshot({
        baseTerrain: "plains",
        elevation: 0.3,
        feature: "floodplains",
        edges: createHexEdges({ E: "river" }),
      }).isValid,
    ).toBe(true);

    const result = validateTileSnapshot({
      baseTerrain: "plains",
      elevation: 0.3,
      feature: "floodplains",
      edges: createHexEdges(),
    });

    expect(result.isValid).toBe(false);
    expect(result.reason).toMatch(/river edge/i);
  });
});

describe("map buffer expansion", () => {
  it("packs edge masks and resource ids into the widened tile stride", () => {
    const tile = {
      hex_id: "0,0",
      coord: { q: 0, r: 0 },
      baseTerrain: "plains",
      feature: "none",
      elevation: 0.36,
      visibility: 2,
      edges: createHexEdges({ NE: "river", E: "cliff" }),
      resource: "iron",
      yields: ZERO_YIELDS,
      ownerId: null,
      improvement: null,
      unitIds: [],
      cityId: null,
    } as const;

    const buffer = generateMapBuffer(1, 1, { "0,0": tile });

    expect(buffer).toHaveLength(TILE_BUFFER_STRIDE);
    expect(buffer[TILE_BUFFER_OFFSETS.edgeMask]).toBe(encodeEdgeMask(tile.edges));
    expect(buffer[TILE_BUFFER_OFFSETS.resourceId]).toBe(RESOURCE_TYPE_IDS.iron);
  });
});

describe("initial edge generation", () => {
  it("allows boundary hexes to own in-bounds rivers and cliffs", () => {
    const map = generateHexMap(10, 10);

    expect(map["0,5"]?.edges?.E).toBe("river");
    expect(map["6,9"]?.edges?.NE).toBe("cliff");
  });

  it("does not generate owned edges that point off the map", () => {
    const map = generateHexMap(10, 10);

    expect(map["6,9"]?.edges?.SE).toBe("flat");
    expect(map["4,0"]?.edges?.NE).toBe("flat");
    expect(map["9,5"]?.edges?.E).toBe("flat");
  });
});
