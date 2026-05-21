## Target branch

> ⚠️ PRs should target **`develop`**, not `main`. Only `develop → main` promotions are the exception.

## Summary

<!-- What changed and why? 1-3 bullet points. -->

-

## Task

<!-- Link the task file: e.g. tasks/active/T-P015-minimap-component.md -->

## Test plan

<!-- How was this verified? -->

- [ ] `pnpm typecheck` passes with no new errors
- [ ] `pnpm lint` passes with no new errors
- [ ] `cd packages/logic && pnpm test` passes (if logic was touched)
- [ ] Manually tested in browser at `localhost:3000` / `pnpm dev:play`

## Domain checklist

<!-- Tick every item that applies to your change. -->

**Branch hygiene**
- [ ] Feature branch was based from `develop`
- [ ] PR targets `develop`

**Logic (`packages/logic`)**
- [ ] No `Math.random()` — uses `PRNG.nextRandom()` (ADR-001)
- [ ] No state mutation — spread operators only (ADR-001)
- [ ] New actions registered in `actions/registry.ts` (ADR-002)
- [ ] New systems added to `SYSTEM_PIPELINE` (ADR-002)

**Portal (`apps/portal`)**
- [ ] `@civ/logic` accessed only through `useGameStore.ts`
- [ ] Camera/render state in `gameStore.ts` (ADR-004)
- [ ] IPC via `IpcMessage` union from `@civ/protocol` (ADR-003)
- [ ] No hardcoded URLs — `process.env.NEXT_PUBLIC_*` only

**Engine (`apps/engine`)**
- [ ] Shaders use TSL nodes, not GLSL (ADR-006)
- [ ] Hex projection: `x = 1.5·q·SIZE`, `z = √3·(r+q/2)·SIZE` (ADR-007)
- [ ] Engine stays display-only — no game logic (ADR-003)
