import { hashRulesValue } from "@civ/rules/compiler";
import type { CompiledRuleset } from "@civ/rules/types";
import {
  WORLDGEN_RECIPE_VERSION,
  type WorldgenRecipe,
  type WorldgenSettings,
} from "@civ/types";
import {
  createGameRulesMetadata,
  resolvePackBootstrapBinding,
  rulesMetadataMatches,
} from "../rules/runtimeBinding";
import { createInitialStateFromSnapshot } from "../state/bootstrap";
import { produceNextState } from "../state/store";
import type { Command, GameRulesMetadata, GameState } from "../types";
import {
  compileWorldgenRecipe,
  generateWorldSnapshotFromRecipe,
  normalizeWorldgenRecipe,
  WorldgenRecipeValidationError,
} from "../worldgen/recipe";
import type { GeneratedWorldSnapshot } from "../worldgen/types";
import {
  GAME_SAVE_FORMAT,
  GAME_SAVE_VERSION,
  GAME_SESSION_FORMAT,
  GAME_SESSION_VERSION,
  GAME_STATE_HASH_VERSION,
  MAX_GAME_MAP_DIMENSION,
  MAX_GAME_MAP_TILES,
  type CreateGameSessionOptions,
  type GameMapDimensions,
  type GameSave,
  type GameSession,
  type GameSessionInitialConfig,
  type GameSessionIssue,
  type ReplayGameCommandsOptions,
} from "./types";

export class GameSessionError extends Error {
  readonly issues: readonly GameSessionIssue[];

  constructor(issues: readonly GameSessionIssue[]) {
    super(issues.map((issue) => issue.message).join("; "));
    this.name = "GameSessionError";
    this.issues = issues;
  }
}

function canonicalWorldgenRecipe(
  settings: WorldgenSettings,
): WorldgenRecipe {
  const result = normalizeWorldgenRecipe({
    version: WORLDGEN_RECIPE_VERSION,
    worldgen: settings,
    passes: [],
  });
  if (!result.ok || result.recipe === undefined) {
    throw new WorldgenRecipeValidationError(result.issues ?? []);
  }
  return result.recipe;
}

function normalizeExistingWorldgenRecipe(recipe: WorldgenRecipe): WorldgenRecipe {
  const result = normalizeWorldgenRecipe(recipe);
  if (!result.ok || result.recipe === undefined) {
    throw new WorldgenRecipeValidationError(result.issues ?? []);
  }
  return result.recipe;
}

function assertBoundRules(
  actual: GameRulesMetadata | undefined,
  expected: GameRulesMetadata,
): void {
  if (actual === undefined || !rulesMetadataMatches(actual, expected)) {
    throw new GameSessionError([
      {
        code: "rules_binding_mismatch",
        message: "Game state rules identity does not match the session rules identity.",
      },
    ]);
  }
}

function canonicalStateValue(state: GameState): unknown {
  const serialized = JSON.stringify(state);
  if (serialized === undefined) {
    throw new GameSessionError([
      {
        code: "non_serializable_state",
        message: "Game state could not be serialized for deterministic hashing.",
      },
    ]);
  }
  return JSON.parse(serialized) as unknown;
}

function deepFreeze<T>(value: T, seen = new WeakSet<object>()): T {
  if (typeof value !== "object" || value === null || seen.has(value)) {
    return value;
  }
  seen.add(value);
  for (const nested of Object.values(value as Record<string, unknown>)) {
    deepFreeze(nested, seen);
  }
  return Object.freeze(value);
}

function cloneAndFreezeJson<T>(value: T, label: string): T {
  const serialized = JSON.stringify(value);
  if (serialized === undefined) {
    throw new GameSessionError([
      {
        code: "non_serializable_session_input",
        message: `${label} is not JSON-serializable.`,
      },
    ]);
  }
  return deepFreeze(JSON.parse(serialized) as T);
}

export function hashGameState(state: GameState): string {
  return hashRulesValue({
    format: "civ-game-state-hash",
    version: GAME_STATE_HASH_VERSION,
    state: canonicalStateValue(state),
  });
}

function canonicalMapDimensions(
  dimensions: GameMapDimensions,
): GameMapDimensions {
  const validDimension = (value: number) =>
    Number.isFinite(value)
    && Number.isInteger(value)
    && value >= 1
    && value <= MAX_GAME_MAP_DIMENSION;
  if (
    !validDimension(dimensions.width)
    || !validDimension(dimensions.height)
    || dimensions.width * dimensions.height > MAX_GAME_MAP_TILES
  ) {
    throw new GameSessionError([
      {
        code: "invalid_map_dimensions",
        message: `Map dimensions must be positive integers no larger than ${MAX_GAME_MAP_DIMENSION} per axis and ${MAX_GAME_MAP_TILES} total tiles.`,
      },
    ]);
  }
  return Object.freeze({
    width: dimensions.width,
    height: dimensions.height,
  });
}

function assertWorldSnapshotMatches(
  snapshot: GeneratedWorldSnapshot,
  dimensions: GameMapDimensions,
  worldgen: Required<WorldgenSettings>,
): void {
  const issues: GameSessionIssue[] = [];
  if (
    snapshot.width !== dimensions.width
    || snapshot.height !== dimensions.height
    || Object.keys(snapshot.map).length !== dimensions.width * dimensions.height
  ) {
    issues.push({
      code: "world_snapshot_dimensions_mismatch",
      message: "The supplied world snapshot does not match its authoritative map dimensions.",
    });
  }
  if (JSON.stringify(snapshot.worldgen) !== JSON.stringify(worldgen)) {
    issues.push({
      code: "world_snapshot_settings_mismatch",
      message: "The supplied world snapshot does not match the canonical worldgen recipe.",
    });
  }
  if (issues.length > 0) {
    throw new GameSessionError(issues);
  }
}

function createSessionRecord(
  rules: GameRulesMetadata,
  initial: GameSessionInitialConfig,
  commands: readonly Command[],
  state: GameState,
): GameSession {
  const immutableRecipe = Object.isFrozen(initial.worldgenRecipe)
    ? initial.worldgenRecipe
    : cloneAndFreezeJson(initial.worldgenRecipe, "Worldgen recipe");
  const immutableDimensions = canonicalMapDimensions(initial.mapDimensions);
  return Object.freeze({
    format: GAME_SESSION_FORMAT,
    version: GAME_SESSION_VERSION,
    rules,
    initial: Object.freeze({
      worldgenRecipe: immutableRecipe,
      mapDimensions: immutableDimensions,
    }),
    commands: Object.freeze([...commands]),
    state,
    stateHash: hashGameState(state),
  });
}

function createGameSessionFromRecipe(
  ruleset: CompiledRuleset,
  worldgenRecipe: WorldgenRecipe,
  mapDimensions: GameMapDimensions,
  worldSnapshot?: GeneratedWorldSnapshot,
): GameSession {
  const binding = resolvePackBootstrapBinding(ruleset);
  const compiledWorldgen = compileWorldgenRecipe(worldgenRecipe);
  const dimensions = canonicalMapDimensions(mapDimensions);
  const snapshot = worldSnapshot ?? generateWorldSnapshotFromRecipe(
    dimensions.width,
    dimensions.height,
    worldgenRecipe,
  );
  assertWorldSnapshotMatches(snapshot, dimensions, compiledWorldgen.worldgen);
  const state = createInitialStateFromSnapshot(
    snapshot,
    compiledWorldgen.worldgen,
    ruleset,
  );
  const rules = binding.metadata;
  assertBoundRules(state.rules, rules);
  return createSessionRecord(
    rules,
    { worldgenRecipe, mapDimensions: dimensions },
    [],
    state,
  );
}

export function createGameSession(
  options: CreateGameSessionOptions,
): GameSession {
  const worldgenRecipe = canonicalWorldgenRecipe(
    options.worldgen ?? options.worldSnapshot?.worldgen ?? {},
  );
  const compiledWorldgen = compileWorldgenRecipe(worldgenRecipe);
  const mapDimensions = options.worldSnapshot
    ? {
        width: options.worldSnapshot.width,
        height: options.worldSnapshot.height,
      }
    : {
        width: compiledWorldgen.worldgen.mapSize,
        height: compiledWorldgen.worldgen.mapSize,
      };
  return createGameSessionFromRecipe(
    options.rules,
    worldgenRecipe,
    mapDimensions,
    options.worldSnapshot,
  );
}

export function dispatchGameSession(
  session: GameSession,
  command: Command,
): GameSession {
  assertBoundRules(session.state.rules, session.rules);
  const actualHash = hashGameState(session.state);
  if (actualHash !== session.stateHash) {
    throw new GameSessionError([
      {
        code: "session_state_hash_mismatch",
        message: `Session state hash mismatch: expected ${session.stateHash}, received ${actualHash}.`,
      },
    ]);
  }
  const immutableCommand = cloneAndFreezeJson(command, "Command");
  const state = produceNextState(session.state, immutableCommand);
  return createSessionRecord(
    session.rules,
    session.initial,
    [...session.commands, immutableCommand],
    state,
  );
}

export function replayGameCommands(
  options: ReplayGameCommandsOptions,
): GameSession {
  const worldgenRecipe = normalizeExistingWorldgenRecipe(options.worldgenRecipe);
  let session = createGameSessionFromRecipe(
    options.rules,
    worldgenRecipe,
    options.mapDimensions,
  );
  for (const command of options.commands) {
    session = dispatchGameSession(session, command);
  }
  return session;
}

export function createGameSave(session: GameSession): GameSave {
  assertBoundRules(session.state.rules, session.rules);
  const actualHash = hashGameState(session.state);
  if (actualHash !== session.stateHash) {
    throw new GameSessionError([
      {
        code: "session_state_hash_mismatch",
        message: "Cannot save a session whose state hash does not match its state.",
      },
    ]);
  }
  return Object.freeze({
    format: GAME_SAVE_FORMAT,
    version: GAME_SAVE_VERSION,
    rules: session.rules,
    initial: session.initial,
    commands: Object.freeze([...session.commands]),
    stateHash: session.stateHash,
  });
}

export function replayGameSave(
  save: GameSave,
  compiledRuleset: CompiledRuleset,
): GameSession {
  const expectedRules = createGameRulesMetadata(compiledRuleset);
  if (!rulesMetadataMatches(save.rules, expectedRules)) {
    throw new GameSessionError([
      {
        code: "save_rules_mismatch",
        message: `Save requires ${save.rules.ruleset} ${save.rules.packHash}, but the supplied ruleset is ${expectedRules.ruleset} ${expectedRules.packHash}.`,
      },
    ]);
  }

  const session = replayGameCommands({
    rules: compiledRuleset,
    worldgenRecipe: save.initial.worldgenRecipe,
    mapDimensions: save.initial.mapDimensions,
    commands: save.commands,
  });
  if (session.stateHash !== save.stateHash) {
    throw new GameSessionError([
      {
        code: "replay_state_hash_mismatch",
        message: `Replay produced ${session.stateHash}, expected ${save.stateHash}.`,
      },
    ]);
  }
  return session;
}
