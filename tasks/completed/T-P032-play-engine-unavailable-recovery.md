---
id: T-P032
domain: portal
title: Harden /play engine bootstrap and add regression coverage
status: done
priority: high
depends_on: []
blocks: []
claimed_by: codex/analyze-cloudflare-deployment
linked_debt: []
linked_adr: [ADR-003]
created: 2026-05-14
updated: 2026-05-14
completed_date: 2026-05-14
---

# T-P032: Harden /play engine bootstrap and add regression coverage

Fix `/play` blank-map failures caused by a missing engine iframe target and add
portal-local tests that cover the unreachable-engine path.

## Scope

- Add explicit root-level dev scripts for portal-only, engine-only, and full
  `/play` local startup.
- Replace the old passive offline hint with an explicit, recoverable
  `Engine unavailable` overlay in the portal engine shell.
- Keep `/play` world generation and protocol behavior unchanged.
- Add portal-local unit and browser smoke coverage for the missing-engine case.

## Acceptance

- `/play` shows a clear recovery overlay when the engine iframe target is
  unreachable instead of exposing the raw browser error page.
- The overlay includes local startup guidance for `localhost` engine URLs and a
  manual `Retry now` action while automatic retries continue in the background.
- `pnpm dev:play` starts the full portal + engine stack from the repo root.
- Portal-local tests cover unreachable, retry, and recovery flows.

## Verification

- `pnpm --filter @civ/portal typecheck`
- `pnpm --filter @civ/portal test`
- `pnpm --filter @civ/portal test:e2e`
- `git diff --check`
