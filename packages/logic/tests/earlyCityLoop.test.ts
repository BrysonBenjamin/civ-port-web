import { beforeEach, describe, expect, it } from "vitest";
import { compileOfficialMinimalRuleset } from "@civ/content";
import {
  computeCityYields,
  getAction,
  setupEventBus,
} from "../src";
import type { City, Command, GameState, HexId } from "../src/types";
import {
  createGameSave,
  createGameSession,
  dispatchGameSession,
  restoreGameSession,
  serializeGameSave,
  type GameSession,
} from "../src/session";

function requireCity(state: GameState): City {
  const city = state.cities.find((candidate) => candidate.owner_id === "p1");
  if (!city) throw new Error("Expected Player 1 to own a city.");
  return city;
}

function dispatchValid(session: GameSession, command: Command): GameSession {
  if (command.type !== "END_TURN") {
    const validation = getAction(command.type)?.validate(session.state, command);
    expect(validation, `Missing action for ${command.type}`).toBeDefined();
    expect(validation?.valid, validation?.valid === false ? validation.reason : undefined).toBe(true);
  }
  return dispatchGameSession(session, command);
}

function advanceRound(session: GameSession): GameSession {
  let next = session;
  do {
    next = dispatchGameSession(next, { type: "END_TURN" });
  } while (next.state.activePlayerIndex !== 0);
  return next;
}

function tileScore(state: GameState, hexId: HexId): number {
  const tile = state.map[hexId];
  const improvementType = typeof tile?.improvement === "string"
    ? tile.improvement
    : tile?.improvement?.type;
  const improvementYields = improvementType
    ? state.runtimeContent?.improvements[improvementType]?.yieldChanges
    : undefined;
  return (
    (tile?.yields.food ?? 0)
    + (improvementYields?.food ?? 0)
    + (tile?.yields.production ?? 0)
  );
}

function bestWorkedTiles(
  state: GameState,
  city: City,
  requiredHexId?: HexId,
): readonly HexId[] {
  const sorted = city.territory
    .filter((hexId) => hexId !== city.position && hexId !== requiredHexId)
    .sort((left, right) => {
      const leftYields = state.map[left]?.yields;
      const rightYields = state.map[right]?.yields;
      return (
        (rightYields?.production ?? 0) - (leftYields?.production ?? 0)
        || tileScore(state, right) - tileScore(state, left)
        || left.localeCompare(right)
      );
    });
  let result: HexId[] = requiredHexId ? [requiredHexId] : [];

  for (const hexId of sorted) {
    if (result.length >= city.population) break;
    const candidate = [...result, hexId];
    const command: Command = {
      type: "SET_WORKED_TILES",
      cityId: city.city_id,
      workedTileIds: candidate,
    };
    if (getAction(command.type)?.validate(state, command).valid === true) {
      result = candidate;
    }
  }
  return result;
}

describe("Wave 3 pack-backed early-city loop", () => {
  beforeEach(() => setupEventBus());

  it("works a Farm, completes a Granary, grows under Housing, and replays exactly", () => {
    const rules = compileOfficialMinimalRuleset("GATHERING_STORM");
    let session = createGameSession({
      rules,
      worldgen: { mapType: "continents", seed: 1, mapSize: 12 },
    });

    const settler = session.state.units.find(
      (unit) => unit.owner_id === "p1" && unit.type_id === "SETTLER",
    );
    expect(settler).toBeDefined();
    session = dispatchValid(session, {
      type: "FOUND_CITY",
      unit_id: settler!.unit_id,
      city_name: "Replayton",
    });

    let city = requireCity(session.state);
    const farmHex = city.territory
      .filter((hexId) => hexId !== city.position)
      .sort((left, right) => tileScore(session.state, right) - tileScore(session.state, left))
      .find((hexId) => {
        const command: Command = {
          type: "BUILD_IMPROVEMENT",
          hex_id: hexId,
          improvement_type: "farm",
        };
        return getAction(command.type)?.validate(session.state, command).valid === true;
      });
    expect(farmHex, "Seeded city needs one legal adjacent Farm plot").toBeDefined();

    session = dispatchValid(session, {
      type: "SET_WORKED_TILES",
      cityId: city.city_id,
      workedTileIds: [farmHex!],
    });
    city = requireCity(session.state);
    const beforeFarm = computeCityYields(session.state, city);
    const baseTileYields = session.state.map[farmHex!].yields;
    expect(beforeFarm.production).toBeGreaterThanOrEqual(1);

    session = dispatchValid(session, {
      type: "BUILD_IMPROVEMENT",
      hex_id: farmHex!,
      improvement_type: "farm",
    });
    city = requireCity(session.state);
    const afterFarm = computeCityYields(session.state, city);

    expect(session.state.map[farmHex!].yields).toEqual(baseTileYields);
    expect(afterFarm.food).toBe(beforeFarm.food + 1);
    expect(afterFarm.production).toBe(beforeFarm.production);
    expect(Object.keys(afterFarm).sort()).toEqual(
      ["culture", "faith", "food", "gold", "production", "science"].sort(),
    );

    session = dispatchValid(session, {
      type: "QUEUE_PRODUCTION",
      cityId: city.city_id,
      item: { type_id: "BUILDING_GRANARY", kind: "building" },
    });

    let rounds = 0;
    while (!requireCity(session.state).buildings.includes("BUILDING_GRANARY") && rounds < 80) {
      city = requireCity(session.state);
      const nextWorked = bestWorkedTiles(session.state, city, farmHex!);
      if (nextWorked.join("|") !== (city.workedTileIds ?? []).join("|")) {
        session = dispatchValid(session, {
          type: "SET_WORKED_TILES",
          cityId: city.city_id,
          workedTileIds: nextWorked,
        });
      }
      session = advanceRound(session);
      rounds += 1;
    }
    city = requireCity(session.state);
    expect(
      rounds,
      JSON.stringify({ city, yields: computeCityYields(session.state, city) }),
    ).toBeLessThan(80);
    expect(city.buildings).toContain("BUILDING_GRANARY");
    expect(city.housing).toBe(7);
    expect(computeCityYields(session.state, city).food).toBeGreaterThan(afterFarm.food);

    const populationAtGranary = city.population;
    session = dispatchValid(session, {
      type: "SET_WORKED_TILES",
      cityId: city.city_id,
      workedTileIds: bestWorkedTiles(session.state, city, farmHex!),
    });

    rounds = 0;
    while (requireCity(session.state).population <= populationAtGranary && rounds < 80) {
      session = advanceRound(session);
      rounds += 1;
    }
    city = requireCity(session.state);
    expect(rounds).toBeLessThan(80);
    expect(city.population).toBeGreaterThan(populationAtGranary);
    expect(city.foodAccumulated).toBeGreaterThanOrEqual(0);

    const serialized = serializeGameSave(createGameSave(session));
    const restored = restoreGameSession(serialized, rules);
    expect(restored.stateHash).toBe(session.stateHash);
    expect(restored.state).toEqual(session.state);
    expect(restored.state.runtimeContent).toEqual(session.state.runtimeContent);
  });
});
