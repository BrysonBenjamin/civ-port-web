import type { GameState, HexId, Player, Tile, Unit, UnitSlots, WorldgenSettings } from "../types";
import { slotKey, UNIT_TEMPLATES } from "../types";
import type { CompiledRuleset } from "@civ/rules/types";
import { runVisibilitySystem } from "../systems/visibilitySystem";
import {
  resolvePackBootstrapBinding,
  type StandardStartingUnit,
} from "../rules/runtimeBinding";
import { selectSpawnAssignments } from "../worldgen/spawn";
import { DEFAULT_WORLDGEN_SETTINGS, resolveWorldgenSettings } from "../worldgen/settings";
import { generateWorldSnapshot } from "./initial";
import type { GeneratedWorldSnapshot } from "../worldgen/types";

function cloneMap(map: GeneratedWorldSnapshot["map"]): Record<HexId, Tile> {
  return Object.fromEntries(
    Object.entries(map).map(([hexId, tile]) => [hexId, { ...tile, unitIds: [...tile.unitIds] }]),
  ) as Record<HexId, Tile>;
}

function buildPlayers(): Player[] {
  return [
    {
      player_id: "p1",
      name: "Player 1",
      color: "#3b82f6",
      isHuman: true,
      treasury: { gold: 100, faith: 0 },
      visibility: {},
      techUnlocks: { can_build_farm: true },
      diplomaticRelations: { p2: 0 },
      unlockedCards: ["DISCIPLINE", "MARKET_ECONOMY", "GOD_KING"],
      activeGovernment: { frameId: "CHIEFDOM", slottedCards: [] },
      unlockedEurekas: [],
      scienceProgress: { unlockedNodes: [], activeResearch: null, accumulatedProgress: {} },
      cultureProgress: { unlockedNodes: [], activeResearch: null, accumulatedProgress: {} },
      resourceLedger: {},
    },
    {
      player_id: "p2",
      name: "AI Opponent",
      color: "#ef4444",
      isHuman: false,
      treasury: { gold: 100, faith: 0 },
      visibility: {},
      techUnlocks: { can_build_farm: true },
      diplomaticRelations: { p1: 0 },
      unlockedCards: [],
      activeGovernment: { frameId: "CHIEFDOM", slottedCards: [] },
      unlockedEurekas: [],
      scienceProgress: { unlockedNodes: [], activeResearch: null, accumulatedProgress: {} },
      cultureProgress: { unlockedNodes: [], activeResearch: null, accumulatedProgress: {} },
      resourceLedger: {},
    },
  ];
}

function buildUnits(
  map: Record<HexId, Tile>,
  snapshot: GeneratedWorldSnapshot,
  packStartingUnits?: readonly StandardStartingUnit[],
): { units: Unit[]; unitSlots: Record<HexId, UnitSlots> } {
  const [playerOneSpawn, playerTwoSpawn] = selectSpawnAssignments(
    map,
    snapshot.spawnScores,
    snapshot.width,
    snapshot.height,
    snapshot.worldgen.isWrapped,
  );

  let units: Unit[];
  if (packStartingUnits !== undefined) {
    const playerStarts = [
      { ownerId: "p1", spawn: playerOneSpawn },
      { ownerId: "p2", spawn: playerTwoSpawn },
    ] as const;
    let nextUnitId = 1;
    units = [];
    for (const playerStart of playerStarts) {
      for (const startingUnit of packStartingUnits) {
        const template = startingUnit.template;
        const position =
          startingUnit.spawnRole === "PRIMARY"
            ? playerStart.spawn.primary.hexId
            : playerStart.spawn.escort.hexId;
        units.push({
          unit_id: `u${nextUnitId}`,
          type_id: template.type_id,
          unit_layer: template.unit_layer,
          owner_id: playerStart.ownerId,
          position,
          movement_remaining: template.max_movement,
          max_movement: template.max_movement,
          facing_direction: 0,
          current_health: template.max_health,
          max_health: template.max_health,
          base_strength: template.base_strength,
          experience_points: 0,
          tags: [...template.tags],
          ...(template.max_charges === undefined
            ? {}
            : { charges: template.max_charges }),
        });
        nextUnitId += 1;
      }
    }
  } else {
    const settlerTemplate = UNIT_TEMPLATES.SETTLER;
    const warriorTemplate = UNIT_TEMPLATES.WARRIOR;
    units = [
      {
        unit_id: "u1",
        type_id: "SETTLER",
        unit_layer: settlerTemplate.unit_layer,
        owner_id: "p1",
        position: playerOneSpawn.primary.hexId,
        movement_remaining: settlerTemplate.max_movement,
        max_movement: settlerTemplate.max_movement,
        facing_direction: 0,
        current_health: settlerTemplate.max_health,
        max_health: settlerTemplate.max_health,
        base_strength: settlerTemplate.base_strength,
        experience_points: 0,
        tags: [...settlerTemplate.tags],
      },
      {
        unit_id: "u2",
        type_id: "WARRIOR",
        unit_layer: warriorTemplate.unit_layer,
        owner_id: "p1",
        position: playerOneSpawn.escort.hexId,
        movement_remaining: warriorTemplate.max_movement,
        max_movement: warriorTemplate.max_movement,
        facing_direction: 0,
        current_health: warriorTemplate.max_health,
        max_health: warriorTemplate.max_health,
        base_strength: warriorTemplate.base_strength,
        experience_points: 0,
        tags: [...warriorTemplate.tags],
      },
      {
        unit_id: "u3",
        type_id: "WARRIOR",
        unit_layer: warriorTemplate.unit_layer,
        owner_id: "p2",
        position: playerTwoSpawn.escort.hexId,
        movement_remaining: warriorTemplate.max_movement,
        max_movement: warriorTemplate.max_movement,
        facing_direction: 0,
        current_health: warriorTemplate.max_health,
        max_health: warriorTemplate.max_health,
        base_strength: warriorTemplate.base_strength,
        experience_points: 0,
        tags: [...warriorTemplate.tags],
      },
      {
        unit_id: "u4",
        type_id: "SETTLER",
        unit_layer: settlerTemplate.unit_layer,
        owner_id: "p2",
        position: playerTwoSpawn.primary.hexId,
        movement_remaining: settlerTemplate.max_movement,
        max_movement: settlerTemplate.max_movement,
        facing_direction: 0,
        current_health: settlerTemplate.max_health,
        max_health: settlerTemplate.max_health,
        base_strength: settlerTemplate.base_strength,
        experience_points: 0,
        tags: [...settlerTemplate.tags],
      },
    ];
  }

  const unitSlots: Record<HexId, UnitSlots> = {};
  for (const unit of units) {
    if (map[unit.position]) {
      map[unit.position] = {
        ...map[unit.position],
        unitIds: [...map[unit.position].unitIds, unit.unit_id],
      };
    }

    const layerKey = slotKey(unit.unit_layer);
    unitSlots[unit.position] = {
      ...(unitSlots[unit.position] ?? {}),
      [layerKey]: unit.unit_id,
    };
  }

  return { units, unitSlots };
}

export function createInitialStateFromSnapshot(
  snapshot: GeneratedWorldSnapshot,
  settings: Required<WorldgenSettings>,
  compiledRuleset?: CompiledRuleset,
): GameState {
  const map = cloneMap(snapshot.map);
  const players = buildPlayers();
  const packBinding =
    compiledRuleset === undefined
      ? undefined
      : resolvePackBootstrapBinding(compiledRuleset);
  const { units, unitSlots } = buildUnits(
    map,
    snapshot,
    packBinding?.startingUnits,
  );

  const initialState: GameState = {
    turn: 1,
    activePlayerIndex: 0,
    phase: "playing",
    era: "ANCIENT",
    players,
    religions: {},
    map,
    units,
    cities: [],
    districts: [],
    unitSlots,
    mapSize: { width: snapshot.width, height: snapshot.height },
    actionHistory: [],
    globalModifiers: {},
    activeModifiers: [],
    log: ["── Turn 1 ──", "Player 1's turn."],
    worldgen: settings,
    ...(packBinding === undefined
      ? {}
      : {
          rules: packBinding.metadata,
          runtimeContent: packBinding.runtimeContent,
        }),
    randomSeed: settings.seed,
    nextCityId: 0,
  };

  return runVisibilitySystem(initialState);
}

export function createInitialState(
  settings: WorldgenSettings = DEFAULT_WORLDGEN_SETTINGS,
  compiledRuleset?: CompiledRuleset,
): GameState {
  const resolvedWorldgen = resolveWorldgenSettings(settings);
  const snapshot = generateWorldSnapshot(
    resolvedWorldgen.mapSize,
    resolvedWorldgen.mapSize,
    resolvedWorldgen,
  );

  return createInitialStateFromSnapshot(
    snapshot,
    resolvedWorldgen,
    compiledRuleset,
  );
}
