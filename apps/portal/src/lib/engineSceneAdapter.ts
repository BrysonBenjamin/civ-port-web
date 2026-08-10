import type { GameState } from "@civ/logic";
import {
  buildInitMapEvent,
  buildUpdateOverlayEvent,
  buildUpdateSelectionEvent,
  buildUpdateUnitsEvent,
  buildUpdateVisibilityEvent,
  buildWorldgenPreviewEvent,
  MAX_ENGINE_UNIT_DELTA_UNITS,
  MAX_ENGINE_VISIBILITY_DELTA_TILES,
  type EngineCityBorderOverlayPayload,
  type EngineCitySnapshot,
  type EngineSelectionPayload,
  type EngineTileVisibility,
  type EngineVisibilityDelta,
  type InitMapEvent,
  type UpdateSelectionEvent,
  type UpdateOverlayEvent,
  type UpdateUnitsEvent,
  type UpdateVisibilityEvent,
  type WorldgenPreviewEvent,
  type WorldgenPreviewKind,
  type WorldgenScenePayload,
} from "@civ/protocol";
import type { WorldgenOverlayLayerId, WorldgenStageName } from "@civ/types";

export type EngineSceneGameState = Pick<
  GameState,
  "activePlayerIndex" | "cities" | "players" | "units"
>;

export interface EngineSceneInput {
  readonly width: number;
  readonly height: number;
  readonly mapData: WorldgenScenePayload["mapData"];
  readonly gameState?: EngineSceneGameState;
  readonly worldgen?: WorldgenScenePayload["worldgen"];
  readonly wrappedWorld?: WorldgenScenePayload["wrappedWorld"];
  readonly edgeOverlay?: WorldgenScenePayload["edgeOverlay"];
  readonly selection?: EngineSelectionPayload;
  readonly visibility?: EngineVisibilitySnapshot;
  readonly overlayColors?: WorldgenScenePayload["overlayColors"];
  readonly perfCapture?: WorldgenScenePayload["perfCapture"];
}

export type EngineVisibilitySnapshot = Readonly<Record<string, EngineTileVisibility>>;

export type EngineDeltaPlan<T> =
  | { readonly kind: "none" }
  | { readonly kind: "delta"; readonly message: T }
  | { readonly kind: "bootstrap"; readonly reason: string };

export interface EnginePreviewMetadata {
  readonly previewKind?: WorldgenPreviewKind;
  readonly overlayLayerId?: WorldgenOverlayLayerId;
  readonly stage?: WorldgenStageName;
}

function buildCitySnapshot(
  city: EngineSceneGameState["cities"][number],
): EngineCitySnapshot {
  return {
    city_id: city.city_id,
    owner_id: city.owner_id,
    name: city.name,
    position: city.position,
    population: city.population,
  };
}

function buildActivePlayerBorderOverlay(
  state: EngineSceneGameState,
): EngineCityBorderOverlayPayload | undefined {
  const activePlayer = state.players[state.activePlayerIndex];
  if (!activePlayer) return undefined;

  const ownedCities = state.cities.filter(
    (city) => city.owner_id === activePlayer.player_id,
  );
  if (ownedCities.length === 0) return undefined;

  return {
    territoryHexIds: Array.from(
      new Set(ownedCities.flatMap((city) => city.territory)),
    ),
    playerColor: activePlayer.color,
  };
}

/**
 * Returns a stable fingerprint of structural gameplay fields that still
 * require a bootstrap. Units, selection, and visibility are deliberately
 * excluded because their bounded visual-delta messages own those changes.
 */
export function buildEngineSceneFingerprint(
  state: EngineSceneGameState,
): string {
  return JSON.stringify({
    cities: state.cities.map(buildCitySnapshot),
    cityBorderOverlay: buildActivePlayerBorderOverlay(state),
  });
}

/**
 * Fingerprints renderer-owned tile fields while deliberately excluding the two
 * bounded delta lanes: unit occupancy and active-player visibility. A unit
 * move therefore stays on UPDATE_UNITS, while an improvement, city, border,
 * resource, terrain, edge, or yield change replaces the authoritative scene.
 */
export function buildEngineMapFingerprint(
  mapData: WorldgenScenePayload["mapData"],
): string {
  return JSON.stringify(
    Object.keys(mapData)
      .sort((left, right) => (left < right ? -1 : left > right ? 1 : 0))
      .map((hexId) => {
        const tile = mapData[hexId];
        if (!tile) return [hexId, null];

        return [
          hexId,
          tile.hex_id,
          tile.coord.q,
          tile.coord.r,
          tile.baseTerrain,
          tile.relief,
          tile.feature,
          tile.elevation ?? null,
          tile.edges,
          tile.yields,
          tile.ownerId,
          tile.improvement,
          tile.resource,
          tile.cityId,
        ];
      }),
  );
}

function resolveEngineVisibility(
  visibility: EngineSceneGameState["players"][number]["visibility"][string] | undefined,
  fallback: number | undefined,
): EngineTileVisibility {
  if (visibility === "unexplored") return 0;
  if (visibility === "fog_of_war") return 1;
  if (visibility === "visible") return 2;
  return fallback === 0 || fallback === 1 || fallback === 2 ? fallback : 2;
}

export function buildEngineVisibilitySnapshot(
  mapData: WorldgenScenePayload["mapData"],
  visibility?: EngineSceneGameState["players"][number]["visibility"],
): EngineVisibilitySnapshot {
  return Object.fromEntries(
    Object.entries(mapData).map(([hexId, tile]) => [
      hexId,
      resolveEngineVisibility(
        visibility?.[hexId],
        visibility === undefined ? tile.visibility : 0,
      ),
    ]),
  );
}

function applyVisibilitySnapshot(
  mapData: WorldgenScenePayload["mapData"],
  visibility: EngineVisibilitySnapshot | undefined,
): WorldgenScenePayload["mapData"] {
  if (!visibility) return mapData;

  return Object.fromEntries(
    Object.entries(mapData).map(([hexId, tile]) => [
      hexId,
      { ...tile, visibility: visibility[hexId] ?? tile.visibility ?? 2 },
    ]),
  );
}

/**
 * Converts portal-owned world and gameplay state into the renderer-facing
 * payload defined by @civ/protocol. UI state and full gameplay entities stop
 * at this boundary.
 */
export function buildEngineScenePayload(
  input: EngineSceneInput,
): WorldgenScenePayload {
  const cities = input.gameState?.cities.map(buildCitySnapshot);
  const cityBorderOverlay = input.gameState
    ? buildActivePlayerBorderOverlay(input.gameState)
    : undefined;

  return {
    width: input.width,
    height: input.height,
    mapData: applyVisibilitySnapshot(input.mapData, input.visibility),
    units: input.gameState ? [...input.gameState.units] : [],
    ...(cities ? { cities } : {}),
    ...(cityBorderOverlay ? { cityBorderOverlay } : {}),
    ...(input.worldgen ? { worldgen: input.worldgen } : {}),
    ...(input.wrappedWorld ? { wrappedWorld: input.wrappedWorld } : {}),
    ...(input.edgeOverlay ? { edgeOverlay: input.edgeOverlay } : {}),
    ...(input.selection ? { selection: input.selection } : {}),
    ...(input.overlayColors ? { overlayColors: input.overlayColors } : {}),
    ...(input.perfCapture ? { perfCapture: input.perfCapture } : {}),
  };
}

export function buildEngineBootstrapMessage(
  input: EngineSceneInput,
): InitMapEvent {
  return buildInitMapEvent(buildEngineScenePayload(input));
}

export function buildEnginePreviewMessage(
  input: EngineSceneInput,
  preview: EnginePreviewMetadata = {},
): WorldgenPreviewEvent {
  return buildWorldgenPreviewEvent(buildEngineScenePayload(input), preview);
}

export function buildEngineOverlayMessage(
  overlayColors: Float32Array | undefined,
  overlayLayerId?: WorldgenOverlayLayerId,
): UpdateOverlayEvent {
  return buildUpdateOverlayEvent({ overlayColors }, overlayLayerId);
}

export function buildEngineUnitDeltaPlan(
  units: readonly EngineSceneGameState["units"][number][],
): EngineDeltaPlan<UpdateUnitsEvent> {
  if (units.length > MAX_ENGINE_UNIT_DELTA_UNITS) {
    return {
      kind: "bootstrap",
      reason: `Unit snapshot contains ${units.length} units; the delta budget is ${MAX_ENGINE_UNIT_DELTA_UNITS}.`,
    };
  }

  return { kind: "delta", message: buildUpdateUnitsEvent(units) };
}

export function buildEngineSelectionMessage(
  selection: EngineSelectionPayload,
): UpdateSelectionEvent {
  return buildUpdateSelectionEvent(selection);
}

export function buildEngineVisibilityDeltaPlan(
  previous: EngineVisibilitySnapshot,
  next: EngineVisibilitySnapshot,
): EngineDeltaPlan<UpdateVisibilityEvent> {
  const previousHexIds = Object.keys(previous);
  const nextHexIds = Object.keys(next);
  if (
    previousHexIds.length !== nextHexIds.length
    || previousHexIds.some((hexId) => !Object.prototype.hasOwnProperty.call(next, hexId))
  ) {
    return {
      kind: "bootstrap",
      reason: "Visibility topology changed and requires an authoritative scene replacement.",
    };
  }

  const updates: EngineVisibilityDelta[] = [];
  for (const hexId of nextHexIds) {
    const visibility = next[hexId];
    if (visibility === undefined || previous[hexId] === visibility) continue;
    updates.push({ hexId, visibility });
  }

  if (updates.length === 0) return { kind: "none" };
  if (updates.length > MAX_ENGINE_VISIBILITY_DELTA_TILES) {
    return {
      kind: "bootstrap",
      reason: `Visibility update touches ${updates.length} tiles; the delta budget is ${MAX_ENGINE_VISIBILITY_DELTA_TILES}.`,
    };
  }

  return { kind: "delta", message: buildUpdateVisibilityEvent(updates) };
}
