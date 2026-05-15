---
id: T-E115
domain: engine
title: Painterly hill crown contours and procedural hill texturing
status: done
priority: normal
depends_on: [T-E101, T-E028, T-X006]
blocks: []
claimed_by: codex/analyze-cloudflare-deployment
completed_date: 2026-05-14
linked_debt: []
linked_adr: [ADR-005, ADR-006, ADR-011]
created: 2026-05-14
updated: 2026-05-14
---

# T-E115: Painterly Hill Crown Contours And Procedural Hill Texturing

## Result

Extended the shared `TileGrid.tsx` TSL terrain path with a dedicated hill
contour overlay pass and procedural cap breakup so hills read with darker
shoulder and crown bands instead of only soft uplift and broad tonal shading.

The sandbox biome inspector now also exposes quick hill presets for plains,
grassland, desert, tundra, and snow so hill surfacing can be reviewed under
identical lighting without depending on seeded worldgen scenes.

## Scope

- Keep the work inside the existing single-mesh TSL terrain material path
- Add a hill-only contour layer with darker, warmer crown and shoulder bands
- Improve hill cap breakup with procedural mottling and worn crown patches
- Expand the biome inspector workflow for fast cross-biome hill tuning
- Avoid new hill texture assets, decals, or separate hill meshes in v1

## Acceptance Criteria

- Hills read as a distinct terrain treatment at gameplay zoom
- Crown and upper-shoulder contour bands are visible without looking inked
- Snow and tundra hills keep biome identity without muddy black outlines
- Mountains, cliffs, marsh, and floodplains do not inherit the hill contour pass

## Verification

- `pnpm --filter @civ/engine build`
- `git diff --check`
