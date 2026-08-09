import type { GameState } from "@civ/logic";
import {
  buildInitMapEvent,
  buildUpdateOverlayEvent,
  buildWorldgenPreviewEvent,
  type EngineCityBorderOverlayPayload,
  type EngineCitySnapshot,
  type InitMapEvent,
  type UpdateOverlayEvent,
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
  readonly overlayColors?: WorldgenScenePayload["overlayColors"];
  readonly perfCapture?: WorldgenScenePayload["perfCapture"];
}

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
 * Returns a stable fingerprint of the gameplay fields serialized into a scene
 * payload. Callers can use it to invalidate full-scene delivery without
 * coupling their resend keys to the rest of GameState.
 */
export function buildEngineSceneFingerprint(
  state: EngineSceneGameState,
): string {
  return JSON.stringify({
    units: state.units,
    cities: state.cities.map(buildCitySnapshot),
    cityBorderOverlay: buildActivePlayerBorderOverlay(state),
  });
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
    mapData: input.mapData,
    units: input.gameState ? [...input.gameState.units] : [],
    ...(cities ? { cities } : {}),
    ...(cityBorderOverlay ? { cityBorderOverlay } : {}),
    ...(input.worldgen ? { worldgen: input.worldgen } : {}),
    ...(input.wrappedWorld ? { wrappedWorld: input.wrappedWorld } : {}),
    ...(input.edgeOverlay ? { edgeOverlay: input.edgeOverlay } : {}),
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
