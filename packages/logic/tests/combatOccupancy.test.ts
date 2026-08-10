import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AttackAction } from "../src/actions/handlers/attack";
import { reset } from "../src/events/bus";
import { setupEventBus } from "../src/events/setup";
import { produceNextState } from "../src/state/store";
import type { GameState, Player, Tile, Unit, UnitSlots } from "../src/types";

beforeEach(() => setupEventBus());
afterEach(() => reset());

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

function makeTile(hexId: string, unitIds: readonly string[]): Tile {
  const [q, r] = hexId.split(",").map(Number);
  return {
    hex_id: hexId,
    coord: { q, r },
    baseTerrain: "plains",
    feature: "none",
    yields: { matter: 0, energy: 0, data: 0, credits: 0 },
    ownerId: null,
    improvement: null,
    unitIds: [...unitIds],
    cityId: null,
  };
}

function makeUnit(
  id: string,
  ownerId: string,
  position: string,
  options: Partial<Unit> = {},
): Unit {
  return {
    unit_id: id,
    owner_id: ownerId,
    type_id: "WARRIOR",
    unit_layer: "MILITARY",
    position,
    movement_remaining: 2,
    max_movement: 2,
    facing_direction: 0,
    current_health: 100,
    max_health: 100,
    base_strength: 20,
    experience_points: 0,
    tags: [],
    ...options,
  };
}

function makeState(units: readonly Unit[]): GameState {
  const positions = ["0,0", "1,0"];
  const map = Object.fromEntries(
    positions.map((position) => [
      position,
      makeTile(
        position,
        units.filter((unit) => unit.position === position).map((unit) => unit.unit_id),
      ),
    ]),
  );
  const unitSlots = units.reduce<Record<string, UnitSlots>>((slots, unit) => ({
    ...slots,
    [unit.position]: {
      ...(slots[unit.position] ?? {}),
      [unit.unit_layer.toLowerCase()]: unit.unit_id,
    },
  }), {});

  return {
    turn: 1,
    activePlayerIndex: 0,
    phase: "playing",
    era: "ANCIENT",
    players: [makePlayer("p1"), makePlayer("p2")],
    religions: {},
    map,
    units: [...units],
    cities: [],
    districts: [],
    unitSlots,
    mapSize: { width: 2, height: 1 },
    actionHistory: [],
    globalModifiers: {},
    activeModifiers: [],
    log: [],
    randomSeed: 11,
    nextCityId: 0,
  };
}

function expectOccupancyInvariant(state: GameState): void {
  for (const [hexId, tile] of Object.entries(state.map)) {
    const slotIds = Object.values(state.unitSlots[hexId] ?? {}).sort();
    const tileIds = [...tile.unitIds].sort();
    const entityIds = state.units
      .filter((unit) => unit.position === hexId)
      .map((unit) => unit.unit_id)
      .sort();

    expect(slotIds).toEqual(tileIds);
    expect(entityIds).toEqual(tileIds);
  }
}

describe("combat occupancy", () => {
  it("advances a surviving melee attacker into a defeated target slot", () => {
    const attacker = makeUnit("attacker", "p1", "0,0");
    const target = makeUnit("target", "p2", "1,0", { current_health: 5 });

    const next = produceNextState(makeState([attacker, target]), {
      type: "ATTACK",
      attacker_id: attacker.unit_id,
      target_id: target.unit_id,
    });

    expect(next.units).toHaveLength(1);
    expect(next.units[0]).toMatchObject({
      unit_id: attacker.unit_id,
      position: target.position,
      movement_remaining: 0,
      experience_points: 5,
    });
    expect(next.map["0,0"].unitIds).toEqual([]);
    expect(next.map["1,0"].unitIds).toEqual([attacker.unit_id]);
    expect(next.unitSlots["0,0"]).toBeUndefined();
    expect(next.unitSlots["1,0"]?.military).toBe(attacker.unit_id);
    expectOccupancyInvariant(next);
  });

  it("keeps a ranged attacker in place after destroying its target", () => {
    const attacker = makeUnit("attacker", "p1", "0,0", {
      type_id: "ARCHER",
      tags: ["ranged_attack"],
      base_strength: 25,
    });
    const target = makeUnit("target", "p2", "1,0", { current_health: 5 });

    const next = produceNextState(makeState([attacker, target]), {
      type: "ATTACK",
      attacker_id: attacker.unit_id,
      target_id: target.unit_id,
    });

    expect(next.units[0]).toMatchObject({
      unit_id: attacker.unit_id,
      position: "0,0",
      movement_remaining: 0,
    });
    expect(next.unitSlots["1,0"]).toBeUndefined();
    expectOccupancyInvariant(next);
  });

  it("does not advance into a layer occupied by another unit", () => {
    const attacker = makeUnit("attacker", "p1", "0,0");
    const target = makeUnit("target", "p2", "1,0", {
      type_id: "BUILDER",
      unit_layer: "CIVILIAN",
      current_health: 1,
      base_strength: 0,
    });
    const blocker = makeUnit("blocker", "p2", "1,0");

    const next = produceNextState(makeState([attacker, target, blocker]), {
      type: "ATTACK",
      attacker_id: attacker.unit_id,
      target_id: target.unit_id,
    });

    expect(next.units.find((unit) => unit.unit_id === attacker.unit_id)?.position).toBe("0,0");
    expect(next.unitSlots["1,0"]?.military).toBe(blocker.unit_id);
    expect(next.unitSlots["1,0"]?.civilian).toBeUndefined();
    expect(next.log.some((entry) => /destination layer is occupied/i.test(entry))).toBe(true);
    expectOccupancyInvariant(next);
  });

  it("removes both units from every occupancy index when retaliation is lethal", () => {
    const attacker = makeUnit("attacker", "p1", "0,0", { current_health: 1 });
    const target = makeUnit("target", "p2", "1,0", { current_health: 5 });

    const next = produceNextState(makeState([attacker, target]), {
      type: "ATTACK",
      attacker_id: attacker.unit_id,
      target_id: target.unit_id,
    });

    expect(next.units).toEqual([]);
    expect(next.map["0,0"].unitIds).toEqual([]);
    expect(next.map["1,0"].unitIds).toEqual([]);
    expect(next.unitSlots).toEqual({});
    expectOccupancyInvariant(next);
  });

  it("rejects an attack after the unit's turn action is consumed", () => {
    const attacker = makeUnit("attacker", "p1", "0,0", { movement_remaining: 0 });
    const target = makeUnit("target", "p2", "1,0");

    const result = AttackAction.validate(makeState([attacker, target]), {
      type: "ATTACK",
      attacker_id: attacker.unit_id,
      target_id: target.unit_id,
    });

    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.reason).toMatch(/no movement remaining/i);
  });
});
