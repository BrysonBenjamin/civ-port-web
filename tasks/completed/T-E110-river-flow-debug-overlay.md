---
id: T-E110
domain: engine
title: Visualize river flow, sources, and sink diagnostics in the sandbox
status: done
priority: normal
depends_on: [T-X009]
blocks: []
claimed_by: codex/t-l115-t-e110-river-parity
completed_date: 2026-05-12
adr_impact: [ADR-001, ADR-003, ADR-007]
linked_debt: []
linked_adr: [ADR-001, ADR-003, ADR-007]
created: 2026-05-10
updated: 2026-05-12
---

# T-E110: River Flow Debug Overlay

The sandbox now visualizes river source-to-sink flow, shows a compact path list,
and exposes per-tile flow progress in the inspector.

## Result

- Hydrology layer rendering now shows a blue-to-green flow gradient
- The sandbox inspector reports source score, path length, flow progress, and
  flow source hexes
- A compact river path list is visible in the sandbox overlay

## Verification

- `pnpm exec vitest run -u tests/riverGeneration.test.ts tests/worldgenGoldenFixtures.test.ts`
- `pnpm --filter @civ/engine typecheck`
