import { describe, expect, it } from "vitest";
import {
  buildAuthoritativeGameSnapshot,
  createPlayGameSetup,
  resolveGameHexPick,
  useGameStore,
} from "./useGameStore";

describe("authoritative play game setup", () => {
  it("bootstraps state and analysis from one non-square world snapshot", () => {
    const setup = createPlayGameSetup({
      mapType: "continents",
      mapSize: 16,
      seed: 4_242,
    });

    expect(setup.worldSnapshot.width).toBe(26);
    expect(setup.worldSnapshot.height).toBe(16);
    expect(setup.state.mapSize).toEqual({ width: 26, height: 16 });
    expect(setup.state.worldgen).toEqual(setup.worldSnapshot.worldgen);
    expect(Object.keys(setup.state.map)).toEqual(
      Object.keys(setup.worldSnapshot.map),
    );

    const firstHexId = Object.keys(setup.state.map)[0];
    expect(firstHexId).toBeDefined();
    if (!firstHexId) return;
    expect(setup.state.map[firstHexId]).toMatchObject({
      baseTerrain: setup.worldSnapshot.map[firstHexId]?.baseTerrain,
      relief: setup.worldSnapshot.map[firstHexId]?.relief,
      feature: setup.worldSnapshot.map[firstHexId]?.feature,
      resource: setup.worldSnapshot.map[firstHexId]?.resource,
    });
    expect(setup.state.map).not.toBe(setup.worldSnapshot.map);
  });

  it("projects the current game map instead of the retained baseline map", () => {
    const setup = createPlayGameSetup({ mapSize: 16, seed: 9_001 });
    const changedHexId = Object.keys(setup.state.map)[0];
    expect(changedHexId).toBeDefined();
    if (!changedHexId) return;

    const changedState = {
      ...setup.state,
      map: {
        ...setup.state.map,
        [changedHexId]: {
          ...setup.state.map[changedHexId]!,
          ownerId: "p1",
          improvement: "farm" as const,
        },
      },
    };
    const projected = buildAuthoritativeGameSnapshot(
      changedState,
      setup.worldSnapshot,
    );

    expect(projected.map).toBe(changedState.map);
    expect(projected.map[changedHexId]).toMatchObject({
      ownerId: "p1",
      improvement: "farm",
    });
    expect(setup.worldSnapshot.map[changedHexId]).not.toMatchObject({
      ownerId: "p1",
      improvement: "farm",
    });
  });

  it("rejects retained analysis from a different world topology", () => {
    const setup = createPlayGameSetup({ mapSize: 16, seed: 123 });

    expect(() => buildAuthoritativeGameSnapshot(
      {
        ...setup.state,
        mapSize: { width: setup.state.mapSize.width + 1, height: setup.state.mapSize.height },
      },
      setup.worldSnapshot,
    )).toThrow(/does not match the authoritative GameState map topology/);
  });
});

describe("gameplay hex picking", () => {
  it("selects an active-player unit from its rendered hex", () => {
    const { state } = createPlayGameSetup({ mapSize: 16, seed: 301 });
    const friendlyUnit = state.units.find((unit) => unit.owner_id === "p1");
    expect(friendlyUnit).toBeDefined();
    if (!friendlyUnit) return;

    expect(resolveGameHexPick(
      state,
      { selectedUnitId: null, selectedHexId: null },
      friendlyUnit.position,
    )).toEqual({
      selectedUnitId: friendlyUnit.unit_id,
      selectedHexId: friendlyUnit.position,
    });
  });

  it("cycles a friendly stack in stable layer order", () => {
    const { state } = createPlayGameSetup({ mapSize: 16, seed: 302 });
    const military = state.units.find(
      (unit) => unit.owner_id === "p1" && unit.unit_layer === "MILITARY",
    );
    const civilian = state.units.find(
      (unit) => unit.owner_id === "p1" && unit.unit_layer === "CIVILIAN",
    );
    expect(military).toBeDefined();
    expect(civilian).toBeDefined();
    if (!military || !civilian) return;

    const stackedState = {
      ...state,
      units: state.units.map((unit) => (
        unit.unit_id === civilian.unit_id
          ? { ...unit, position: military.position }
          : unit
      )),
    };

    expect(resolveGameHexPick(
      stackedState,
      {
        selectedUnitId: military.unit_id,
        selectedHexId: military.position,
      },
      military.position,
    )).toEqual({
      selectedUnitId: civilian.unit_id,
      selectedHexId: military.position,
    });
  });

  it("keeps an active unit selected when an enemy target hex is picked", () => {
    const { state } = createPlayGameSetup({ mapSize: 16, seed: 303 });
    const friendlyUnit = state.units.find((unit) => unit.owner_id === "p1");
    const enemyUnit = state.units.find((unit) => unit.owner_id === "p2");
    expect(friendlyUnit).toBeDefined();
    expect(enemyUnit).toBeDefined();
    if (!friendlyUnit || !enemyUnit) return;

    expect(resolveGameHexPick(
      state,
      {
        selectedUnitId: friendlyUnit.unit_id,
        selectedHexId: friendlyUnit.position,
      },
      enemyUnit.position,
    )).toEqual({
      selectedUnitId: friendlyUnit.unit_id,
      selectedHexId: enemyUnit.position,
    });
  });

  it("inspects enemies, clears on empty or city tiles, and ignores invalid hexes", () => {
    const { state } = createPlayGameSetup({ mapSize: 16, seed: 304 });
    const enemyUnit = state.units.find((unit) => unit.owner_id === "p2");
    const emptyHexId = Object.keys(state.map).find(
      (hexId) => !state.units.some((unit) => unit.position === hexId),
    );
    expect(enemyUnit).toBeDefined();
    expect(emptyHexId).toBeDefined();
    if (!enemyUnit || !emptyHexId) return;

    const enemySelection = resolveGameHexPick(
      state,
      { selectedUnitId: null, selectedHexId: null },
      enemyUnit.position,
    );
    expect(enemySelection).toEqual({
      selectedUnitId: enemyUnit.unit_id,
      selectedHexId: enemyUnit.position,
    });

    const cityState = {
      ...state,
      map: {
        ...state.map,
        [emptyHexId]: { ...state.map[emptyHexId]!, cityId: "city-test" },
      },
    };
    expect(resolveGameHexPick(cityState, enemySelection, emptyHexId)).toEqual({
      selectedUnitId: null,
      selectedHexId: emptyHexId,
    });
    expect(resolveGameHexPick(
      state,
      enemySelection,
      "999,999",
    )).toBe(enemySelection);
  });
});

describe("deterministic portal game sessions", () => {
  it("records live commands and restores the exact non-square game", () => {
    useGameStore.getState().resetGame({ mapSize: 16, seed: 8_080 });
    const settler = useGameStore.getState().state.units.find(
      (unit) => unit.owner_id === "p1" && unit.type_id === "SETTLER",
    );
    expect(settler).toBeDefined();
    if (!settler) return;

    useGameStore.getState().dispatch({
      type: "SET_RESEARCH",
      tree: "science",
      nodeId: "MINING",
    });
    useGameStore.getState().dispatch({
      type: "FOUND_CITY",
      unit_id: settler.unit_id,
      city_name: "Replay Capital",
    });
    const savedState = useGameStore.getState().state;
    const savedHash = useGameStore.getState().session.stateHash;
    const serialized = useGameStore.getState().saveGame();

    expect(useGameStore.getState().session.commands).toHaveLength(2);
    expect(useGameStore.getState().session.initial.mapDimensions).toEqual({
      width: 26,
      height: 16,
    });
    expect(serialized).not.toContain('"state":');

    useGameStore.getState().selectUnit(
      useGameStore.getState().state.units[0]?.unit_id ?? null,
    );
    useGameStore.getState().dispatch({ type: "END_TURN" });
    expect(useGameStore.getState().session.stateHash).not.toBe(savedHash);

    expect(useGameStore.getState().restoreGame(serialized)).toEqual({ ok: true });
    const restored = useGameStore.getState();
    expect(restored.session.stateHash).toBe(savedHash);
    expect(restored.state).toEqual(savedState);
    expect(restored.state.mapSize).toEqual({ width: 26, height: 16 });
    expect(restored.worldSnapshot.width).toBe(26);
    expect(restored.worldSnapshot.height).toBe(16);
    expect(restored.selectedUnitId).toBeNull();
    expect(restored.selectedHexId).toBeNull();
  });

  it("leaves the live game unchanged when restore validation fails", () => {
    useGameStore.getState().resetGame({ mapSize: 16, seed: 9_090 });
    useGameStore.getState().dispatch({ type: "END_TURN" });
    const stateBefore = useGameStore.getState().state;
    const sessionBefore = useGameStore.getState().session;

    const result = useGameStore.getState().restoreGame("not-json");

    expect(result.ok).toBe(false);
    expect(useGameStore.getState().state).toBe(stateBefore);
    expect(useGameStore.getState().session).toBe(sessionBefore);
  });
});
