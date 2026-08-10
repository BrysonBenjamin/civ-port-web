import { DEFAULT_WORLDGEN_SETTINGS } from "@civ/logic";
import type { City, Player } from "@civ/logic";
import { MAX_ENGINE_UNIT_DELTA_UNITS, MAX_ENGINE_VISIBILITY_DELTA_TILES } from "@civ/protocol";
import type { Tile, Unit } from "@civ/types";
import { describe, expect, it } from "vitest";
import {
  buildEngineBootstrapMessage,
  buildEngineMapFingerprint,
  buildEngineOverlayMessage,
  buildEnginePreviewMessage,
  buildEngineScenePayload,
  buildEngineSceneFingerprint,
  buildEngineSelectionMessage,
  buildEngineUnitDeltaPlan,
  buildEngineVisibilityDeltaPlan,
  buildEngineVisibilitySnapshot,
  type EngineSceneGameState,
} from "./engineSceneAdapter";

const TILE: Tile = {
  hex_id: "0,0",
  coord: { q: 0, r: 0 },
  baseTerrain: "grassland",
  relief: "flat",
  feature: "none",
  yields: { matter: 1, energy: 0, data: 0, credits: 0 },
  ownerId: null,
  improvement: null,
  resource: null,
  unitIds: [],
  cityId: null,
};

const UNIT: Unit = {
  unit_id: "unit-1",
  owner_id: "player-1",
  type_id: "warrior",
  unit_layer: "MILITARY",
  position: "0,0",
  movement_remaining: 2,
  max_movement: 2,
  facing_direction: 0,
  current_health: 100,
  max_health: 100,
  base_strength: 20,
  experience_points: 0,
  tags: [],
};

function buildPlayer(playerId: string, color: string): Player {
  return {
    player_id: playerId,
    name: playerId,
    color,
    isHuman: true,
    treasury: { matter: 0, energy: 0, data: 0, credits: 0 },
    visibility: {},
    techUnlocks: {},
    diplomaticRelations: {},
    unlockedCards: [],
    activeGovernment: null,
    unlockedEurekas: [],
  };
}

function buildCity(
  cityId: string,
  ownerId: string,
  territory: string[],
): City {
  return {
    city_id: cityId,
    owner_id: ownerId,
    name: cityId,
    position: territory[0] ?? "0,0",
    population: 3,
    housing: 5,
    production_queue: [
      { type_id: "warrior", kind: "unit", progress_points: 4, cost: 40 },
    ],
    territory,
    buildings: ["monument"],
    districtIds: ["city-center"],
  };
}

function buildGameState(): EngineSceneGameState {
  return {
    activePlayerIndex: 0,
    units: [UNIT],
    players: [
      buildPlayer("player-1", "#3366ff"),
      buildPlayer("player-2", "#ff6633"),
    ],
    cities: [
      buildCity("capital", "player-1", ["0,0", "1,0"]),
      buildCity("second-city", "player-1", ["1,0", "2,0"]),
      buildCity("rival-city", "player-2", ["9,9"]),
    ],
  };
}

describe("engineSceneAdapter", () => {
  it("projects gameplay entities without leaking portal-owned city state", () => {
    const gameState = buildGameState();
    const payload = buildEngineScenePayload({
      width: 1,
      height: 1,
      mapData: { "0,0": TILE },
      gameState,
    });

    expect(payload.units).toEqual([UNIT]);
    expect(payload.units).not.toBe(gameState.units);
    expect(payload.cities).toEqual([
      {
        city_id: "capital",
        owner_id: "player-1",
        name: "capital",
        position: "0,0",
        population: 3,
      },
      {
        city_id: "second-city",
        owner_id: "player-1",
        name: "second-city",
        position: "1,0",
        population: 3,
      },
      {
        city_id: "rival-city",
        owner_id: "player-2",
        name: "rival-city",
        position: "9,9",
        population: 3,
      },
    ]);
    expect(payload.cities?.[0]).not.toHaveProperty("production_queue");
    expect(payload.cityBorderOverlay).toEqual({
      territoryHexIds: ["0,0", "1,0", "2,0"],
      playerColor: "#3366ff",
    });
  });

  it("builds a world-only INIT_MAP bootstrap through the protocol builder", () => {
    const mapData = { "0,0": TILE };
    const message = buildEngineBootstrapMessage({
      width: 1,
      height: 1,
      mapData,
      worldgen: DEFAULT_WORLDGEN_SETTINGS,
      wrappedWorld: { curvatureEnabled: false },
    });

    expect(message).toMatchObject({
      type: "INIT_MAP",
      width: 1,
      height: 1,
      mapData,
      units: [],
      worldgen: DEFAULT_WORLDGEN_SETTINGS,
      wrappedWorld: { curvatureEnabled: false },
    });
    expect(message).not.toHaveProperty("cities");
    expect(message).not.toHaveProperty("cityBorderOverlay");
  });

  it("builds a stage preview with render, overlay, and performance options", () => {
    const overlayColors = new Float32Array([0.1, 0.2, 0.3, 0.4]);
    const perfCapture = {
      sceneId: "scene-1",
      portalPrepMs: 4.5,
      portalPreparedAtEpochMs: 123,
      snapshotMs: 2,
    };
    const message = buildEnginePreviewMessage(
      {
        width: 1,
        height: 1,
        mapData: { "0,0": TILE },
        gameState: buildGameState(),
        worldgen: DEFAULT_WORLDGEN_SETTINGS,
        wrappedWorld: { curvatureEnabled: true, curvatureFactor: 0.002 },
        edgeOverlay: { focusHexId: "0,0", showAllEdges: true },
        overlayColors,
        perfCapture,
      },
      {
        previewKind: "stage",
        overlayLayerId: "elevation",
        stage: "climate",
      },
    );

    expect(message).toMatchObject({
      type: "WORLDGEN_PREVIEW",
      previewKind: "stage",
      overlayLayerId: "elevation",
      stage: "climate",
      wrappedWorld: { curvatureEnabled: true, curvatureFactor: 0.002 },
      edgeOverlay: { focusHexId: "0,0", showAllEdges: true },
      perfCapture,
    });
    expect(message.overlayColors).toBe(overlayColors);
    expect(message.units).toEqual([UNIT]);
  });

  it("builds lightweight overlay updates through the same adapter", () => {
    const overlayColors = new Float32Array([1, 0, 0, 0.5]);

    expect(buildEngineOverlayMessage(overlayColors, "moisture")).toEqual({
      type: "UPDATE_OVERLAY",
      overlayColors,
      overlayLayerId: "moisture",
    });
  });

  it("projects active-player visibility and selection into a bootstrap", () => {
    const gameState = buildGameState();
    const visibility = buildEngineVisibilitySnapshot(
      { "0,0": TILE },
      { "0,0": "fog_of_war" },
    );
    const selection = { selectedUnitId: UNIT.unit_id, selectedHexId: "0,0" };
    const message = buildEngineBootstrapMessage({
      width: 1,
      height: 1,
      mapData: { "0,0": TILE },
      gameState,
      visibility,
      selection,
    });

    expect(message.mapData["0,0"]?.visibility).toBe(1);
    expect(message.selection).toEqual(selection);
    expect(buildEngineVisibilitySnapshot({ "0,0": TILE }, {})).toEqual({ "0,0": 0 });
  });

  it("builds bounded unit, selection, and visibility delta plans", () => {
    expect(buildEngineUnitDeltaPlan([UNIT])).toEqual({
      kind: "delta",
      message: { type: "UPDATE_UNITS", units: [UNIT] },
    });
    expect(buildEngineUnitDeltaPlan(Array.from(
      { length: MAX_ENGINE_UNIT_DELTA_UNITS + 1 },
      (_, index) => ({ ...UNIT, unit_id: `unit-${index}` }),
    ))).toMatchObject({ kind: "bootstrap" });

    expect(buildEngineSelectionMessage({
      selectedUnitId: UNIT.unit_id,
      selectedHexId: "0,0",
    })).toEqual({
      type: "UPDATE_SELECTION",
      selectedUnitId: UNIT.unit_id,
      selectedHexId: "0,0",
    });

    expect(buildEngineVisibilityDeltaPlan(
      { "0,0": 2, "1,0": 2 },
      { "0,0": 1, "1,0": 2 },
    )).toEqual({
      kind: "delta",
      message: {
        type: "UPDATE_VISIBILITY",
        updates: [{ hexId: "0,0", visibility: 1 }],
      },
    });
    expect(buildEngineVisibilityDeltaPlan({ "0,0": 2 }, { "0,0": 2 })).toEqual({ kind: "none" });
    expect(buildEngineVisibilityDeltaPlan({ "0,0": 2 }, { "1,0": 2 })).toMatchObject({ kind: "bootstrap" });

    const previous = Object.fromEntries(Array.from(
      { length: MAX_ENGINE_VISIBILITY_DELTA_TILES + 1 },
      (_, index) => [`${index},0`, 2 as const],
    ));
    const next = Object.fromEntries(Object.keys(previous).map((hexId) => [hexId, 1 as const]));
    expect(buildEngineVisibilityDeltaPlan(previous, next)).toMatchObject({ kind: "bootstrap" });
  });

  it("fingerprints only structural fields that still require a bootstrap", () => {
    const gameState = buildGameState();
    const fingerprint = buildEngineSceneFingerprint(gameState);

    expect(buildEngineSceneFingerprint({
      ...gameState,
      units: [...gameState.units],
      cities: [...gameState.cities],
      players: [...gameState.players],
    })).toBe(fingerprint);

    expect(buildEngineSceneFingerprint({
      ...gameState,
      units: [{ ...UNIT, position: "1,0" }],
    })).toBe(fingerprint);

    expect(buildEngineSceneFingerprint({
      ...gameState,
      players: gameState.players.map((player, index) => (
        index === gameState.activePlayerIndex
          ? { ...player, visibility: { "0,0": "visible" } }
          : player
      )),
    })).toBe(fingerprint);

    expect(buildEngineSceneFingerprint({
      ...gameState,
      activePlayerIndex: 1,
    })).not.toBe(fingerprint);
  });

  it("fingerprints authoritative map changes but ignores delta-owned fields", () => {
    const baseline = buildEngineMapFingerprint({ "0,0": TILE });

    expect(buildEngineMapFingerprint({
      "0,0": { ...TILE, unitIds: ["unit-2"], visibility: 1 },
    })).toBe(baseline);
    expect(buildEngineMapFingerprint({
      "0,0": {
        ...TILE,
        ownerId: "player-1",
        improvement: "farm",
        yields: { ...TILE.yields, matter: 3 },
      },
    })).not.toBe(baseline);
    expect(buildEngineMapFingerprint({
      "0,0": { ...TILE, cityId: "capital" },
    })).not.toBe(baseline);
  });
});
