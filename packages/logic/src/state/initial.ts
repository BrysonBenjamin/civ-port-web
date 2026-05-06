/**
 * @module InitialState
 * @description Default game start state factory for the headless logic package.
 */

import type { GameState, HexId, Player, Tile, Unit, UnitSlots, YieldModifier } from "../types";
import { hexKey, slotKey, UNIT_TEMPLATES } from "../types";
import { BASE_YIELDS, FEATURE_YIELD_BONUS } from "../constants";
import { runVisibilitySystem } from "../systems/visibilitySystem";
import { validateTileSnapshot } from "../utils/terrainValidation";
import {
  createHexEdges,
  hasRiverEdge,
  type BaseTerrainType,
  type OwnedHexEdge,
  type TerrainFeature,
  type ResourceType,
} from "@civ/types";

const DEFAULT_MAP_WIDTH = 10;
const DEFAULT_MAP_HEIGHT = 10;
const DEFAULT_RANDOM_SEED = 42;

const INTERIOR_BASE_TERRAINS = [
  "plains",
  "grassland",
  "desert",
  "tundra",
  "snow",
] as const;

function combineYields(base: YieldModifier, bonus: YieldModifier): YieldModifier {
  return {
    matter: base.matter + bonus.matter,
    energy: base.energy + bonus.energy,
    data: base.data + bonus.data,
    credits: base.credits + bonus.credits,
  };
}

function ownsInBoundsEdge(
  q: number,
  r: number,
  width: number,
  height: number,
  edge: OwnedHexEdge,
): boolean {
  switch (edge) {
    case "NE":
      return q + 1 < width && r - 1 >= 0;
    case "E":
      return q + 1 < width;
    case "SE":
      return r + 1 < height;
  }
}

function resolveGeneratedEdges(q: number, r: number, width: number, height: number) {
  const edges = createHexEdges();
  if ((q + r) % 5 === 0 && ownsInBoundsEdge(q, r, width, height, "E")) {
    edges.E = "river";
  }
  if ((q * 2 + r) % 7 === 0 && ownsInBoundsEdge(q, r, width, height, "SE")) {
    edges.SE = "river";
  }
  if ((q + r * 3) % 11 === 0 && ownsInBoundsEdge(q, r, width, height, "NE")) {
    edges.NE = "cliff";
  }

  return edges;
}

function resolveBaseTerrain(q: number, r: number, width: number, height: number): BaseTerrainType {
  const isBoundary = q === 0 || r === 0 || q === width - 1 || r === height - 1;
  if (isBoundary) return "ocean";

  const isCoast = q === 1 || r === 1 || q === width - 2 || r === height - 2;
  if (isCoast) return "coast";

  const baseSeed = (q * 7 + r * 13) % INTERIOR_BASE_TERRAINS.length;
  return INTERIOR_BASE_TERRAINS[baseSeed];
}

function resolveFeature(baseTerrain: BaseTerrainType, q: number, r: number, hasRiver: boolean): TerrainFeature {
  if (baseTerrain === "ocean") {
    return (q + r) % 9 === 0 ? "ice" : "none";
  }

  if (baseTerrain === "coast") {
    return (q + r) % 4 === 0 ? "reef" : "none";
  }

  if (hasRiver && ["desert", "plains", "grassland"].includes(baseTerrain) && (q + r) % 3 === 0) {
    return "floodplains";
  }

  if (baseTerrain === "desert" && (q * 3 + r) % 8 === 0) {
    return "oasis";
  }

  if ((q * 5 + r) % 17 === 0) {
    return "volcano";
  }

  if ((q + r) % 10 === 0) {
    return "mountains";
  }

  if ((q * 2 + r) % 9 === 0) {
    return "geothermal_fissure";
  }

  if (baseTerrain === "grassland" && (q + r * 2) % 8 === 0) {
    return "marsh";
  }

  if (baseTerrain !== "desert" && baseTerrain !== "snow" && (q + r) % 6 === 0) {
    return "rainforest";
  }

  if (baseTerrain !== "desert" && baseTerrain !== "snow" && (q * 3 + r) % 5 === 0) {
    return "woods";
  }

  if ((q + r) % 7 === 0) {
    return "hills";
  }

  return "none";
}

function resolveResource(
  baseTerrain: BaseTerrainType,
  feature: TerrainFeature,
  q: number,
  r: number,
): ResourceType | null {
  if (baseTerrain === "coast" && feature === "none" && (q + r) % 6 === 0) return "fish";
  if (baseTerrain === "coast" && feature === "none" && (q * 2 + r) % 11 === 0) return "crabs";
  if ((feature === "hills" || feature === "mountains") && (q + r) % 8 === 0) return "iron";
  if (baseTerrain === "desert" && feature === "oasis") return "maize";
  if ((baseTerrain === "plains" || baseTerrain === "grassland") && feature === "none" && (q * 5 + r) % 9 === 0) {
    return "wheat";
  }
  return null;
}

function resolveGeneratedElevation(baseTerrain: BaseTerrainType, feature: TerrainFeature): number {
  if (baseTerrain === "ocean") return 0.02;
  if (baseTerrain === "coast") return 0.08;

  switch (feature) {
    case "hills":
      return 0.58;
    case "mountains":
    case "volcano":
      return 0.88;
    case "geothermal_fissure":
      return 0.63;
    case "floodplains":
    case "marsh":
    case "oasis":
    case "volcanic_soil":
      return 0.32;
    default:
      return baseTerrain === "snow" ? 0.44 : 0.36;
  }
}

export function generateHexMap(width: number, height: number): Record<HexId, Tile> {
  const map: Record<HexId, Tile> = {};

  for (let q = 0; q < width; q++) {
    for (let r = 0; r < height; r++) {
      const baseTerrain = resolveBaseTerrain(q, r, width, height);
      const edges = resolveGeneratedEdges(q, r, width, height);
      const feature = resolveFeature(baseTerrain, q, r, hasRiverEdge(edges));
      const elevation = resolveGeneratedElevation(baseTerrain, feature);
      const resource = resolveResource(baseTerrain, feature, q, r);
      const hexId = hexKey({ q, r });

      const validation = validateTileSnapshot({
        baseTerrain,
        elevation,
        feature,
        edges,
      });

      const resolvedFeature = validation.isValid ? feature : "none";
      const resolvedElevation = validation.isValid
        ? elevation
        : resolveGeneratedElevation(baseTerrain, "none");

      map[hexId] = {
        hex_id: hexId,
        coord: { q, r },
        baseTerrain,
        feature: resolvedFeature,
        elevation: resolvedElevation,
        edges,
        resource,
        yields: combineYields(
          BASE_YIELDS[baseTerrain],
          FEATURE_YIELD_BONUS[resolvedFeature],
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
