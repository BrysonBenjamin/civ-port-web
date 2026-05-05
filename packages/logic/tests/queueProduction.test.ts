import { describe, expect, it } from "vitest";
import { QueueProductionAction } from "../src/actions/handlers/queueProduction";
import { runProductionSystem } from "../src/systems/economy/productionSystem";
import { produceNextState } from "../src/state/store";
import type {
  City,
  District,
  GameState,
  Player,
  ProductionQueueItem,
  QueueProductionCommand,
  Tile,
} from "../src/types";

function makePlayer(id: string): Player {
  return {
    player_id: id,
    name: id,
    color: "#000",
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

function makeTile(
  hexId: string,
  matter: number,
  cityId: string | null = null,
): Tile {
  const [q, r] = hexId.split(",").map(Number);

  return {
    hex_id: hexId,
    coord: { q, r },
    baseTerrain: "plains",
    feature: "none",
    yields: { matter, energy: 0, data: 0, credits: 0 },
    ownerId: "p1",
    improvement: null,
    unitIds: [],
    cityId,
  };
}

function makeCity(
  ownerId: string,
  queue: readonly ProductionQueueItem[] = [],
  buildings: readonly string[] = [],
): City {
  return {
    city_id: "city-1",
    owner_id: ownerId,
    name: "Alpha",
    position: "0,0",
    population: 1,
    housing: 5,
    production_queue: [...queue],
    territory: ["0,0", "1,0"],
    buildings: [...buildings],
    districtIds: ["city-1:CITY_CENTER:0,0"],
  };
}

function makeState(overrides: Partial<GameState> = {}): GameState {
  const cityCenter: District = {
    district_id: "city-1:CITY_CENTER:0,0",
    city_id: "city-1",
    type: "CITY_CENTER",
    hex_id: "0,0",
  };

  return {
    turn: 1,
    activePlayerIndex: 0,
    phase: "playing",
    era: "ANCIENT",
    players: [makePlayer("p1")],
    religions: {},
    map: {
      "0,0": makeTile("0,0", 3, "city-1"),
      "1,0": makeTile("1,0", 2),
    },
    units: [],
    cities: [makeCity("p1")],
    districts: [cityCenter],
    unitSlots: {},
    mapSize: { width: 4, height: 4 },
    actionHistory: [],
    globalModifiers: {},
    activeModifiers: [],
    log: [],
    randomSeed: 7,
    ...overrides,
  };
}

describe("QUEUE_PRODUCTION action", () => {
  it("queues a building using the registry-driven store path", () => {
    const state = makeState();
    const command: QueueProductionCommand = {
      type: "QUEUE_PRODUCTION",
      cityId: "city-1",
      item: { kind: "building", type_id: "BUILDING_FACTORY" },
    };

    const next = produceNextState(state, command);
    const city = next.cities[0];

    expect(city.production_queue).toEqual([
      {
        type_id: "BUILDING_FACTORY",
        kind: "building",
        progress_points: 0,
        cost: 390,
      },
    ]);
    expect(next.log.at(-1)).toMatch(/queued BUILDING_FACTORY/i);
  });

  it("rejects an unknown city", () => {
    const state = makeState();
    const command: QueueProductionCommand = {
      type: "QUEUE_PRODUCTION",
      cityId: "missing-city",
      item: { kind: "building", type_id: "BUILDING_FACTORY" },
    };

    const result = QueueProductionAction.validate(state, command);
    expect(result.valid).toBe(false);
    expect((result as { valid: false; reason: string }).reason).toMatch(/not found/i);
  });

  it("rejects a duplicate item already in the queue", () => {
    const state = makeState({
      cities: [
        makeCity("p1", [
          {
            type_id: "BUILDING_FACTORY",
            kind: "building",
            progress_points: 25,
            cost: 390,
          },
        ]),
      ],
    });

    const command: QueueProductionCommand = {
      type: "QUEUE_PRODUCTION",
      cityId: "city-1",
      item: { kind: "building", type_id: "BUILDING_FACTORY" },
    };

    const result = QueueProductionAction.validate(state, command);
    expect(result.valid).toBe(false);
    expect((result as { valid: false; reason: string }).reason).toMatch(/already queued/i);
  });
});

describe("runProductionSystem queue progression", () => {
  it("advances the queue head by the city's matter yield each turn", () => {
    const state = makeState({
      cities: [
        makeCity("p1", [
          {
            type_id: "BUILDING_FACTORY",
            kind: "building",
            progress_points: 0,
            cost: 10,
          },
        ]),
      ],
    });

    const next = runProductionSystem(state);
    expect(next.cities[0].production_queue[0].progress_points).toBe(5);
  });

  it("completes buildings and adds them to the city", () => {
    const state = makeState({
      cities: [
        makeCity("p1", [
          {
            type_id: "BUILDING_FACTORY",
            kind: "building",
            progress_points: 0,
            cost: 5,
          },
        ]),
      ],
    });

    const next = runProductionSystem(state);
    expect(next.cities[0].production_queue).toHaveLength(0);
    expect(next.cities[0].buildings).toContain("BUILDING_FACTORY");
    expect(next.log.at(-1)).toMatch(/completed BUILDING_FACTORY/i);
  });
});
