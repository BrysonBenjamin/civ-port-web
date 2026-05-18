import { describe, expect, it } from "vitest";
import {
  compileWorldgenRecipe,
  generateWorldSnapshotFromRecipe,
  normalizeWorldgenRecipe,
  WorldgenRecipeValidationError,
} from "../src/worldgen";
import { generateWorldSnapshot } from "../src/worldgen";

describe("worldgen recipe schema and compiler", () => {
  it("normalizes a built-in-equivalent recipe and keeps the snapshot identical", () => {
    const recipeInput = {
      version: 1 as const,
      presetId: "balanced-pangaea" as const,
      name: "Balanced Pangaea",
      worldgen: {
        seed: 42,
        mapSize: 24,
      },
      passes: [
        { id: "preset" as const, options: { presetId: "balanced-pangaea" as const } },
        { id: "settings" as const, options: { seed: 42, mapSize: 24 } },
      ],
    };

    const normalized = normalizeWorldgenRecipe(recipeInput);
    expect(normalized.ok).toBe(true);
    expect(normalized.recipe?.version).toBe(1);
    expect(normalized.recipe?.presetId).toBe("balanced-pangaea");
    expect(normalized.recipe?.passes.map((pass) => pass.id)).toEqual(["preset", "settings"]);

    const compiled = compileWorldgenRecipe(normalized.recipe!);
    expect(compiled.passIds).toEqual(["preset", "settings"]);
    expect(compiled.worldgen).toMatchObject({
      mapType: "pangaea",
      seed: 42,
      riverDensity: 1,
      mapSize: 24,
      isWrapped: false,
    });

    const baseline = generateWorldSnapshot(24, 24, compiled.worldgen);
    const recipeSnapshot = generateWorldSnapshotFromRecipe(24, 24, recipeInput);

    expect(recipeSnapshot.summary).toEqual(baseline.summary);
    expect(recipeSnapshot.riverPaths).toEqual(baseline.riverPaths);
    expect(recipeSnapshot.spawnRecommendations).toEqual(baseline.spawnRecommendations);
  });

  it("normalizes capture stages and preserves recipe-driven snapshots", () => {
    const recipeInput = {
      version: 1 as const,
      presetId: "wet-world" as const,
      worldgen: {
        seed: 99,
        mapSize: 18,
      },
      passes: [
        { id: "capture" as const, options: { captureStages: ["landmass", "hydrology", "assembly"] } },
        { id: "settings" as const, options: { seed: 99, mapSize: 18, riverDensity: 1.4 } },
      ],
    };

    const normalized = normalizeWorldgenRecipe(recipeInput);
    expect(normalized.ok).toBe(true);
    expect(normalized.recipe?.passes.map((pass) => pass.id)).toEqual(["preset", "settings", "capture"]);

    const compiled = compileWorldgenRecipe(normalized.recipe!);
    expect(compiled.passIds).toEqual(["preset", "settings", "capture"]);
    expect(compiled.capture).toEqual({
      captureStages: ["landmass", "hydrology", "assembly"],
    });

    const baseline = generateWorldSnapshot(
      18,
      18,
      compiled.worldgen,
      compiled.capture,
    );
    const recipeSnapshot = generateWorldSnapshotFromRecipe(18, 18, recipeInput);

    expect(recipeSnapshot.summary).toEqual(baseline.summary);
    expect(recipeSnapshot.riverPaths).toEqual(baseline.riverPaths);
    expect(recipeSnapshot.stages?.map((stage) => stage.stage)).toEqual([
      "landmass",
      "hydrology",
      "assembly",
    ]);
  });

  it("returns structured validation errors for malformed recipes", () => {
    const result = normalizeWorldgenRecipe({
      version: 2,
      presetId: "missing-preset",
      passes: [{ id: "bogus" }],
    });

    expect(result.ok).toBe(false);
    expect(result.issues?.some((issue) => issue.path[0] === "version")).toBe(true);
    expect(result.issues?.some((issue) => issue.path[0] === "presetId")).toBe(true);
    expect(result.issues?.some((issue) => issue.path[0] === "passes")).toBe(true);

    expect(() => generateWorldSnapshotFromRecipe(12, 12, {
      version: 2,
      presetId: "missing-preset",
      passes: [{ id: "bogus" }],
    })).toThrow(WorldgenRecipeValidationError);
  });

  it("normalizes advanced worldgen controls and keeps them on the compiled recipe", () => {
    const recipeInput = {
      version: 1 as const,
      name: "Composite Tropics",
      worldgen: {
        mapType: "pangaea" as const,
        secondaryMapType: "continents" as const,
        seed: 77,
        mapSize: 24,
        riverDensity: 1.2,
        landmassBlendMode: "quadrants" as const,
        landmassBlendStrength: 0.9,
        equatorThickness: 1.7,
        rainforestDensity: 1.45,
        tropicalRainforestBias: 1.35,
        tectonicPlateDensity: 1.35,
        mountainUpliftFalloff: 1.9,
        inlandLakeDensity: 1.4,
        inlandLakeVariation: 1.2,
      },
      passes: [
        {
          id: "settings" as const,
          options: {
            mapType: "pangaea" as const,
            secondaryMapType: "continents" as const,
            seed: 77,
            mapSize: 24,
            riverDensity: 1.2,
            landmassBlendMode: "quadrants" as const,
            landmassBlendStrength: 0.9,
            equatorThickness: 1.7,
            rainforestDensity: 1.45,
            tropicalRainforestBias: 1.35,
            tectonicPlateDensity: 1.35,
            mountainUpliftFalloff: 1.9,
            inlandLakeDensity: 1.4,
            inlandLakeVariation: 1.2,
          },
        },
      ],
    };

    const normalized = normalizeWorldgenRecipe(recipeInput);
    expect(normalized.ok).toBe(true);

    const compiled = compileWorldgenRecipe(normalized.recipe!);
    expect(compiled.worldgen).toMatchObject({
      mapType: "pangaea",
      secondaryMapType: "continents",
      landmassBlendMode: "quadrants",
      landmassBlendStrength: 0.9,
      equatorThickness: 1.7,
      rainforestDensity: 1.45,
      tropicalRainforestBias: 1.35,
      tectonicPlateDensity: 1.35,
      mountainUpliftFalloff: 1.9,
      inlandLakeDensity: 1.4,
      inlandLakeVariation: 1.2,
    });

    const snapshot = generateWorldSnapshotFromRecipe(24, 24, recipeInput);
    expect(snapshot.worldgen.landmassBlendMode).toBe("quadrants");
    expect(snapshot.worldgen.secondaryMapType).toBe("continents");
  });
});
