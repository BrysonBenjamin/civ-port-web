// ═══════════════════════════════════════════════════════════════════════════════
// Game of Civ — State Interface
// Aligned to the Game Design Specification (GDS) + Civ-Vibe Manifesto
//
// Layers:
//   1. World   — Hex grid, terrain, improvements
//   2. Entity  — Units (with vibe-string tags) & Cities
//   3. Player  — Treasury, visibility, tech, diplomacy
//   4. Meta    — Turn clock, action history, global modifiers, PRNG seed
//   5. Command — Discriminated union of all state-mutating intents
//   6. Action  — The LLMable GameAction template
//
// Helper Re-exports:
//   Hex utilities are re-exported from helpers/hexMath.ts for convenience.
// ═══════════════════════════════════════════════════════════════════════════════

// ─── Re-exports from Shared Packages ─────────────────────────────────────────
// HexId and HexCoordinate are sourced from @civ/types (the canonical shared
// package). All other types defined in @civ/types are also re-exported so that
// every consumer of "@/engine/types" continues to work without path changes.

export type {
  HexId,
  HexCoordinate,
  BaseTerrainType,
  MapGenerationType,
  WorldgenSettings,
  ReliefType,
  TerrainFeature,
  ResourceType,
  ResourceCategory,
  StrategicResourceType,
  BonusResourceType,
  LuxuryResourceType,
  ImprovementType,
  Improvement,
  Tile,
  YieldModifier,
  Unit,
  UnitLayer,
} from "@civ/types";

export {
  BONUS_RESOURCE_TYPES,
  LUXURY_RESOURCE_TYPES,
  STRATEGIC_RESOURCE_TYPES,
  RESOURCE_CATEGORY_BY_TYPE,
  LAND_TERRAIN_TYPES,
  WATER_TERRAIN_TYPES,
  getResourceCategory,
  isHillRelief,
  isLandTerrain,
  isMountainRelief,
  isStrategicResource,
  resolveReliefFromFeature,
  resolveTileRelief,
  isWaterTerrain,
} from "@civ/types";

// Hex utility functions remain in the helper library.
export {
  hexS,
  hexKey,
  parseHexKey,
  hexDistance,
  hexNeighbours,
  hexPath,
  isAdjacent,
  hexRing,
  hexArea,
  wrapAxialQ,
  wrapHexCoordinate,
  HEX_DIRECTIONS,
} from "./utils/hexMath";

// We need these types for use in this file
import type {
  HexCoordinate,
  HexId,
  ImprovementType,
  StrategicResourceType,
  Tile,
  WorldgenSettings,
  YieldModifier,
  Unit,
  UnitLayer,
} from "@civ/types";
import type { ActiveModifier } from "./modifiers/types";
import type { ActiveGovernment, SlottedCard } from "./types/government";
import type { ResearchProgress } from "./systems/progression/progressionTypes";
import type { RulesetId } from "@civ/rules/types";
import type { PackRuntimeContent } from "./rules/runtimeContent";

// ─── Re-exports: Modifier Engine (ADR-011) ────────────────────────────────────
export type {
  StatName, Effect, Requirement, ModifierScope, ActiveModifier,
  PolicyScopeTemplate, PolicyCardModifier,
} from "./modifiers/types";
export {
  STAT_FOOD, STAT_PRODUCTION, STAT_GOLD,
  STAT_SCIENCE, STAT_CULTURE, STAT_FAITH,
  STAT_COMBAT_STRENGTH, STAT_MOVEMENT,
} from "./modifiers/types";
export { getDerivedStat, getDerivedStats, checkRequirement, scopeMatchesEntity } from "./modifiers/resolver";

// ─── Re-exports: Government System (ADR-012) ──────────────────────────────────
export type {
  SlotType, GovernmentFrame, GovernmentSlotConfig,
  PolicyCard, SlottedCard, ActiveGovernment,
} from "./types/government";
export { GOVERNMENT_FRAMES, POLICY_CARDS, isSlotCompatible, frameSlotCapacity } from "./types/government";

// ─── Re-exports: Progression System (ADR-014) ─────────────────────────────────
export type {
  ProgressionNode, TechNode, CivicNode, NodeUnlock, ResearchProgress,
} from "./systems/progression/progressionTypes";
export { EMPTY_RESEARCH_PROGRESS } from "./systems/progression/progressionTypes";

// ─── 1. WORLD LAYER ──────────────────────────────────────────────────────────
// Terrain, feature, resource, improvement, and tile contracts now live in
// @civ/types and are re-exported above. Logic-specific state wrappers remain
// local to this package.

export const ZERO_YIELD: YieldModifier = {
  food: 0,
  production: 0,
  gold: 0,
  science: 0,
  culture: 0,
  faith: 0,
};
export type YieldType =
  | "FOOD"
  | "PRODUCTION"
  | "GOLD"
  | "SCIENCE"
  | "CULTURE"
  | "FAITH";

export type EraType =
  | "ANCIENT"
  | "CLASSICAL"
  | "MEDIEVAL"
  | "RENAISSANCE"
  | "INDUSTRIAL"
  | "MODERN"
  | "ATOMIC"
  | "INFORMATION"
  | "FUTURE";
// ─── 2. ENTITY LAYER ─────────────────────────────────────────────────────────
// Unit is sourced from @civ/types and re-exported above.

/** Open-ended unit type identifier (e.g., "WARRIOR", "SETTLER"). */
export type UnitTypeId = string;

// ── Unit Slot System (ADR-010) ────────────────────────────────────────────────
//
// One unit per layer per tile. Undefined = vacant. Slot keys are the
// lowercase counterparts of the UnitLayer string literals.

export interface UnitSlots {
  readonly military?: string;  // unit_id occupying the MILITARY slot
  readonly civilian?: string;
  readonly support?: string;
  readonly trade?: string;
}

/** Map a UnitLayer to its lowercase UnitSlots key. */
export function slotKey(layer: UnitLayer): keyof UnitSlots {
  const map: Record<UnitLayer, keyof UnitSlots> = {
    MILITARY: "military",
    CIVILIAN: "civilian",
    SUPPORT:  "support",
    TRADE:    "trade",
  };
  return map[layer];
}

/** Template for spawning units. Pure data, no logic. */
export interface UnitTemplate {
  readonly type_id: UnitTypeId;
  readonly unit_layer: UnitLayer;
  readonly max_health: number;
  readonly base_strength: number;
  readonly max_movement: number;
  readonly tags: readonly string[];
  /** Initial charge count for builder-type units. Absent = not a builder. */
  readonly max_charges?: number;
}

export const UNIT_TEMPLATES: Record<string, UnitTemplate> = {
  WARRIOR:   { type_id: "WARRIOR",   unit_layer: "MILITARY", max_health: 100, base_strength: 20, max_movement: 2, tags: [] },
  SETTLER:   { type_id: "SETTLER",   unit_layer: "CIVILIAN", max_health: 50,  base_strength: 0,  max_movement: 2, tags: [] },
  ARCHER:    { type_id: "ARCHER",    unit_layer: "MILITARY", max_health: 80,  base_strength: 25, max_movement: 2, tags: ["ranged_attack"] },
  SCOUT:     { type_id: "SCOUT",     unit_layer: "MILITARY", max_health: 60,  base_strength: 10, max_movement: 3, tags: ["ignores_forest_penalty"] },
  BUILDER:   { type_id: "BUILDER",   unit_layer: "CIVILIAN", max_health: 50,  base_strength: 0,  max_movement: 2, tags: [],                   max_charges: 3 },
  SWORDSMAN: { type_id: "SWORDSMAN", unit_layer: "MILITARY", max_health: 100, base_strength: 35, max_movement: 2, tags: ["requires_iron"] },
};

// ── Districts ────────────────────────────────────────────────────────────────

export type DistrictType =
  | "CITY_CENTER"
  | "CAMPUS"
  | "ENCAMPMENT"
  | "COMMERCIAL_HUB"
  | "HARBOR"
  | "AQUEDUCT"
  | "HOLY_SITE"
  | "INDUSTRIAL_ZONE";

export interface District {
  readonly district_id: string;  // deterministic: "${cityId}:${districtType}:${hexId}"
  readonly city_id: string;
  readonly type: DistrictType;
  readonly hex_id: HexId;
}

// ── Cities ───────────────────────────────────────────────────────────────────

export type BuildingId = string;

export interface ProductionQueueItem {
  readonly type_id: string;
  readonly kind: "unit" | "building";
  readonly progress_points: number;
  readonly cost: number;
}

export interface QueueProductionItemInput {
  readonly type_id: string;
  readonly kind: ProductionQueueItem["kind"];
}

export interface City {
  readonly city_id: string;
  readonly owner_id: string;
  readonly name: string;
  readonly position: HexId;
  readonly population: number;
  readonly housing: number;
  readonly production_queue: ProductionQueueItem[];
  readonly territory: HexId[];
  /**
   * Non-center plots currently worked by this city's citizens. The city center
   * is always worked for free and is therefore never included here.
   *
   * Optional only for pre-Wave-3 fixtures; authoritative sessions always
   * initialize the field and mutate it through SET_WORKED_TILES.
   */
  readonly workedTileIds?: readonly HexId[];
  readonly buildings: BuildingId[];
  readonly districtIds: readonly string[];
  // ── Loyalty (ADR-017) — optional for backwards-compatibility ───────────────
  // Absent loyaltyScore ≡ 100 (full loyalty). loyaltyTrend is informational only.
  readonly loyaltyScore?: number;   // 0–100
  readonly loyaltyTrend?: number;   // last-turn net delta (written by loyaltySystem)
  // ── Per-city yield accumulators ────────────────────────────────────────────
  // Optional for backwards-compatibility with pre-city-yields test fixtures.
  // Absent foodAccumulated ≡ 0 (no surplus banked yet).
  // Absent cultureAccumulated ≡ 0 (no culture banked yet).
  // cultureAccumulated is incremented by productionSystem each END_TURN and
  // consumed by borderExpansionSystem.
  readonly foodAccumulated?: number;    // net Food banked toward next population growth
  readonly cultureAccumulated?: number; // Culture banked toward next border expansion
  /** Production remaining after completing the current queue item. */
  readonly productionOverflow?: number;
}

export interface ResourceStockpile {
  readonly amount: number;
  readonly cap: number;
}

/** Sparse map — absent key = resource not yet in play for this player. */
export type ResourceLedger = Partial<Record<StrategicResourceType, ResourceStockpile>>;

// ─── 3a. RELIGION LAYER ──────────────────────────────────────────────────────

export interface Religion {
  readonly id: string;
  readonly founder: string;
  readonly tenets: readonly string[];
  readonly spreadCount: number;
}

// ─── 3. PLAYER LAYER ─────────────────────────────────────────────────────────

export interface Treasury {
  /** Stockpiled primary yields. Food/Production remain city-scoped; Science
   * and Culture advance their progression tracks directly. */
  readonly gold: number;
  readonly faith: number;
}

export type VisibilityState = "unexplored" | "fog_of_war" | "visible";

export interface Player {
  readonly player_id: string;
  readonly name: string;
  readonly color: string;
  readonly isHuman: boolean;
  readonly treasury: Treasury;
  readonly visibility: Record<HexId, VisibilityState>;
  readonly techUnlocks: Record<string, boolean>;
  readonly diplomaticRelations: Record<string, number>;
  // ── Government / Policy (ADR-012) ──────────────────────────────────────────
  readonly unlockedCards:    readonly string[];         // card IDs available to slot
  readonly activeGovernment: ActiveGovernment | null;  // null until first government chosen
  // ── Progression / Eurekas (ADR-013) ────────────────────────────────────────
  readonly unlockedEurekas:  readonly string[];         // IDs of awarded Eureka boosts
  // ── Tech / Civic research state (ADR-014) ──────────────────────────────────
  // Optional for backwards-compatibility with pre-3.2 test fixtures.
  // Absent ≡ EMPTY_RESEARCH_PROGRESS (no active research, no accumulated points).
  readonly scienceProgress?: ResearchProgress;
  readonly cultureProgress?: ResearchProgress;
  // ── Strategic Resources (ADR-016) ──────────────────────────────────────────
  // Optional for backwards-compatibility with pre-4.2 test fixtures.
  // Absent ≡ empty ledger (no resources tracked, no deficit possible).
  readonly resourceLedger?: ResourceLedger;
  // ── Grievance Ledger & Era Score (ADR-018) ─────────────────────────────────
  // Optional for backwards-compatibility with pre-5.2 test fixtures.
  // grievances: victim holds grievances against aggressors (key = aggressorPlayerId).
  // Absent grievances ≡ {} (no inter-player disputes).
  // Absent eraScore/currentEra ≡ 0.
  // Absent historicMoments ≡ [] (no moments yet awarded).
  readonly grievances?:      Record<string, number>;
  readonly eraScore?:        number;
  readonly currentEra?:      number;
  readonly historicMoments?: readonly string[];
}

// ─── 4. META LAYER ───────────────────────────────────────────────────────────

export interface ActionRecord {
  readonly turn: number;
  readonly playerId: string;
  readonly command: Command;
}

export type GamePhase = "playing" | "victory" | "defeat";

export const GAME_RULES_BINDING_FORMAT = "civ-game-rules" as const;
/** Bump whenever compiled-pack runtime semantics become replay-incompatible. */
export const GAME_RULES_BINDING_VERSION = 2 as const;

export interface GameRulesMetadata {
  readonly format: typeof GAME_RULES_BINDING_FORMAT;
  readonly version: typeof GAME_RULES_BINDING_VERSION;
  readonly ruleset: RulesetId;
  readonly packHash: string;
  readonly packIds: readonly string[];
}

export interface GameState {
  readonly turn: number;
  readonly activePlayerIndex: number;
  readonly phase: GamePhase;
  readonly era: EraType;
  readonly players: Player[];
  readonly religions: Record<string, Religion>;
  readonly map: Record<HexId, Tile>;
  readonly units: Unit[];
  readonly cities: City[];
  readonly districts: readonly District[];
  // Sparse spatial slot index for layered unit stacking (ADR-010).
  // Key = HexId; value = one slot entry per UnitLayer present on that tile.
  // Invariant: unitSlots[h] values === map[h].unitIds (same set, different shape).
  readonly unitSlots: Record<HexId, UnitSlots>;
  readonly mapSize: { width: number; height: number };
  readonly actionHistory: ActionRecord[];
  readonly globalModifiers: Record<string, boolean | number>;
  // ── Modifier pool (ADR-011) — replaces globalModifiers for new mechanics ───
  readonly activeModifiers: readonly ActiveModifier[];
  readonly log: string[];
  readonly worldgen?: Required<WorldgenSettings>;
  /** Present when this state was bootstrapped from a compiled rules pack. */
  readonly rules?: GameRulesMetadata;
  /**
   * Deterministic runtime projection derived from the compiled pack. This is
   * gameplay data, not save identity metadata; replay rebuilds it from rules.
   */
  readonly runtimeContent?: PackRuntimeContent;
  /**
   * Deterministic PRNG seed. The ONLY source of randomness in the engine.
   * Math.random() is FORBIDDEN. Use helpers/prng.ts instead.
   */
  readonly randomSeed: number;
  /** Monotonic counter for city ID generation. Stored in state so replays produce identical IDs. */
  readonly nextCityId: number;
}

/** Helper to get the active player from state. */
export function getActivePlayer(state: GameState): Player {
  return state.players[state.activePlayerIndex];
}

// ─── 5. COMMANDS (Discriminated Union) ───────────────────────────────────────

export interface MoveUnitCommand {
  readonly type: "MOVE_UNIT";
  readonly unit_id: string;
  readonly target_hex: HexId;
}

export interface FoundCityCommand {
  readonly type: "FOUND_CITY";
  readonly unit_id: string;
  readonly city_name: string;
}

export interface AttackCommand {
  readonly type: "ATTACK";
  readonly attacker_id: string;
  readonly target_id: string;
}

export interface EndTurnCommand {
  readonly type: "END_TURN";
}

export interface BuildImprovementCommand {
  readonly type: "BUILD_IMPROVEMENT";
  readonly hex_id: HexId;
  readonly improvement_type: ImprovementType;
}

export interface AddTagCommand {
  readonly type: "ADD_TAG";
  readonly unit_id: string;
  readonly tag: string;
}

export interface SetGlobalModifierCommand {
  readonly type: "SET_GLOBAL_MODIFIER";
  readonly key: string;
  readonly value: boolean | number;
}

export interface PlaceDistrictCommand {
  readonly type: "PLACE_DISTRICT";
  readonly playerId: string;
  readonly cityId: string;
  readonly districtType: DistrictType;
  readonly targetHex: HexCoordinate;
}

export interface SwapPoliciesCommand {
  readonly type: "SWAP_POLICIES";
  readonly playerId: string;
  /** Complete new slot configuration — replaces the current slottedCards wholesale. */
  readonly slottedCards: readonly SlottedCard[];
}

export interface SetResearchCommand {
  readonly type:   "SET_RESEARCH";
  readonly tree:   "science" | "culture";
  readonly nodeId: string;
}

export interface ImproveTileCommand {
  readonly type:             "IMPROVE_TILE";
  readonly unit_id:          string;
  readonly hex_id:           HexId;
  readonly improvement_type: ImprovementType;
}

export interface HarvestFeatureCommand {
  readonly type:    "HARVEST_FEATURE";
  readonly unit_id: string;
  readonly hex_id:  HexId;
}

export interface HarvestResourceCommand {
  readonly type:    "HARVEST_RESOURCE";
  readonly unit_id: string;
  readonly hex_id:  HexId;
}

export interface DeclareWarCommand {
  readonly type:           "DECLARE_WAR";
  readonly targetPlayerId: string;
  readonly warType:        "SURPRISE" | "FORMAL";
}

export interface QueueProductionCommand {
  readonly type: "QUEUE_PRODUCTION";
  readonly cityId: string;
  readonly item: QueueProductionItemInput;
}

export interface SetWorkedTilesCommand {
  readonly type: "SET_WORKED_TILES";
  readonly cityId: string;
  /** Non-center plots only. The command replaces the assignment atomically. */
  readonly workedTileIds: readonly HexId[];
}

export type Command =
  | MoveUnitCommand
  | FoundCityCommand
  | AttackCommand
  | EndTurnCommand
  | BuildImprovementCommand
  | AddTagCommand
  | SetGlobalModifierCommand
  | PlaceDistrictCommand
  | SwapPoliciesCommand
  | SetResearchCommand
  | ImproveTileCommand
  | HarvestFeatureCommand
  | HarvestResourceCommand
  | DeclareWarCommand
  | QueueProductionCommand
  | SetWorkedTilesCommand;

// ─── 6. GAME ACTION — The LLMable Template ──────────────────────────────────

/**
 * Validation result returned by GameAction.validate().
 * Pre-conditions are checked BEFORE any state mutation.
 */
export type ValidationResult =
  | { readonly valid: true }
  | { readonly valid: false; readonly reason: string };

/**
 * The standard action template. Every game mechanic exports one of these.
 *
 * LLM INSTRUCTIONS:
 *   1. `id` — must match the Command["type"] string.
 *   2. `validate` — pure logic, no state changes. Return { valid: false, reason } on failure.
 *   3. `perform` — returns a NEW GameState with the mutation applied.
 *      Never import React. Never call Math.random(). Use helpers.
 *
 * @template P — the Command params type (e.g., MoveUnitCommand)
 */
export interface GameAction<P extends { readonly type: string }> {
  readonly id: P["type"];
  readonly validate: (state: GameState, params: P) => ValidationResult;
  readonly perform: (state: GameState, params: P) => GameState;
}

// ─── 7. ADJACENCY SOLVER TYPES ───────────────────────────────────────────────
// Defined in types/adjacency.ts (standalone, imports only from @civ/types).
// Re-exported here so that consumers importing from "@civ/logic" or
// from "../types" in action/system handlers get everything in one place.

export type {
  YieldMap,
  AdjacencyTier,
  AdjacencyCondition,
  AdjacencyRule,
  AdjacencyDictionary,
} from "./types/adjacency";
export { TIER_MULTIPLIER } from "./types/adjacency";
