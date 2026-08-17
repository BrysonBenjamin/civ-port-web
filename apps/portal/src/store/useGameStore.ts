import { create } from "zustand";
import { compileOfficialMinimalRuleset } from "@civ/content";
import type {
  BaseTerrainType,
  Command,
  GeneratedWorldSnapshot,
  Tile,
  TerrainFeature,
  GameSession,
  GameState,
  ReliefType,
  ValidationResult,
  WorldgenCaptureRequest,
  WorldgenSettings,
} from "@civ/logic";
import { DEFAULT_TERRAIN_BASE_COLORS } from "@civ/assets";
import {
  buildWorldgenOverlayColorsFromTiles,
  createGameSave,
  createGameSession,
  DEFAULT_WORLDGEN_SETTINGS,
  generateWorldSnapshot,
  generateWorldSnapshotFromRecipe,
  getAction,
  dispatchGameSession,
  restoreGameSession,
  resolveTileRelief,
  serializeGameSave,
  setupEventBus,
} from "@civ/logic";
import {
  deriveWorldgenViewportDimensions,
  normalizeWorldgenViewportSettings,
} from "@/lib/worldgenViewport";

// Register all built-in logic event listeners before the store processes any commands.
setupEventBus();

const PLAY_RULES = compileOfficialMinimalRuleset("GATHERING_STORM");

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
  volcano: "#8a3d22",
  volcanic_soil: "#8b4d2f",
};

export const RELIEF_TINT: Partial<Record<ReliefType, string>> = {
  hills: "#a89060",
  mountains: "#6b6b6b",
};

/** Resolve a tile's display colour: feature tint if present, else base terrain. */
export function tileColor(tile: Tile): string {
  if (tile.feature !== "volcano") {
    const reliefTint = RELIEF_TINT[resolveTileRelief(tile)];
    if (reliefTint) return reliefTint;
  }

  const tint = FEATURE_TINT[tile.feature];
  return tint ?? BASE_TERRAIN_COLORS[tile.baseTerrain];
}

// ─── Store ───────────────────────────────────────────────────────────────────

interface GameStore {
  state: GameState;
  session: GameSession;
  worldgen: Required<WorldgenSettings>;
  worldSnapshot: GeneratedWorldSnapshot;
  selectedUnitId: string | null;
  selectedHexId: string | null;
  dispatch: (command: Command) => void;
  canDispatch: (command: Command) => ValidationResult;
  selectHex: (hexId: string | null) => void;
  selectUnit: (unitId: string | null) => void;
  pickHex: (hexId: string) => void;
  resetGame: (settings?: WorldgenSettings) => void;
  saveGame: () => string;
  restoreGame: (serialized: string) => GameRestoreResult;
}

export type GameRestoreResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly message: string };

export interface GameSelection {
  readonly selectedUnitId: string | null;
  readonly selectedHexId: string | null;
}

const UNIT_PICK_LAYER_PRIORITY: Readonly<
  Record<GameState["units"][number]["unit_layer"], number>
> = {
  MILITARY: 0,
  CIVILIAN: 1,
  SUPPORT: 2,
  TRADE: 3,
};

function compareUnitsForPicking(
  left: GameState["units"][number],
  right: GameState["units"][number],
): number {
  const layerDelta = UNIT_PICK_LAYER_PRIORITY[left.unit_layer]
    - UNIT_PICK_LAYER_PRIORITY[right.unit_layer];
  if (layerDelta !== 0) return layerDelta;
  return left.unit_id < right.unit_id ? -1 : left.unit_id > right.unit_id ? 1 : 0;
}

export function resolveGameHexPick(
  state: GameState,
  current: GameSelection,
  hexId: string,
): GameSelection {
  if (!state.map[hexId]) return current;

  const activePlayerId = state.players[state.activePlayerIndex]?.player_id;
  const selectedUnit = current.selectedUnitId
    ? state.units.find((unit) => unit.unit_id === current.selectedUnitId) ?? null
    : null;
  const unitsAtHex = state.units
    .filter((unit) => unit.position === hexId)
    .sort(compareUnitsForPicking);
  const activeUnitsAtHex = activePlayerId
    ? unitsAtHex.filter((unit) => unit.owner_id === activePlayerId)
    : [];

  if (activeUnitsAtHex.length > 0) {
    const selectedIndex = activeUnitsAtHex.findIndex(
      (unit) => unit.unit_id === selectedUnit?.unit_id,
    );
    const nextIndex = selectedIndex < 0
      ? 0
      : (selectedIndex + 1) % activeUnitsAtHex.length;
    const nextUnit = activeUnitsAtHex[nextIndex];

    return {
      selectedUnitId: nextUnit?.unit_id ?? null,
      selectedHexId: hexId,
    };
  }

  if (selectedUnit?.owner_id === activePlayerId) {
    return {
      selectedUnitId: selectedUnit.unit_id,
      selectedHexId: hexId,
    };
  }

  return {
    selectedUnitId: unitsAtHex[0]?.unit_id ?? null,
    selectedHexId: hexId,
  };
}

export interface PlayGameSetup {
  readonly state: GameState;
  readonly session: GameSession;
  readonly worldgen: Required<WorldgenSettings>;
  readonly worldSnapshot: GeneratedWorldSnapshot;
}

export function generatePlayWorldSnapshot(
  settings: WorldgenSettings = DEFAULT_WORLDGEN_SETTINGS,
  capture: WorldgenCaptureRequest = {},
): GeneratedWorldSnapshot {
  const requestedMapSize = settings.mapSize ?? DEFAULT_WORLDGEN_SETTINGS.mapSize;
  const viewport = deriveWorldgenViewportDimensions(requestedMapSize);
  const resolvedInput = normalizeWorldgenViewportSettings({
    ...DEFAULT_WORLDGEN_SETTINGS,
    ...settings,
  } as Required<WorldgenSettings>);

  return generateWorldSnapshot(
    viewport.width,
    viewport.height,
    resolvedInput,
    capture,
  );
}

export function createPlayGameSetup(
  settings: WorldgenSettings = DEFAULT_WORLDGEN_SETTINGS,
): PlayGameSetup {
  const worldSnapshot = generatePlayWorldSnapshot(settings);
  const session = createGameSession({
    rules: PLAY_RULES,
    worldSnapshot,
  });

  return {
    state: session.state,
    session,
    worldgen: worldSnapshot.worldgen,
    worldSnapshot,
  };
}

export function buildAuthoritativeGameSnapshot(
  state: Pick<GameState, "map" | "mapSize" | "worldgen">,
  worldSnapshot: GeneratedWorldSnapshot,
): GeneratedWorldSnapshot {
  const stateHexIds = Object.keys(state.map);
  if (
    state.mapSize.width !== worldSnapshot.width
    || state.mapSize.height !== worldSnapshot.height
    || stateHexIds.length !== Object.keys(worldSnapshot.map).length
    || stateHexIds.some((hexId) => !Object.prototype.hasOwnProperty.call(worldSnapshot.map, hexId))
  ) {
    throw new Error(
      "The retained world analysis does not match the authoritative GameState map topology.",
    );
  }
  if (
    state.worldgen
    && JSON.stringify(state.worldgen) !== JSON.stringify(worldSnapshot.worldgen)
  ) {
    throw new Error(
      "The retained world analysis does not match the authoritative GameState worldgen recipe.",
    );
  }

  return {
    ...worldSnapshot,
    width: state.mapSize.width,
    height: state.mapSize.height,
    worldgen: state.worldgen ?? worldSnapshot.worldgen,
    map: state.map,
  };
}

export const buildPlayWorldOverlayColors = buildWorldgenOverlayColorsFromTiles;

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

const initialSetup = createPlayGameSetup();

export const useGameStore = create<GameStore>((set, get) => ({
  ...initialSetup,
  selectedUnitId: null,
  selectedHexId: null,

  dispatch: (command: Command) => {
    set((store) => {
      const nextSession = dispatchGameSession(store.session, command);
      const nextState = nextSession.state;

      return {
        state: nextState,
        session: nextSession,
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

  pickHex: (hexId: string) => {
    set((store) => resolveGameHexPick(
      store.state,
      {
        selectedUnitId: store.selectedUnitId,
        selectedHexId: store.selectedHexId,
      },
      hexId,
    ));
  },

  resetGame: (settings) => {
    const setup = createPlayGameSetup(settings);

    set({
      ...setup,
      selectedUnitId: null,
      selectedHexId: null,
    });
  },

  saveGame: () => serializeGameSave(createGameSave(get().session)),

  restoreGame: (serialized) => {
    try {
      const session = restoreGameSession(serialized, PLAY_RULES);
      const { width, height } = session.initial.mapDimensions;
      const worldSnapshot = generateWorldSnapshotFromRecipe(
        width,
        height,
        session.initial.worldgenRecipe,
      );

      set({
        session,
        state: session.state,
        worldgen: worldSnapshot.worldgen,
        worldSnapshot,
        selectedUnitId: null,
        selectedHexId: null,
      });
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        message: error instanceof Error
          ? error.message
          : "The save could not be restored.",
      };
    }
  },
}));
