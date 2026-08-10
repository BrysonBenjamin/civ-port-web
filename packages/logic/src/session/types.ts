import type { CompiledRuleset } from "@civ/rules/types";
import type { WorldgenRecipe, WorldgenSettings } from "@civ/types";
import type { Command, GameRulesMetadata, GameState } from "../types";

export const GAME_SESSION_FORMAT = "civ-game-session" as const;
export const GAME_SESSION_VERSION = 1 as const;
export const GAME_SAVE_FORMAT = "civ-game-save" as const;
export const GAME_SAVE_VERSION = 1 as const;

export interface GameSessionInitialConfig {
  readonly worldgenRecipe: WorldgenRecipe;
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
}

export interface ReplayGameCommandsOptions {
  readonly rules: CompiledRuleset;
  readonly worldgenRecipe: WorldgenRecipe;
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
