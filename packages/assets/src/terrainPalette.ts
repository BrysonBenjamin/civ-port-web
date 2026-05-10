export interface TerrainBiomePalette {
  readonly plains: string;
  readonly grassland: string;
  readonly tundra: string;
  readonly desert: string;
  readonly coast: string;
  readonly ocean: string;
  readonly lake: string;
  readonly snow: string;
}

export interface TerrainFeaturePalette {
  readonly woodsCanopy: string;
  readonly rainforestCanopy: string;
  readonly bark: string;
  readonly stone: string;
  readonly stoneShadow: string;
}

export interface TerrainPalettePreset {
  readonly id: string;
  readonly label: string;
  readonly terrain: TerrainBiomePalette;
  readonly feature: TerrainFeaturePalette;
  readonly cliffBase: string;
  readonly cliffShadow: string;
  readonly unitBase: string;
  readonly unitRim: string;
}

export const TERRAIN_PALETTE_PRESETS: readonly TerrainPalettePreset[] = [
  {
    id: "tabletop",
    label: "Tabletop Pop",
    terrain: {
      plains: "#c0cf55",
      grassland: "#58b34c",
      tundra: "#8fb1bf",
      desert: "#dfb35d",
      coast: "#6ab8f6",
      ocean: "#245cb8",
      lake: "#4fd3d7",
      snow: "#eef4fb",
    },
    feature: {
      woodsCanopy: "#5d8e3e",
      rainforestCanopy: "#3ea35c",
      bark: "#76553d",
      stone: "#7f766b",
      stoneShadow: "#5e564d",
    },
    cliffBase: "#8a6951",
    cliffShadow: "#4f4b73",
    unitBase: "#d9cec1",
    unitRim: "#fff4dc",
  },
];

export const DEFAULT_TERRAIN_PALETTE_ID = TERRAIN_PALETTE_PRESETS[0].id;
export const DEFAULT_TERRAIN_PALETTE = TERRAIN_PALETTE_PRESETS[0];
export const DEFAULT_TERRAIN_BASE_COLORS = DEFAULT_TERRAIN_PALETTE.terrain;

export function getTerrainPalettePreset(id: string): TerrainPalettePreset {
  return TERRAIN_PALETTE_PRESETS.find((preset) => preset.id === id) ?? DEFAULT_TERRAIN_PALETTE;
}
