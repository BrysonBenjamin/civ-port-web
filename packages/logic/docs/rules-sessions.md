# Pack-Backed Sessions and Saves

`@civ/logic/session` exposes an opt-in Wave 1 session boundary above the
existing pure command dispatcher. Keeping the session API on a subpath prevents
the compiler and save parser from entering renderer/portal bundles that only
need the core `@civ/logic` barrel. Existing callers can continue to call
`createInitialState` and `produceNextState` directly.

## Start flow

1. `@civ/rules` compiles one or more JSON-backed packs.
2. `resolvePackBootstrapBinding` requires the six canonical yields and the
   `SCENARIO_STANDARD_START` profile.
3. Starting-unit definitions are projected into runtime unit templates. Missing
   fields, unknown runtime fields, wrong definition kinds, or incomplete spawn
   roles fail before a session starts.
4. `createGameSession` writes the selected ruleset, ordered pack ids, and pack
   hash into `GameState.rules`.

The current runtime projection intentionally covers only the standard starting
units. Other registries and the general requirement/effect DSL remain on the
existing logic paths until their own vertical migrations.

## Replay ownership

`GameState.actionHistory` remains capped at 50 entries because it is a gameplay
and UI inspection surface. `GameSession.commands` is the complete immutable
replay log and is never truncated.

Every session state has a deterministic hash built from canonical JSON state.
The hash is an identity/regression primitive, not a cryptographic signature.
Session dispatch verifies the prior hash before applying the next command.

## Save format

Version 1 saves contain only:

- compiled rules identity
- a canonical worldgen recipe
- the complete command log
- the expected final state hash

They do not trust or persist a state snapshot. Restore validates every envelope
and command field, checks the supplied compiled rules identity, rebuilds the
initial state, replays all commands through `produceNextState`, and accepts the
result only when its hash matches the save. Deterministic runtime semantics must
bump the game-rules binding version whenever a compatible replay cannot be
preserved.
