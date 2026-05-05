/**
 * @file tests/unitStacking.test.ts
 * Sprint 1.3 — Layered Unit Stacking (ADR-010)
 *
 * Tests the MOVE_UNIT slot-system on a 3×3 hex grid.
 *
 * Grid layout (flat-top axial):
 *   (-1,-1) (0,-1) (1,-1)
 *   (-1, 0) (0, 0) (1, 0)
 *   (-1, 1) (0, 1) (1, 1)
 *
 * The tests use (0,0) and (1,0) as the primary adjacent pair.
 * (0,0) ↔ (1,0): adjacent, distance = 1.
 */

import { describe, it, expect } from "vitest";
import { MoveAction } from "../src/actions/handlers/move";
import { produceNextState } from "../src/state/store";
import type {
  GameState,
  Player,
  Unit,
  UnitSlots,
  Tile,
  MoveUnitCommand,
} from "../src/types";

// ─── Fixture helpers ──────────────────────────────────────────────────────────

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
  };
}

function makeTile(hexId: string): Tile {
  const [q, r] = hexId.split(",").map(Number);
  return {
    hex_id: hexId,
    coord: { q, r },
    baseTerrain: "plains",
    feature: "none",
    yields: { matter: 0, energy: 0, data: 0, credits: 0 },
    ownerId: null,
    improvement: null,
    unitIds: [],
    cityId: null,
  };
}

type UnitLayer = "MILITARY" | "CIVILIAN" | "SUPPORT" | "TRADE";

function makeUnit(
  id: string,
  layer: UnitLayer,
  position: string,
  ownerId = "p1",
  movementRemaining = 2
): Unit {
  return {
    unit_id: id,
    owner_id: ownerId,
    type_id: layer === "MILITARY" ? "WARRIOR" : "SETTLER",
    unit_layer: layer,
    position,
    movement_remaining: movementRemaining,
    max_movement: 2,
    facing_direction: 0,
    current_health: 100,
    max_health: 100,
    base_strength: layer === "MILITARY" ? 20 : 0,
    experience_points: 0,
    tags: [],
  };
}

/**
 * Build a minimal 3×3 GameState with the given units pre-placed.
 * unitSlots and Tile.unitIds are derived from the unit list.
 */
function makeState(
  units: Unit[],
  activePlayerId = "p1",
  extraPlayers: Player[] = []
): GameState {
  // Build the 3×3 grid
  const hexIds = [
    "-1,-1", "0,-1", "1,-1",
    "-1,0",  "0,0",  "1,0",
    "-1,1",  "0,1",  "1,1",
  ];

  const map: Record<string, Tile> = Object.fromEntries(
    hexIds.map((h) => [h, makeTile(h)])
  );

  // Derive unitSlots and Tile.unitIds from the unit list
  const unitSlots: Record<string, UnitSlots> = {};

  for (const unit of units) {
    const pos = unit.position;
    const slotName = unit.unit_layer.toLowerCase() as keyof UnitSlots;
    unitSlots[pos] = { ...(unitSlots[pos] ?? {}), [slotName]: unit.unit_id };

    if (map[pos]) {
      map[pos] = {
        ...map[pos],
        unitIds: [...map[pos].unitIds, unit.unit_id],
      };
    }
  }

  const p1 = makePlayer("p1");
  const allPlayers = [p1, ...extraPlayers];
  const activeIndex = allPlayers.findIndex((p) => p.player_id === activePlayerId);

  return {
    turn: 1,
    activePlayerIndex: Math.max(0, activeIndex),
    phase: "playing",
    era: "ANCIENT",
    players: allPlayers,
    religions: {},
    map,
    units,
    cities: [],
    districts: [],
    unitSlots,
    mapSize: { width: 3, height: 3 },
    actionHistory: [],
    globalModifiers: {},
    activeModifiers: [],
    log: [],
    randomSeed: 42,
  };
}

// ─── Scenario 1: Military blocks Military ────────────────────────────────────

describe("Unit stacking — MILITARY blocks MILITARY", () => {
  it("validate() returns false when destination MILITARY slot is occupied", () => {
    const warrior  = makeUnit("warrior-1", "MILITARY", "0,0");
    const archer   = makeUnit("archer-1",  "MILITARY", "1,0");
    const state    = makeState([warrior, archer]);

    const cmd: MoveUnitCommand = { type: "MOVE_UNIT", unit_id: "warrior-1", target_hex: "1,0" };
    const result = MoveAction.validate(state, cmd);

    expect(result.valid).toBe(false);
    expect((result as { valid: false; reason: string }).reason).toMatch(/MILITARY layer/i);
  });

  it("state is unchanged after a blocked military-on-military move", () => {
    const warrior  = makeUnit("warrior-1", "MILITARY", "0,0");
    const archer   = makeUnit("archer-1",  "MILITARY", "1,0");
    const state    = makeState([warrior, archer]);
    const snapshot = JSON.stringify(state);

    const cmd: MoveUnitCommand = { type: "MOVE_UNIT", unit_id: "warrior-1", target_hex: "1,0" };
    // validate returns false — perform() should not be called
    const result = MoveAction.validate(state, cmd);
    expect(result.valid).toBe(false);

    // State should be unchanged (pure function)
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it("the blocking unit is also blocked when it tries to move to the occupied hex", () => {
    const warrior  = makeUnit("warrior-1", "MILITARY", "0,0");
    const archer   = makeUnit("archer-1",  "MILITARY", "1,0");
    const state    = makeState([warrior, archer]);

    // warrior → 1,0: blocked
    const cmd1: MoveUnitCommand = { type: "MOVE_UNIT", unit_id: "warrior-1", target_hex: "1,0" };
    expect(MoveAction.validate(state, cmd1).valid).toBe(false);

    // archer → 0,0: warrior is still there, so also blocked
    const cmd2: MoveUnitCommand = { type: "MOVE_UNIT", unit_id: "archer-1",  target_hex: "0,0" };
    expect(MoveAction.validate(state, cmd2).valid).toBe(false);
  });
});

// ─── Scenario 2: Civilian coexists with Military ─────────────────────────────

describe("Unit stacking — CIVILIAN moves freely onto MILITARY tile", () => {
  it("validate() returns true when destination has only a MILITARY unit", () => {
    const warrior  = makeUnit("warrior-1", "MILITARY", "1,0");
    const settler  = makeUnit("settler-1", "CIVILIAN", "0,0");
    const state    = makeState([warrior, settler]);

    const cmd: MoveUnitCommand = { type: "MOVE_UNIT", unit_id: "settler-1", target_hex: "1,0" };
    expect(MoveAction.validate(state, cmd).valid).toBe(true);
  });

  it("perform() places the civilian on the tile alongside the military unit", () => {
    const warrior  = makeUnit("warrior-1", "MILITARY", "1,0");
    const settler  = makeUnit("settler-1", "CIVILIAN", "0,0");
    const state    = makeState([warrior, settler]);

    const cmd: MoveUnitCommand = { type: "MOVE_UNIT", unit_id: "settler-1", target_hex: "1,0" };
    const next = MoveAction.perform(state, cmd);

    // Both units now at 1,0
    const slots = next.unitSlots["1,0"];
    expect(slots?.military).toBe("warrior-1");
    expect(slots?.civilian).toBe("settler-1");

    // Both in Tile.unitIds
    expect(next.map["1,0"].unitIds).toContain("warrior-1");
    expect(next.map["1,0"].unitIds).toContain("settler-1");

    // Settler position updated
    const movedSettler = next.units.find((u) => u.unit_id === "settler-1")!;
    expect(movedSettler.position).toBe("1,0");
  });

  it("MILITARY moving onto a CIVILIAN-only tile is also permitted", () => {
    const settler  = makeUnit("settler-1", "CIVILIAN", "1,0");
    const warrior  = makeUnit("warrior-1", "MILITARY", "0,0");
    const state    = makeState([settler, warrior]);

    const cmd: MoveUnitCommand = { type: "MOVE_UNIT", unit_id: "warrior-1", target_hex: "1,0" };
    expect(MoveAction.validate(state, cmd).valid).toBe(true);

    const next = MoveAction.perform(state, cmd);
    expect(next.unitSlots["1,0"]?.military).toBe("warrior-1");
    expect(next.unitSlots["1,0"]?.civilian).toBe("settler-1");
  });
});

// ─── Scenario 3: Cross-layer swap (civilian ↔ military) ──────────────────────
//
// The sequential pipeline means commands are processed one at a time.
// A cross-layer swap is achievable: civilian moves to military's hex (different
// layers coexist), then military moves to civilian's vacated hex.

describe("Unit stacking — cross-layer swap via sequential commands", () => {
  it("Step 1: civilian moves to military's hex (different layers — succeeds)", () => {
    const warrior  = makeUnit("warrior-1", "MILITARY", "1,0");
    const settler  = makeUnit("settler-1", "CIVILIAN", "0,0");
    const state    = makeState([warrior, settler]);

    const cmd: MoveUnitCommand = { type: "MOVE_UNIT", unit_id: "settler-1", target_hex: "1,0" };
    const next = MoveAction.perform(state, cmd);

    expect(next.unitSlots["1,0"]?.civilian).toBe("settler-1");
    expect(next.unitSlots["1,0"]?.military).toBe("warrior-1");
    // Settler's origin is now vacant
    expect(next.unitSlots["0,0"]).toBeUndefined();
  });

  it("Step 2: after civilian moves, military can move to vacated hex (swap complete)", () => {
    const warrior  = makeUnit("warrior-1", "MILITARY", "1,0");
    const settler  = makeUnit("settler-1", "CIVILIAN", "0,0");
    let state      = makeState([warrior, settler]);

    // Move 1: settler to 1,0 (shares tile with warrior)
    const cmd1: MoveUnitCommand = { type: "MOVE_UNIT", unit_id: "settler-1", target_hex: "1,0" };
    state = MoveAction.perform(state, cmd1);

    // Move 2: warrior to 0,0 (settler's vacated origin) — military slot at 0,0 is free
    const cmd2: MoveUnitCommand = { type: "MOVE_UNIT", unit_id: "warrior-1", target_hex: "0,0" };
    expect(MoveAction.validate(state, cmd2).valid).toBe(true);
    state = MoveAction.perform(state, cmd2);

    // Swap complete — warrior at 0,0, settler at 1,0
    expect(state.units.find((u) => u.unit_id === "warrior-1")!.position).toBe("0,0");
    expect(state.units.find((u) => u.unit_id === "settler-1")!.position).toBe("1,0");
    expect(state.unitSlots["0,0"]?.military).toBe("warrior-1");
    expect(state.unitSlots["0,0"]?.civilian).toBeUndefined();
    expect(state.unitSlots["1,0"]?.civilian).toBe("settler-1");
    expect(state.unitSlots["1,0"]?.military).toBeUndefined();
  });
});

// ─── Scenario 4: Same-layer swap attempt (mutual sequential block) ────────────
//
// Two MILITARY units want each other's tiles. The sequential pipeline blocks
// the first move → the second move is also blocked (source still occupied).

describe("Unit stacking — same-layer swap resolves by sequential blocking", () => {
  it("warrior→archer tile fails; archer→warrior tile also fails (positions unchanged)", () => {
    const warrior  = makeUnit("warrior-1", "MILITARY", "0,0");
    const archer   = makeUnit("archer-1",  "MILITARY", "1,0");
    let state      = makeState([warrior, archer]);

    // Attempt 1: warrior → 1,0 (archer's tile)
    const cmd1: MoveUnitCommand = { type: "MOVE_UNIT", unit_id: "warrior-1", target_hex: "1,0" };
    const result1 = MoveAction.validate(state, cmd1);
    expect(result1.valid).toBe(false);
    // State unchanged — first move never applied
    expect(state.units.find((u) => u.unit_id === "warrior-1")!.position).toBe("0,0");

    // Attempt 2: archer → 0,0 (warrior is still there; warrior did not move)
    const cmd2: MoveUnitCommand = { type: "MOVE_UNIT", unit_id: "archer-1",  target_hex: "0,0" };
    const result2 = MoveAction.validate(state, cmd2);
    expect(result2.valid).toBe(false);

    // Both units remain at their original positions
    expect(state.units.find((u) => u.unit_id === "warrior-1")!.position).toBe("0,0");
    expect(state.units.find((u) => u.unit_id === "archer-1")!.position).toBe("1,0");
  });
});

// ─── State invariant: unitSlots ↔ Tile.unitIds ───────────────────────────────

describe("Unit stacking — unitSlots / Tile.unitIds invariant", () => {
  it("unitSlots values match Tile.unitIds after a move", () => {
    const warrior  = makeUnit("warrior-1", "MILITARY", "0,0");
    const settler  = makeUnit("settler-1", "CIVILIAN", "0,0"); // stacked at origin
    const state    = makeState([warrior, settler]);

    // Settler moves to 1,0
    const cmd: MoveUnitCommand = { type: "MOVE_UNIT", unit_id: "settler-1", target_hex: "1,0" };
    const next = MoveAction.perform(state, cmd);

    for (const hexId of ["0,0", "1,0"]) {
      const slotIds = Object.values(next.unitSlots[hexId] ?? {}).sort();
      const tileIds = [...next.map[hexId].unitIds].sort();
      expect(slotIds).toEqual(tileIds);
    }
  });

  it("vacated origin slot entry is pruned when all units leave", () => {
    const warrior  = makeUnit("warrior-1", "MILITARY", "0,0");
    const state    = makeState([warrior]);

    const cmd: MoveUnitCommand = { type: "MOVE_UNIT", unit_id: "warrior-1", target_hex: "1,0" };
    const next = MoveAction.perform(state, cmd);

    // 0,0 is now empty — the entry should be pruned (undefined, not {})
    expect(next.unitSlots["0,0"]).toBeUndefined();
    expect(next.map["0,0"].unitIds).toHaveLength(0);
  });
});

// ─── Support and Trade layers ─────────────────────────────────────────────────

describe("Unit stacking — SUPPORT and TRADE layers", () => {
  it("SUPPORT unit can share a tile with MILITARY and CIVILIAN units", () => {
    const warrior  = makeUnit("warrior-1", "MILITARY", "1,0");
    const settler  = makeUnit("settler-1", "CIVILIAN", "1,0");
    const support  = makeUnit("medic-1",   "SUPPORT",  "0,0");
    const state    = makeState([warrior, settler, support]);

    const cmd: MoveUnitCommand = { type: "MOVE_UNIT", unit_id: "medic-1", target_hex: "1,0" };
    expect(MoveAction.validate(state, cmd).valid).toBe(true);

    const next = MoveAction.perform(state, cmd);
    expect(next.unitSlots["1,0"]?.military).toBe("warrior-1");
    expect(next.unitSlots["1,0"]?.civilian).toBe("settler-1");
    expect(next.unitSlots["1,0"]?.support).toBe("medic-1");
  });

  it("SUPPORT slot blocks a second SUPPORT unit on the same tile", () => {
    const medic1  = makeUnit("medic-1", "SUPPORT", "1,0");
    const medic2  = makeUnit("medic-2", "SUPPORT", "0,0");
    const state   = makeState([medic1, medic2]);

    const cmd: MoveUnitCommand = { type: "MOVE_UNIT", unit_id: "medic-2", target_hex: "1,0" };
    const result  = MoveAction.validate(state, cmd);
    expect(result.valid).toBe(false);
    expect((result as { valid: false; reason: string }).reason).toMatch(/SUPPORT layer/i);
  });
});

// ─── Integration via produceNextState ────────────────────────────────────────

describe("Unit stacking — integration via produceNextState", () => {
  it("blocked MOVE_UNIT returns a state with a log entry, not a throw", () => {
    const warrior  = makeUnit("warrior-1", "MILITARY", "0,0");
    const archer   = makeUnit("archer-1",  "MILITARY", "1,0");
    const state    = makeState([warrior, archer]);

    const cmd: MoveUnitCommand = { type: "MOVE_UNIT", unit_id: "warrior-1", target_hex: "1,0" };
    const next = produceNextState(state, cmd);

    // Warrior did not move
    expect(next.units.find((u) => u.unit_id === "warrior-1")!.position).toBe("0,0");
    // A failure log entry exists
    expect(next.log.some((entry) => entry.includes("MOVE_UNIT failed"))).toBe(true);
  });

  it("valid MOVE_UNIT updates position and slot via produceNextState", () => {
    const warrior  = makeUnit("warrior-1", "MILITARY", "0,0");
    const state    = makeState([warrior]);

    const cmd: MoveUnitCommand = { type: "MOVE_UNIT", unit_id: "warrior-1", target_hex: "1,0" };
    const next = produceNextState(state, cmd);

    expect(next.units.find((u) => u.unit_id === "warrior-1")!.position).toBe("1,0");
    expect(next.unitSlots["1,0"]?.military).toBe("warrior-1");
  });
});
