import { create } from "zustand";
import type {
  BaseTerrainType,
  Command,
  Tile,
  TerrainFeature,
  GameState,
  ValidationResult,
} from "@civ/logic";
import { DEFAULT_TERRAIN_BASE_COLORS } from "@civ/assets";
import { createInitialState, getAction, produceNextState } from "@civ/logic";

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
  selectedHexId: string | null;
  dispatch: (command: Command) => void;
  canDispatch: (command: Command) => ValidationResult;
  selectHex: (hexId: string | null) => void;
  selectUnit: (unitId: string | null) => void;
  resetGame: () => void;
}

function syncSelection(
  state: GameState,
  selectedUnitId: string | null,
  selectedHexId: string | null,
): Pick<GameStore, "selectedUnitId" | "selectedHexId"> {
  const selectedUnit = selectedUnitId
    ? state.units.find((unit) => unit.unit_id === selectedUnitId) ?? null
    : null;

  return {
    selectedUnitId: selectedUnit?.unit_id ?? null,
    selectedHexId: selectedUnit
      ? selectedUnit.position
      : (selectedHexId && state.map[selectedHexId] ? selectedHexId : null),
  };
}

export const useGameStore = create<GameStore>((set, get) => ({
  state: createInitialState(),
  selectedUnitId: null,
  selectedHexId: null,

  dispatch: (command: Command) => {
    set((store) => {
      const nextState = produceNextState(store.state, command);

      return {
        state: nextState,
        ...syncSelection(
          nextState,
          store.selectedUnitId,
          store.selectedHexId,
        ),
      };
    });
  },

  canDispatch: (command: Command) => {
    if (command.type === "END_TURN") return { valid: true };

    const action = getAction(command.type);
    if (!action) {
      return { valid: false, reason: `Unknown command: ${command.type}.` };
    }

    return action.validate(get().state, command);
  },

  selectHex: (hexId: string | null) => {
    set({ selectedHexId: hexId });
  },

  selectUnit: (unitId: string | null) => {
    set((store) => {
      const selectedUnit = unitId
        ? store.state.units.find((unit) => unit.unit_id === unitId) ?? null
        : null;

      return {
        selectedUnitId: selectedUnit?.unit_id ?? null,
        selectedHexId: selectedUnit?.position ?? store.selectedHexId,
      };
    });
  },

  resetGame: () => {
    set({
      state: createInitialState(),
      selectedUnitId: null,
      selectedHexId: null,
    });
  },
}));
