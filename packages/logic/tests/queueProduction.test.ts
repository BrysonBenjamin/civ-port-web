import { describe, expect, it } from "vitest";
import { compileOfficialMinimalRuleset } from "@civ/content";
import { QueueProductionAction } from "../src/actions/handlers/queueProduction";
import { resolvePackBootstrapBinding } from "../src/rules/runtimeBinding";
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
    treasury: { gold: 0, faith: 0 },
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
  production: number,
  cityId: string | null = null,
): Tile {
  const [q, r] = hexId.split(",").map(Number);

  return {
    hex_id: hexId,
    coord: { q, r },
    baseTerrain: "plains",
    feature: "none",
    yields: {
      food: 0,
      production,
      gold: 0,
      science: 0,
      culture: 0,
      faith: 0,
    },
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
    workedTileIds: ["1,0"],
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

  it("normalizes a catalog-prefixed unit ID to the runtime unit ID", () => {
    const state = makeState();
    const command: QueueProductionCommand = {
      type: "QUEUE_PRODUCTION",
      cityId: "city-1",
      item: { kind: "unit", type_id: "UNIT_WARRIOR" },
    };

    const next = produceNextState(state, command);
    expect(next.cities[0].production_queue).toEqual([
      {
        type_id: "WARRIOR",
        kind: "unit",
        progress_points: 0,
        cost: 40,
      },
    ]);
  });

  it("queues Granary from bound runtime content at its pack production cost", () => {
    const runtimeContent = resolvePackBootstrapBinding(
      compileOfficialMinimalRuleset("STANDARD"),
    ).runtimeContent;
    const state = makeState({ runtimeContent });
    const command: QueueProductionCommand = {
      type: "QUEUE_PRODUCTION",
      cityId: "city-1",
      item: { kind: "building", type_id: "BUILDING_GRANARY" },
    };

    const next = produceNextState(state, command);
    expect(next.cities[0].production_queue).toEqual([
      {
        type_id: "BUILDING_GRANARY",
        kind: "building",
        progress_points: 0,
        cost: 65,
      },
    ]);
  });

  it("does not fall back to legacy building blueprints for a bound state", () => {
    const runtimeContent = resolvePackBootstrapBinding(
      compileOfficialMinimalRuleset("STANDARD"),
    ).runtimeContent;
    const state = makeState({ runtimeContent });
    const result = QueueProductionAction.validate(state, {
      type: "QUEUE_PRODUCTION",
      cityId: "city-1",
      item: { kind: "building", type_id: "BUILDING_FACTORY" },
    });

    expect(result.valid).toBe(false);
    expect((result as { valid: false; reason: string }).reason).toMatch(/unknown/i);
  });

  it("requires the Granary's bound City Center district", () => {
    const runtimeContent = resolvePackBootstrapBinding(
      compileOfficialMinimalRuleset("STANDARD"),
    ).runtimeContent;
    const state = makeState({ runtimeContent, districts: [] });
    const result = QueueProductionAction.validate(state, {
      type: "QUEUE_PRODUCTION",
      cityId: "city-1",
      item: { kind: "building", type_id: "BUILDING_GRANARY" },
    });

    expect(result.valid).toBe(false);
    expect((result as { valid: false; reason: string }).reason).toMatch(
      /DISTRICT_CITY_CENTER/,
    );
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

describe("runProductionSystem — unit spawning", () => {
  it("spawns a WARRIOR when the unit queue item completes", () => {
    const state = makeState({
      cities: [
        makeCity("p1", [
          { type_id: "WARRIOR", kind: "unit", progress_points: 0, cost: 5 },
        ]),
      ],
    });

    const next = runProductionSystem(state);

    // Queue should be cleared
    expect(next.cities[0].production_queue).toHaveLength(0);

    // A unit should have been spawned
    expect(next.units).toHaveLength(1);
    const unit = next.units[0];
    expect(unit.type_id).toBe("WARRIOR");
    expect(unit.owner_id).toBe("p1");
    expect(unit.unit_layer).toBe("MILITARY");
    expect(unit.position).toBe("0,0"); // city position
    expect(unit.current_health).toBe(100);
    expect(unit.max_movement).toBe(2);
    expect(unit.movement_remaining).toBe(2);
    expect(unit.base_strength).toBe(20);
    expect(unit.experience_points).toBe(0);

    // Slot index updated
    expect(next.unitSlots["0,0"]?.military).toBe(unit.unit_id);

    // Tile unitIds updated
    expect(next.map["0,0"].unitIds).toContain(unit.unit_id);

    // Log entry
    const logEntry = next.log.find((l) => /spawned WARRIOR/i.test(l));
    expect(logEntry).toBeDefined();
  });

  it("spawns a SETTLER with CIVILIAN layer and charges absent", () => {
    const state = makeState({
      cities: [
        makeCity("p1", [
          { type_id: "SETTLER", kind: "unit", progress_points: 0, cost: 5 },
        ]),
      ],
    });

    const next = runProductionSystem(state);
    const unit = next.units[0];

    expect(unit.type_id).toBe("SETTLER");
    expect(unit.unit_layer).toBe("CIVILIAN");
    expect(next.unitSlots["0,0"]?.civilian).toBe(unit.unit_id);
    // SETTLER has no max_charges — charges field must be absent
    expect(unit.charges).toBeUndefined();
  });

  it("spawns a BUILDER with charges from template", () => {
    const state = makeState({
      cities: [
        makeCity("p1", [
          { type_id: "BUILDER", kind: "unit", progress_points: 0, cost: 5 },
        ]),
      ],
    });

    const next = runProductionSystem(state);
    const unit = next.units[0];

    expect(unit.type_id).toBe("BUILDER");
    expect(unit.charges).toBe(3); // BUILDER.max_charges = 3
  });

  it("derives a runtime template for a catalog unit outside the core template set", () => {
    const state = makeState({
      cities: [
        makeCity("p1", [
          { type_id: "SPEARMAN", kind: "unit", progress_points: 0, cost: 5 },
        ]),
      ],
    });

    const next = runProductionSystem(state);
    const unit = next.units[0];

    expect(unit.type_id).toBe("SPEARMAN");
    expect(unit.unit_layer).toBe("MILITARY");
    expect(unit.base_strength).toBe(25);
    expect(unit.max_movement).toBe(2);
    expect(unit.tags).toContain("combat_bonus_vs_cavalry");
  });

  it("unit ID is deterministic — unit-<type_id_lower>-<city_id>-t<turn>", () => {
    const state = makeState({
      cities: [
        makeCity("p1", [
          { type_id: "WARRIOR", kind: "unit", progress_points: 0, cost: 5 },
        ]),
      ],
    });

    const next = runProductionSystem(state);
    expect(next.units[0].unit_id).toBe("unit-warrior-city-1-t1");
  });

  it("places the unit on an adjacent tile when the city position slot is occupied", () => {
    // Pre-populate the military slot at "0,0" with an existing unit
    const existingUnit = {
      unit_id: "u-existing",
      owner_id: "p1",
      type_id: "WARRIOR",
      unit_layer: "MILITARY" as const,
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

    const state = makeState({
      units: [existingUnit],
      unitSlots: { "0,0": { military: "u-existing" } },
      map: {
        "0,0": makeTile("0,0", 3, "city-1"),
        "1,0": makeTile("1,0", 2),
      },
      cities: [
        makeCity("p1", [
          { type_id: "WARRIOR", kind: "unit", progress_points: 0, cost: 5 },
        ]),
      ],
    });

    const next = runProductionSystem(state);

    // Two units total — the existing one and the new one
    expect(next.units).toHaveLength(2);
    const newUnit = next.units.find((u) => u.unit_id !== "u-existing")!;

    // Should NOT be at "0,0" (occupied), should be at "1,0" (first neighbour in the map)
    expect(newUnit.position).not.toBe("0,0");
    expect(next.map["0,0"].unitIds).not.toContain(newUnit.unit_id);
    // It should have landed somewhere in the map
    expect(next.map[newUnit.position].unitIds).toContain(newUnit.unit_id);
  });

  it("retains a completed unit when no template exists for the type_id", () => {
    const state = makeState({
      cities: [
        makeCity("p1", [
          { type_id: "UNKNOWN_UNIT_XYZ", kind: "unit", progress_points: 0, cost: 5 },
        ]),
      ],
    });

    const next = runProductionSystem(state);
    // Legacy or migrated state cannot silently lose completed production.
    expect(next.cities[0].production_queue).toEqual([
      { type_id: "UNKNOWN_UNIT_XYZ", kind: "unit", progress_points: 5, cost: 5 },
    ]);
    expect(next.units).toHaveLength(0);
    const blockedLog = next.log.find((l) => /production remains blocked/i.test(l));
    expect(blockedLog).toBeDefined();
  });

  it("retains completed production until a matching spawn layer opens", () => {
    const cityGuard = {
      unit_id: "u-city-guard",
      owner_id: "p1",
      type_id: "WARRIOR",
      unit_layer: "MILITARY" as const,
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
    const adjacentGuard = { ...cityGuard, unit_id: "u-adjacent-guard", position: "1,0" };
    const blockedState = makeState({
      units: [cityGuard, adjacentGuard],
      unitSlots: {
        "0,0": { military: cityGuard.unit_id },
        "1,0": { military: adjacentGuard.unit_id },
      },
      map: {
        "0,0": { ...makeTile("0,0", 3, "city-1"), unitIds: [cityGuard.unit_id] },
        "1,0": { ...makeTile("1,0", 2), unitIds: [adjacentGuard.unit_id] },
      },
      cities: [
        makeCity("p1", [
          { type_id: "WARRIOR", kind: "unit", progress_points: 0, cost: 5 },
          { type_id: "BUILDING_FACTORY", kind: "building", progress_points: 0, cost: 390 },
        ]),
      ],
    });

    const blocked = runProductionSystem(blockedState);
    expect(blocked.units).toHaveLength(2);
    expect(blocked.cities[0].production_queue).toEqual([
      { type_id: "WARRIOR", kind: "unit", progress_points: 5, cost: 5 },
      { type_id: "BUILDING_FACTORY", kind: "building", progress_points: 0, cost: 390 },
    ]);
    expect(blocked.cities[0].productionOverflow ?? 0).toBe(0);
    expect(blocked.log.at(-1)).toMatch(/remains blocked/i);

    const stillBlocked = runProductionSystem(blocked);
    expect(stillBlocked.cities[0].production_queue).toEqual(
      blocked.cities[0].production_queue,
    );
    expect(stillBlocked.cities[0].productionOverflow ?? 0).toBe(0);

    const unblocked: GameState = {
      ...stillBlocked,
      units: stillBlocked.units.filter((unit) => unit.unit_id !== adjacentGuard.unit_id),
      unitSlots: { "0,0": { military: cityGuard.unit_id } },
      map: {
        ...stillBlocked.map,
        "1,0": { ...stillBlocked.map["1,0"], unitIds: [] },
      },
    };
    const spawned = runProductionSystem(unblocked);
    const producedUnit = spawned.units.find((unit) =>
      unit.unit_id !== cityGuard.unit_id,
    );

    expect(spawned.cities[0].production_queue).toEqual([
      { type_id: "BUILDING_FACTORY", kind: "building", progress_points: 0, cost: 390 },
    ]);
    expect(spawned.cities[0].productionOverflow ?? 0).toBe(0);
    expect(producedUnit?.type_id).toBe("WARRIOR");
    expect(producedUnit?.position).toBe("1,0");
    expect(spawned.unitSlots["1,0"]?.military).toBe(producedUnit?.unit_id);
    expect(spawned.map["1,0"].unitIds).toContain(producedUnit?.unit_id);
  });
});
