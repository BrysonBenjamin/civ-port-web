---
id: T-E116
domain: engine
title: Sharpen hill identity with contour-first surfacing and hill-aware clutter
status: done
priority: high
depends_on: [T-E115, T-E028, T-X006]
blocks: []
claimed_by: codex/analyze-cloudflare-deployment
completed_date: 2026-05-14
linked_debt: []
linked_adr: [ADR-005, ADR-006, ADR-011]
created: 2026-05-14
updated: 2026-05-14
---

# T-E116: Contour-First Hill Identity Pass With Hill-Aware Clutter

## Result

Sharpened the existing hill surfacing pass so hills read more clearly through a
stronger crown/shoulder contour band, clearer worn-cap highlight, and a more
off-center hill landform shape.

Shared hill-grade relief detection now lives in the engine tile-placement
helpers and drives both clutter placement and terrain thresholds, which keeps
tree placement aligned with the same hill-vs-flat decision used by the render
path.

The biome inspector now exposes bare, wooded, and rainforest hill presets so
the contour pass can be reviewed with and without clutter on legal terrain
combinations.

## Scope

- Strengthen crown and shoulder contour read in the existing TSL terrain path
- Shift hill forms toward off-center crowns and mild ridge bias
- Share hill-grade relief classification between terrain and clutter placement
- Add hill-aware woods and rainforest placement rules
- Extend the biome inspector with bare, wooded, and rainforest hill presets

## Acceptance Criteria

- Hills are identifiable from flat land at normal zoom before props dominate
- Tree-covered hill tiles still expose a readable crown contour
- Snow and tundra hills stay readable without muddy contrast
- Mountains and non-hill feature treatments remain visually distinct

## Verification

- `pnpm --filter @civ/engine build`
- `git diff --check`
- Reloaded the local `/play` scene in the in-app browser and confirmed the map still renders with the updated hill path
