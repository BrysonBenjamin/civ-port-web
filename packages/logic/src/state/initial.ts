/**
 * @module InitialState
 * @description Default game start state factory for the headless logic package.
 */

import type { GameState, HexId, Player, Tile, Unit, UnitSlots, YieldModifier } from "../types";
import { hexKey, slotKey, UNIT_TEMPLATES } from "../types";
import { BASE_YIELDS, FEATURE_YIELD_BONUS } from "../constants";
import { runVisibilitySystem } from "../systems/visibilitySystem";

const DEFAULT_MAP_WIDTH = 10;
const DEFAULT_MAP_HEIGHT = 10;
const DEFAULT_RANDOM_SEED = 42;

const NON_EDGE_BASE_TERRAINS = [
  "plains",
  "grassland",
  "desert",
  "tundra",
  "snow",
] as const;

const NON_OCEAN_FEATURES = [
  "none",
  "woods",
  "hills",
  "none",
  "rainforest",
  "none",
] as const;

function combineYields(base: YieldModifier, bonus: YieldModifier): YieldModifier {
  return {
    matter: base.matter + bonus.matter,
    energy: base.energy + bonus.energy,
    data: base.data + bonus.data,
    credits: base.credits + bonus.credits,
  };
}

export function generateHexMap(width: number, height: number): Record<HexId, Tile> {
  const map: Record<HexId, Tile> = {};

  for (let q = 0; q < width; q++) {
    for (let r = 0; r < height; r++) {
      const isEdge =
        q === 0 || r === 0 || q === width - 1 || r === height - 1;

      const baseSeed = (q * 7 + r * 13) % NON_EDGE_BASE_TERRAINS.length;
      const featureSeed = (q * 11 + r * 3) % NON_OCEAN_FEATURES.length;

      const baseTerrain = isEdge ? "ocean" : NON_EDGE_BASE_TERRAINS[baseSeed];
      const feature = isEdge ? "none" : NON_OCEAN_FEATURES[featureSeed];
      const hexId = hexKey({ q, r });

      map[hexId] = {
        hex_id: hexId,
        coord: { q, r },
        baseTerrain,
        feature,
        resource: null,
        yields: combineYields(
          BASE_YIELDS[baseTerrain],
          FEATURE_YIELD_BONUS[feature],
        ),
        ownerId: null,
        improvement: null,
        unitIds: [],
        cityId: null,
      };
    }
  }

  return map;
}

export function createInitialState(): GameState {
  const map = generateHexMap(DEFAULT_MAP_WIDTH, DEFAULT_MAP_HEIGHT);

  const players: Player[] = [
    {
      player_id: "p1",
      name: "Player 1",
      color: "#3b82f6",
      isHuman: true,
      treasury: { matter: 50, energy: 50, data: 0, credits: 100 },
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
      treasury: { matter: 50, energy: 50, data: 0, credits: 100 },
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

  const settlerTemplate = UNIT_TEMPLATES.SETTLER;
  const warriorTemplate = UNIT_TEMPLATES.WARRIOR;

  const units: Unit[] = [
    {
      unit_id: "u1",
      type_id: "SETTLER",
      unit_layer: settlerTemplate.unit_layer,
      owner_id: "p1",
      position: hexKey({ q: 3, r: 3 }),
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
      position: hexKey({ q: 4, r: 3 }),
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
      position: hexKey({ q: 7, r: 7 }),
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
      position: hexKey({ q: 6, r: 7 }),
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
    mapSize: { width: DEFAULT_MAP_WIDTH, height: DEFAULT_MAP_HEIGHT },
    actionHistory: [],
    globalModifiers: {},
    activeModifiers: [],
    log: ["── Turn 1 ──", "Player 1's turn."],
    randomSeed: DEFAULT_RANDOM_SEED,
  };

  return runVisibilitySystem(initialState);
}
