import { create } from "zustand";
import type {
  BaseTerrainType,
  Command,
  Tile,
  TerrainFeature,
  GameState,
} from "@civ/logic";
import { DEFAULT_TERRAIN_BASE_COLORS } from "@civ/assets";
import { createInitialState, produceNextState } from "@civ/logic";

// ─── Terrain colour palettes (for canvas) ────────────────────────────────────

export const BASE_TERRAIN_COLORS: Record<BaseTerrainType, string> = {
  ...DEFAULT_TERRAIN_BASE_COLORS,
};

export const FEATURE_TINT: Record<TerrainFeature, string | null> = {
  none:       null,
  woods:      "#2d6a2e",
  rainforest: "#1a5c1a",
  marsh:      "#6b7a5a",
  mountains:  "#6b6b6b",
  hills:      "#a89060",
  reef:       "#40b0a0",
  geothermal_fissure: "#d97706",
  floodplains: "#b59b68",
  ice: "#d9f1ff",
  oasis: "#2d8f78",
  volcanic_soil: "#8b4d2f",
};

/** Resolve a tile's display colour: feature tint if present, else base terrain. */
export function tileColor(tile: Tile): string {
  const tint = FEATURE_TINT[tile.feature];
  return tint ?? BASE_TERRAIN_COLORS[tile.baseTerrain];
}

// ─── Store ───────────────────────────────────────────────────────────────────

interface GameStore {
  state: GameState;
  selectedUnitId: string | null;
  dispatch: (command: Command) => void;
  selectUnit: (unitId: string | null) => void;
  resetGame: () => void;
}

export const useGameStore = create<GameStore>((set) => ({
  state: createInitialState(),
  selectedUnitId: null,

  dispatch: (command: Command) => {
    set((store) => ({
      state: produceNextState(store.state, command),
    }));
  },

  selectUnit: (unitId: string | null) => {
    set({ selectedUnitId: unitId });
  },

  resetGame: () => {
    set({ state: createInitialState(), selectedUnitId: null });
  },
}));
