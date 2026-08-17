import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CityDetailPanel } from "./CityDetailPanel";
import { useGameStore } from "@/store/useGameStore";

const liveDispatch = useGameStore.getState().dispatch;

function foundTestCity(): string {
  const settler = useGameStore.getState().state.units.find(
    (unit) => unit.owner_id === "p1" && unit.type_id === "SETTLER",
  );
  expect(settler).toBeDefined();
  if (!settler) throw new Error("Expected Player 1 settler.");

  act(() => {
    useGameStore.getState().selectUnit(settler.unit_id);
    useGameStore.getState().dispatch({
      type: "FOUND_CITY",
      unit_id: settler.unit_id,
      city_name: "Test Capital",
    });
  });

  const city = useGameStore.getState().state.cities[0];
  expect(city).toBeDefined();
  if (!city) throw new Error("Expected founded test city.");
  return city.city_id;
}

function getTileButton(hexId: string): HTMLButtonElement {
  const tile = useGameStore.getState().state.map[hexId];
  expect(tile).toBeDefined();
  if (!tile) throw new Error(`Expected tile ${hexId}.`);

  const button = screen.getByText(`${hexId} · ${tile.baseTerrain}`).closest("button");
  expect(button).not.toBeNull();
  if (!button) throw new Error(`Expected worked-tile button for ${hexId}.`);
  return button;
}

describe("CityDetailPanel", () => {
  beforeEach(() => {
    act(() => {
      useGameStore.setState({ dispatch: liveDispatch });
      useGameStore.getState().resetGame({ mapSize: 16, seed: 8_080 });
    });
  });

  it("renders all six yields from the live selected city", () => {
    const cityId = foundTestCity();
    const current = useGameStore.getState().state;
    const city = current.cities.find((candidate) => candidate.city_id === cityId);
    expect(city).toBeDefined();
    if (!city) throw new Error("Expected founded test city.");

    act(() => {
      useGameStore.setState({
        state: {
          ...current,
          map: {
            ...current.map,
            [city.position]: {
              ...current.map[city.position],
              yields: {
                food: 3,
                production: 5,
                gold: 7,
                science: 11,
                culture: 13,
                faith: 17,
              },
            },
          },
        },
      });
    });

    render(<CityDetailPanel />);

    for (const [label, value] of [
      ["Food", 3],
      ["Production", 5],
      ["Gold", 7],
      ["Science", 11],
      ["Culture", 13],
      ["Faith", 17],
    ] as const) {
      expect(screen.getByText(label, { selector: "p" }).parentElement).toHaveTextContent(
        `${value}/turn`,
      );
    }
  });

  it("dispatches SET_WORKED_TILES and disables over-population choices", () => {
    const cityId = foundTestCity();
    const store = useGameStore.getState();
    const city = store.state.cities.find((candidate) => candidate.city_id === cityId);
    expect(city).toBeDefined();
    if (!city) throw new Error("Expected founded test city.");

    const individuallyValidTiles = city.territory
      .filter((hexId) => hexId !== city.position)
      .filter((hexId) => store.canDispatch({
        type: "SET_WORKED_TILES",
        cityId,
        workedTileIds: [hexId],
      }).valid);
    expect(individuallyValidTiles.length).toBeGreaterThanOrEqual(2);
    const [workedHexId, blockedHexId] = individuallyValidTiles;
    if (!workedHexId || !blockedHexId) {
      throw new Error("Expected two individually workable territory tiles.");
    }

    const dispatch = vi.fn(liveDispatch);
    act(() => useGameStore.setState({ dispatch }));
    render(<CityDetailPanel />);

    fireEvent.click(getTileButton(workedHexId));

    expect(dispatch).toHaveBeenCalledWith({
      type: "SET_WORKED_TILES",
      cityId,
      workedTileIds: [workedHexId],
    });
    expect(
      useGameStore.getState().state.cities.find((candidate) => candidate.city_id === cityId)
        ?.workedTileIds,
    ).toEqual([workedHexId]);

    const blockedButton = getTileButton(blockedHexId);
    expect(blockedButton).toBeDisabled();
    expect(blockedButton.getAttribute("title")).toMatch(/population/i);
  });

  it("shows the pack-derived Farm bonus in a tile's effective yields", () => {
    const cityId = foundTestCity();
    const current = useGameStore.getState().state;
    const city = current.cities.find((candidate) => candidate.city_id === cityId);
    expect(city).toBeDefined();
    if (!city) throw new Error("Expected founded test city.");

    const farmHexId = city.territory.find((hexId) => hexId !== city.position);
    expect(farmHexId).toBeDefined();
    if (!farmHexId) throw new Error("Expected a farmable territory tile.");

    act(() => {
      useGameStore.setState({
        state: {
          ...current,
          map: {
            ...current.map,
            [farmHexId]: {
              ...current.map[farmHexId],
              yields: {
                food: 2,
                production: 0,
                gold: 0,
                science: 0,
                culture: 0,
                faith: 0,
              },
              improvement: "farm",
            },
          },
        },
      });
    });

    render(<CityDetailPanel />);

    expect(getTileButton(farmHexId)).toHaveTextContent(
      "3F · 0P · 0G · 0S · 0C · 0Faith",
    );
  });
});
