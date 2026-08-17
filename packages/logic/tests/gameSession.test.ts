import { beforeEach, describe, expect, it } from "vitest";
import {
  OFFICIAL_MINIMAL_CORE_PACK,
  OFFICIAL_MINIMAL_HANDLER_CATALOG,
  compileOfficialMinimalRuleset,
} from "@civ/content";
import { compileRulesPacks } from "@civ/rules";
import type { Command } from "../src/types";
import {
  RulesRuntimeBindingError,
  generateWorldSnapshot,
  setupEventBus,
} from "../src";
import {
  GameSaveValidationError,
  GameSessionError,
  createGameSave,
  createGameSession,
  deserializeGameSave,
  dispatchGameSession,
  replayGameSave,
  restoreGameSession,
  serializeGameSave,
} from "../src/session";

function createSmallSession() {
  return createGameSession({
    rules: compileOfficialMinimalRuleset("GATHERING_STORM"),
    worldgen: {
      mapType: "continents",
      seed: 73,
      mapSize: 12,
    },
  });
}

function validationCodes(action: () => unknown): readonly string[] {
  try {
    action();
  } catch (error) {
    if (error instanceof GameSaveValidationError) {
      return error.issues.map((issue) => issue.code);
    }
    throw error;
  }
  throw new Error("Expected save validation to fail.");
}

function sessionCodes(action: () => unknown): readonly string[] {
  try {
    action();
  } catch (error) {
    if (error instanceof GameSessionError) {
      return error.issues.map((issue) => issue.code);
    }
    throw error;
  }
  throw new Error("Expected game session operation to fail.");
}

describe("pack-backed game sessions", () => {
  beforeEach(() => {
    setupEventBus();
  });

  it("starts a real game from the official compiled pack", () => {
    const rules = compileOfficialMinimalRuleset("GATHERING_STORM");
    const session = createGameSession({
      rules,
      worldgen: { seed: 73, mapSize: 12 },
    });

    expect(session.rules).toEqual({
      format: "civ-game-rules",
      version: 2,
      ruleset: "GATHERING_STORM",
      packHash: rules.packHash,
      packIds: ["official.civ6.minimal-core"],
    });
    expect(session.state.rules).toEqual(session.rules);
    expect(session.state.runtimeContent).toMatchObject({
      improvements: { farm: { definitionId: "IMPROVEMENT_FARM" } },
      buildings: { BUILDING_GRANARY: { housing: 2, cost: 65 } },
    });
    expect(session.commands).toEqual([]);
    expect(session.stateHash).toMatch(/^fnv1a64-utf16:[0-9a-f]{16}$/);

    const playerOneUnits = session.state.units.filter(
      (unit) => unit.owner_id === "p1",
    );
    expect(playerOneUnits.map((unit) => unit.type_id)).toEqual([
      "SETTLER",
      "WARRIOR",
    ]);
    expect(playerOneUnits[0]).toMatchObject({
      unit_layer: "CIVILIAN",
      max_health: 50,
      max_movement: 2,
      base_strength: 0,
    });
    expect(playerOneUnits[1]).toMatchObject({
      unit_layer: "MILITARY",
      max_health: 100,
      max_movement: 2,
      base_strength: 20,
    });
  });

  it("projects changed compiled unit data into the runtime start", () => {
    const baseRules = compileOfficialMinimalRuleset("GATHERING_STORM");
    const warrior = baseRules.definitionsById.UNIT_WARRIOR;
    const fasterRules = compileRulesPacks(
      [
        OFFICIAL_MINIMAL_CORE_PACK,
        {
          format: "civ-rules-pack",
          version: 1,
          id: "test.fast-warrior",
          name: "Fast Warrior",
          layer: "content",
          priority: 10,
          supportedRulesets: ["GATHERING_STORM"],
          dependencies: [
            { id: "official.civ6.minimal-core", version: 1 },
          ],
          operations: [
            {
              op: "replace",
              id: "UNIT_WARRIOR",
              definition: {
                ...warrior,
                data: { ...warrior.data, movement: 3 },
              },
            },
          ],
        },
      ],
      {
        ruleset: "GATHERING_STORM",
        registry: OFFICIAL_MINIMAL_HANDLER_CATALOG,
      },
    );

    const session = createGameSession({
      rules: fasterRules,
      worldgen: { seed: 73, mapSize: 12 },
    });
    expect(
      session.state.units.find((unit) => unit.type_id === "WARRIOR")
        ?.max_movement,
    ).toBe(3);
    expect(session.rules.packIds).toEqual([
      "official.civ6.minimal-core",
      "test.fast-warrior",
    ]);
    expect(session.rules.packHash).not.toBe(baseRules.packHash);
  });

  it("saves, restores, and independently replays to the same state hash", () => {
    const rules = compileOfficialMinimalRuleset("GATHERING_STORM");
    let session = createSmallSession();
    const commands: readonly Command[] = [
      { type: "ADD_TAG", unit_id: "u2", tag: "veteran" },
      { type: "END_TURN" },
      { type: "ADD_TAG", unit_id: "u4", tag: "guard" },
      { type: "END_TURN" },
      { type: "SET_GLOBAL_MODIFIER", key: "TEST_RULE", value: 2 },
    ];
    for (const command of commands) {
      session = dispatchGameSession(session, command);
    }

    const save = createGameSave(session);
    const serialized = serializeGameSave(save);
    expect(serialized).not.toContain('"state":');

    const parsed = deserializeGameSave(serialized);
    const replayed = replayGameSave(parsed, rules);
    const restored = restoreGameSession(serialized, rules);

    expect(parsed.commands).toEqual(commands);
    expect(replayed.stateHash).toBe(session.stateHash);
    expect(restored.stateHash).toBe(session.stateHash);
    expect(restored.state).toEqual(session.state);
    expect(serializeGameSave(createGameSave(restored))).toBe(serialized);
  });

  it("replays an exact non-square generated world", () => {
    const rules = compileOfficialMinimalRuleset("GATHERING_STORM");
    const worldSnapshot = generateWorldSnapshot(18, 12, {
      mapType: "continents",
      mapSize: 12,
      seed: 8_080,
    });
    let session = createGameSession({ rules, worldSnapshot });
    session = dispatchGameSession(session, { type: "END_TURN" });

    expect(session.initial.mapDimensions).toEqual({ width: 18, height: 12 });
    expect(session.state.mapSize).toEqual({ width: 18, height: 12 });

    const serialized = serializeGameSave(createGameSave(session));
    expect(serialized).not.toContain('"state":');
    const restored = restoreGameSession(serialized, rules);

    expect(restored.initial.mapDimensions).toEqual({ width: 18, height: 12 });
    expect(restored.state.mapSize).toEqual({ width: 18, height: 12 });
    expect(restored.stateHash).toBe(session.stateHash);
    expect(restored.state).toEqual(session.state);
  });

  it("migrates version-1 square saves without changing their replay hash", () => {
    const rules = compileOfficialMinimalRuleset("GATHERING_STORM");
    const session = dispatchGameSession(createSmallSession(), {
      type: "END_TURN",
    });
    const legacy = JSON.parse(
      serializeGameSave(createGameSave(session)),
    ) as {
      version: number;
      initial: { mapDimensions?: unknown };
    };
    legacy.version = 1;
    delete legacy.initial.mapDimensions;

    const serialized = JSON.stringify(legacy);
    const migrated = deserializeGameSave(serialized);
    const restored = restoreGameSession(serialized, rules);

    expect(migrated.version).toBe(2);
    expect(migrated.initial.mapDimensions).toEqual({ width: 12, height: 12 });
    expect(restored.stateHash).toBe(session.stateHash);
    expect(restored.state).toEqual(session.state);
  });

  it("keeps the complete replay log beyond the capped state history", () => {
    let session = createSmallSession();
    for (let index = 0; index < 55; index += 1) {
      session = dispatchGameSession(session, { type: "END_TURN" });
    }

    expect(session.commands).toHaveLength(55);
    expect(session.state.actionHistory).toHaveLength(50);
    const restored = restoreGameSession(
      serializeGameSave(createGameSave(session)),
      compileOfficialMinimalRuleset("GATHERING_STORM"),
    );
    expect(restored.commands).toHaveLength(55);
    expect(restored.stateHash).toBe(session.stateHash);
  });

  it("detaches replay inputs from caller mutation", () => {
    const command = {
      type: "ADD_TAG" as const,
      unit_id: "u2",
      tag: "original",
    };
    const session = dispatchGameSession(createSmallSession(), command);
    command.tag = "mutated-after-dispatch";

    expect(session.commands[0]).toEqual({
      type: "ADD_TAG",
      unit_id: "u2",
      tag: "original",
    });
    const parsed = deserializeGameSave(
      serializeGameSave(createGameSave(session)),
    );
    expect(Object.isFrozen(parsed.commands[0])).toBe(true);
    expect(Object.isFrozen(parsed.initial.worldgenRecipe)).toBe(true);
  });

  it("refuses rules identity and replay hash mismatches", () => {
    const session = dispatchGameSession(createSmallSession(), {
      type: "END_TURN",
    });
    const serialized = serializeGameSave(createGameSave(session));

    expect(
      sessionCodes(() =>
        restoreGameSession(
          serialized,
          compileOfficialMinimalRuleset("STANDARD"),
        ),
      ),
    ).toContain("save_rules_mismatch");

    const tampered = JSON.parse(serialized) as Record<string, unknown>;
    tampered.stateHash = "fnv1a64-utf16:0000000000000000";
    expect(
      sessionCodes(() =>
        restoreGameSession(
          JSON.stringify(tampered),
          compileOfficialMinimalRuleset("GATHERING_STORM"),
        ),
      ),
    ).toContain("replay_state_hash_mismatch");
  });

  it("validates every command variant in the save contract", () => {
    const serialized = serializeGameSave(createGameSave(createSmallSession()));
    const payload = JSON.parse(serialized) as Record<string, unknown>;
    const commands: readonly Command[] = [
      { type: "MOVE_UNIT", unit_id: "u1", target_hex: "0,0" },
      { type: "FOUND_CITY", unit_id: "u1", city_name: "Capital" },
      { type: "ATTACK", attacker_id: "u2", target_id: "u4" },
      { type: "END_TURN" },
      { type: "BUILD_IMPROVEMENT", hex_id: "0,0", improvement_type: "farm" },
      { type: "ADD_TAG", unit_id: "u2", tag: "test" },
      { type: "SET_GLOBAL_MODIFIER", key: "TEST", value: true },
      {
        type: "PLACE_DISTRICT",
        playerId: "p1",
        cityId: "c1",
        districtType: "CAMPUS",
        targetHex: { q: 1, r: 2 },
      },
      {
        type: "SWAP_POLICIES",
        playerId: "p1",
        slottedCards: [{ slot: "MILITARY", cardId: "DISCIPLINE" }],
      },
      { type: "SET_RESEARCH", tree: "science", nodeId: "MINING" },
      {
        type: "IMPROVE_TILE",
        unit_id: "u1",
        hex_id: "0,0",
        improvement_type: "mine",
      },
      { type: "HARVEST_FEATURE", unit_id: "u1", hex_id: "0,0" },
      { type: "HARVEST_RESOURCE", unit_id: "u1", hex_id: "0,0" },
      { type: "DECLARE_WAR", targetPlayerId: "p2", warType: "FORMAL" },
      {
        type: "QUEUE_PRODUCTION",
        cityId: "c1",
        item: { type_id: "WARRIOR", kind: "unit" },
      },
    ];
    payload.commands = commands;

    expect(deserializeGameSave(JSON.stringify(payload)).commands).toEqual(commands);
  });

  it("rejects malformed save and command properties", () => {
    const serialized = serializeGameSave(createGameSave(createSmallSession()));
    const unknownRoot = JSON.parse(serialized) as Record<string, unknown>;
    unknownRoot.surprise = true;
    expect(
      validationCodes(() => deserializeGameSave(JSON.stringify(unknownRoot))),
    ).toContain("unknown_property");

    const malformedCommand = JSON.parse(serialized) as Record<string, unknown>;
    malformedCommand.commands = [{ type: "END_TURN", extra: true }];
    expect(
      validationCodes(() =>
        deserializeGameSave(JSON.stringify(malformedCommand)),
      ),
    ).toContain("unknown_property");

    const unknownCommand = JSON.parse(serialized) as Record<string, unknown>;
    unknownCommand.commands = [{ type: "TELEPORT" }];
    expect(
      validationCodes(() => deserializeGameSave(JSON.stringify(unknownCommand))),
    ).toContain("unknown_command");
    expect(validationCodes(() => deserializeGameSave("not json"))).toContain(
      "invalid_json",
    );

    const invalidDimensions = JSON.parse(serialized) as {
      initial: { mapDimensions: { width: number; height: number } };
    };
    invalidDimensions.initial.mapDimensions.width = 0;
    expect(
      validationCodes(() =>
        deserializeGameSave(JSON.stringify(invalidDimensions)),
      ),
    ).toContain("invalid_map_dimensions");

    const oversizedLegacy = JSON.parse(serialized) as {
      version: number;
      initial: {
        mapDimensions?: unknown;
        worldgenRecipe: {
          worldgen: { mapSize: number };
          passes: Array<{
            id: string;
            options: { mapSize?: number };
          }>;
        };
      };
    };
    oversizedLegacy.version = 1;
    delete oversizedLegacy.initial.mapDimensions;
    oversizedLegacy.initial.worldgenRecipe.worldgen.mapSize = 513;
    const settingsPass = oversizedLegacy.initial.worldgenRecipe.passes.find(
      (pass) => pass.id === "settings",
    );
    if (settingsPass) settingsPass.options.mapSize = 513;
    expect(
      validationCodes(() =>
        deserializeGameSave(JSON.stringify(oversizedLegacy)),
      ),
    ).toContain("invalid_map_dimensions");
  });

  it("fails before start when compiled content lacks runtime bootstrap data", () => {
    const yieldIds = [
      "YIELD_FOOD",
      "YIELD_PRODUCTION",
      "YIELD_GOLD",
      "YIELD_SCIENCE",
      "YIELD_CULTURE",
      "YIELD_FAITH",
    ] as const;
    const incompleteRules = compileRulesPacks(
      [
        {
          format: "civ-rules-pack",
          version: 1,
          id: "test.incomplete",
          name: "Incomplete Runtime Pack",
          layer: "base",
          priority: 0,
          supportedRulesets: ["STANDARD"],
          dependencies: [],
          operations: yieldIds.map((id) => ({
            op: "define",
            definition: { id, kind: "YIELD", name: id },
          })),
        },
      ],
      {
        ruleset: "STANDARD",
        registry: {
          requirementPredicates: [],
          targetSelectors: [],
          effectHandlers: [],
          eventTypes: [],
          phaseIds: [],
          rngStreams: [],
        },
      },
    );

    expect(() =>
      createGameSession({
        rules: incompleteRules,
        worldgen: { seed: 1, mapSize: 8 },
      }),
    ).toThrow(RulesRuntimeBindingError);
  });
});
