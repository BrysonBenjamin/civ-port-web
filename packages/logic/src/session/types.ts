import type { CompiledRuleset } from "@civ/rules/types";
import type { WorldgenRecipe, WorldgenSettings } from "@civ/types";
import type { Command, GameRulesMetadata, GameState } from "../types";
import type { GeneratedWorldSnapshot } from "../worldgen/types";

export const GAME_SESSION_FORMAT = "civ-game-session" as const;
export const GAME_SESSION_VERSION = 2 as const;
export const GAME_SAVE_FORMAT = "civ-game-save" as const;
export const GAME_SAVE_VERSION = 2 as const;
export const GAME_STATE_HASH_VERSION = 1 as const;
export const MAX_GAME_MAP_DIMENSION = 512;
export const MAX_GAME_MAP_TILES = 262_144;

export interface GameMapDimensions {
  readonly width: number;
  readonly height: number;
}

export interface GameSessionInitialConfig {
  readonly worldgenRecipe: WorldgenRecipe;
  readonly mapDimensions: GameMapDimensions;
}

export interface GameSession {
  readonly format: typeof GAME_SESSION_FORMAT;
  readonly version: typeof GAME_SESSION_VERSION;
  readonly rules: GameRulesMetadata;
  readonly initial: GameSessionInitialConfig;
  /** Complete replay log; unlike GameState.actionHistory, this is never capped. */
  readonly commands: readonly Command[];
  readonly state: GameState;
  readonly stateHash: string;
}

export interface CreateGameSessionOptions {
  readonly rules: CompiledRuleset;
  readonly worldgen?: WorldgenSettings;
  /** A generated snapshot may be supplied to make this exact world authoritative. */
  readonly worldSnapshot?: GeneratedWorldSnapshot;
}

export interface ReplayGameCommandsOptions {
  readonly rules: CompiledRuleset;
  readonly worldgenRecipe: WorldgenRecipe;
  readonly mapDimensions: GameMapDimensions;
  readonly commands: readonly Command[];
}

export interface GameSave {
  readonly format: typeof GAME_SAVE_FORMAT;
  readonly version: typeof GAME_SAVE_VERSION;
  readonly rules: GameRulesMetadata;
  readonly initial: GameSessionInitialConfig;
  readonly commands: readonly Command[];
  readonly stateHash: string;
}

export interface GameSaveValidationIssue {
  readonly path: readonly (string | number)[];
  readonly code: string;
  readonly message: string;
}

export interface GameSessionIssue {
  readonly code: string;
  readonly message: string;
}
