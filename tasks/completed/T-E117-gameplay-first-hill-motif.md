---
id: T-E117
domain: engine
title: Replace contour-first hills with gameplay-first hill motif and relief read
status: done
priority: high
depends_on: [T-E116, T-E028, T-X006]
blocks: []
claimed_by: codex/analyze-cloudflare-deployment
completed_date: 2026-05-14
linked_debt: []
linked_adr: [ADR-005, ADR-006, ADR-011]
created: 2026-05-14
updated: 2026-05-14
---

# T-E117: Gameplay-First Hill Motif and Relief Read Pass

## Result

Replaced the recent contour-first hill treatment with a gameplay-first pass that
leans on a stable crest-and-terrace motif, a clearer hill silhouette, and
hill-aware clutter placement that leaves a visible crest window on wooded tiles.

The hill material no longer depends on dark perimeter outlines as the dominant
read. Instead, hills now use an internal top-surface motif with a primary crest
band, a secondary terrace band, a lighter worn cap, and a subtler lee-side
shoulder break.

The single-tile review harness now includes flat and mountain comparison presets
alongside the existing bare, wooded, and rainforest hill presets so the new
motif can be judged against both flat land and mountains.

## Scope

- Rework the TSL hill surfacing path around crest and terrace bands
- De-emphasize the prior contour-heavy hill language
- Retune hill-grade woods and rainforest placement to preserve a crest window
- Extend the single-tile review flow for flat, hill, wooded, rainforest, and mountain comparison

## Acceptance Criteria

- Hills are readable at gameplay zoom through motif and relief rather than lighting tricks
- Wooded and rainforest hills preserve a visible hill cue instead of reading as pure forest
- Snow and tundra hills keep restrained contrast without muddy dark bands
- Mountains remain a separate silhouette-first class with no hill motif reuse

## Verification

- `pnpm --filter @civ/engine build`
- `git diff --check`
- Reloaded the local `/play` shell in Playwright and confirmed the page loads without console errors; WebGPU iframe capture remained black in Playwright screenshots, so final visual judgment should continue in the live in-app browser or sandbox review flow
