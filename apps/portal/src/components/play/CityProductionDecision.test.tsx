import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { CityDetailPanel } from "@/components/CityDetailPanel";
import { useGameStore } from "@/store/useGameStore";
import { buildProductionChoices } from "./ProductionChoicePanel";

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

describe("city production decisions", () => {
  beforeEach(() => {
    act(() => {
      useGameStore.getState().resetGame({ mapSize: 16, seed: 8_080 });
    });
  });

  it("uses the bound pack building catalog without leaking legacy buildings", () => {
    const runtimeContent = useGameStore.getState().state.runtimeContent;
    expect(runtimeContent).toBeDefined();
    if (!runtimeContent) throw new Error("Expected bound runtime content.");

    const legacyBuildingIds = new Set(
      buildProductionChoices()
        .filter((choice) => choice.kind === "building")
        .map((choice) => choice.typeId),
    );
    const boundBuildingIds = buildProductionChoices(runtimeContent)
      .filter((choice) => choice.kind === "building")
      .map((choice) => choice.typeId);

    expect(boundBuildingIds).toEqual(["BUILDING_GRANARY"]);
    expect(boundBuildingIds.filter((typeId) => legacyBuildingIds.has(typeId))).toEqual([]);
  });

  it("queues catalog-backed units and pack buildings through live commands", () => {
    const cityId = foundTestCity();
    render(<CityDetailPanel />);

    fireEvent.click(screen.getByRole("button", { name: "Choose Production" }));
    expect(screen.getByTestId("production-choice-panel")).toBeInTheDocument();

    const search = screen.getByPlaceholderText("Search units and buildings");
    fireEvent.change(search, { target: { value: "Warrior" } });
    fireEvent.click(screen.getByRole("button", { name: "Queue Warrior" }));

    let city = useGameStore.getState().state.cities.find(
      (candidate) => candidate.city_id === cityId,
    );
    expect(city?.production_queue).toEqual([
      {
        type_id: "WARRIOR",
        kind: "unit",
        progress_points: 0,
        cost: 40,
      },
    ]);

    const warriorChoice = screen.getByText("Warrior").closest("article");
    expect(warriorChoice).not.toBeNull();
    if (warriorChoice) {
      expect(within(warriorChoice).getByRole("button", { name: "Unavailable" })).toBeDisabled();
    }

    fireEvent.change(search, { target: { value: "Granary" } });
    fireEvent.click(screen.getByRole("button", { name: "Queue Granary" }));

    city = useGameStore.getState().state.cities.find(
      (candidate) => candidate.city_id === cityId,
    );
    expect(city?.production_queue.map((item) => item.type_id)).toEqual([
      "WARRIOR",
      "BUILDING_GRANARY",
    ]);
    expect(screen.getByText("2. BUILDING_GRANARY")).toBeInTheDocument();
  });

  it("hides production controls for a city outside the active turn owner", () => {
    foundTestCity();
    act(() => useGameStore.getState().dispatch({ type: "END_TURN" }));

    render(<CityDetailPanel />);

    expect(screen.queryByRole("button", { name: "Choose Production" })).not.toBeInTheDocument();
    expect(
      screen.getByText("Production can only be managed for the active player's cities."),
    ).toBeInTheDocument();
  });
});
