---
id: T-P018
domain: portal
title: Add explicit share-link UX for worldgen
status: done
priority: high
depends_on: []
blocks: []
claimed_by: codex/t-l134-t-l136-t-p018-t-p022
completed_date: 2026-05-12
adr_impact: [ADR-003]
linked_debt: []
linked_adr: [ADR-003]
created: 2026-05-12
updated: 2026-05-12
---

# T-P018: Add Explicit Share-Link UX For Worldgen

Added a first-class share-link flow in `/play` so the current rendered worldgen
can be copied as a canonical URL without relying on the address bar.

## Result

- Added canonical worldgen URL helpers in
  `apps/portal/src/lib/worldgenShare.ts`
- Added a visible share card in `MapgenSidebar` with a read-only URL field,
  copy-to-clipboard action, and status feedback
- Reused the shared parser in `/play` so the share URL and page bootstrap stay
  aligned

## Verification

- `pnpm --filter @civ/portal typecheck`
- `pnpm --filter @civ/logic typecheck`
