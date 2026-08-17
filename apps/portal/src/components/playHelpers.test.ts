import { act } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import {
  computeCultureYield,
  computeProductionTurnsRemaining,
  computeScienceYield,
  type GameSnapshot,
} from "./playHelpers";
import { useGameStore } from "@/store/useGameStore";

function foundTestState(): GameSnapshot {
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

  return useGameStore.getState().state;
}

describe("playHelpers city yields", () => {
  beforeEach(() => {
    act(() => {
      useGameStore.getState().resetGame({ mapSize: 16, seed: 8_080 });
    });
  });

  it("keeps worked Science and Culture independent and ignores unworked territory", () => {
    const current = foundTestState();
    const city = current.cities[0];
    expect(city).toBeDefined();
    if (!city) throw new Error("Expected founded test city.");

    const [workedHexId, unworkedHexId] = city.territory.filter(
      (hexId) => hexId !== city.position,
    );
    expect(workedHexId).toBeDefined();
    expect(unworkedHexId).toBeDefined();
    if (!workedHexId || !unworkedHexId) {
      throw new Error("Expected worked and unworked territory tiles.");
    }

    const snapshot: GameSnapshot = {
      ...current,
      cities: current.cities.map((candidate) =>
        candidate.city_id === city.city_id
          ? { ...candidate, workedTileIds: [workedHexId] }
          : candidate,
      ),
      map: {
        ...current.map,
        [city.position]: {
          ...current.map[city.position],
          yields: {
            food: 0,
            production: 0,
            gold: 0,
            science: 2,
            culture: 3,
            faith: 0,
          },
        },
        [workedHexId]: {
          ...current.map[workedHexId],
          yields: {
            food: 0,
            production: 0,
            gold: 0,
            science: 5,
            culture: 17,
            faith: 0,
          },
        },
        [unworkedHexId]: {
          ...current.map[unworkedHexId],
          yields: {
            food: 0,
            production: 0,
            gold: 0,
            science: 101,
            culture: 103,
            faith: 0,
          },
        },
      },
    };

    expect(computeScienceYield(snapshot, city.owner_id)).toBe(7);
    expect(computeCultureYield(snapshot, city.owner_id)).toBe(20);
  });

  it("includes retained Production overflow in the current queue ETA", () => {
    const current = foundTestState();
    const city = current.cities[0];
    expect(city).toBeDefined();
    if (!city) throw new Error("Expected founded test city.");

    const snapshot: GameSnapshot = {
      ...current,
      cities: current.cities.map((candidate) =>
        candidate.city_id === city.city_id
          ? {
              ...candidate,
              workedTileIds: [],
              productionOverflow: 3,
              production_queue: [
                {
                  type_id: "BUILDING_GRANARY",
                  kind: "building",
                  progress_points: 2,
                  cost: 10,
                },
              ],
            }
          : candidate,
      ),
      map: {
        ...current.map,
        [city.position]: {
          ...current.map[city.position],
          yields: {
            food: 2,
            production: 2,
            gold: 0,
            science: 0,
            culture: 0,
            faith: 0,
          },
        },
      },
    };
    const queuedCity = snapshot.cities.find(
      (candidate) => candidate.city_id === city.city_id,
    );
    expect(queuedCity).toBeDefined();
    if (!queuedCity) throw new Error("Expected queued test city.");

    expect(computeProductionTurnsRemaining(snapshot, queuedCity)).toBe(3);
  });
});
