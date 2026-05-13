---
id: T-P025
domain: portal
title: Run a node-based worldgen editor spike
status: done
priority: low
depends_on: [T-P019, T-P020]
blocks: []
claimed_by: codex/t-p017-t-p025-mapgen-studio
completed_date: 2026-05-12
linked_debt: []
linked_adr: [ADR-003]
created: 2026-05-12
updated: 2026-05-12
---

# T-P025: Run A Node-Based Worldgen Editor Spike

Completed the node-editor spike and documented the recommendation directly in
Mapgen Studio instead of turning it into a production feature.

## Result

- Added a small spike panel that frames the pipeline as
  `Preset -> Settings -> Capture -> Preview`
- Concluded that grouped expert controls plus canonical recipe import/export
  already cover the authoring use case for now
- Left the portal with a clear no-go recommendation so future work can revisit
  the idea with better evidence

## Verification

- `pnpm --filter @civ/portal typecheck`
- `git diff --check`
