---
id: T-E120
domain: engine
title: Distinguish city borders from terrain edge overlays
status: done
priority: normal
depends_on: [T-E119]
blocks: []
claimed_by: civ-port-web@HEAD
completed_date: 2026-05-18
adr_impact: [ADR-003, ADR-007]
linked_debt: []
linked_adr: [ADR-003, ADR-007]
created: 2026-05-18
updated: 2026-05-18
---

# T-E120: Distinguish City Borders From Terrain Edge Overlays

Implement a bounded visual differentiation pass so city ownership borders stop
reading like the same overlay language used for rivers and cliffs.

## Result

Reworked the city ownership overlay so it now renders as an inset band inside
the owned tile instead of hugging the exact shared edge used by terrain
overlays.

The renderer still uses the canonical `@civ/math` visible-side strip geometry,
but it now stitches together the inner rails of two strip samples to create a
spatial gap between terrain edges and political borders.

Cliff overlays were also toned down materially so they read more like embedded
terrain relief and less like emissive UI strokes, while river placement and
behavior stayed unchanged.

## Scope

- Keep using the canonical visible-side strip geometry from `@civ/math`
- Inset city borders inside the owned tile instead of hugging the shared edge
- Tone cliff overlays down so they read as terrain, not UI
- Leave portal IPC, `/play`, and gameplay ownership logic unchanged

## Acceptance Criteria

- City borders render as inset ownership strokes rather than edge-hugging terrain lines
- Rivers remain unchanged in placement and general read
- Cliffs feel less emissive and less UI-like than the city border treatment
- Existing sandbox scenarios still render and build cleanly

## Verification

- `pnpm --filter @civ/engine typecheck`
- `pnpm --filter @civ/engine build`
- Reopened the sandbox in a fresh browser session and confirmed both
  `City Border Visual Sandbox` and `River Edge Viewer` still load after the
  overlay changes
