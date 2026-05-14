---
id: T-P030
domain: portal
title: Expose advanced worldgen controls for compositing, climate, tectonics, and lakes
status: done
priority: normal
depends_on: [T-P020, T-L140, T-L141, T-L142, T-L143]
blocks: []
claimed_by: c394-civ-port-web
linked_debt: []
linked_adr: [ADR-003]
created: 2026-05-13
updated: 2026-05-14
completed_date: 2026-05-14
---

# T-P030: Advanced Worldgen Controls for Compositing and Climate

Surface the new generator controls in Mapgen Studio without jumping straight to
a full node editor.

## Scope

- Add expert-mode controls for landmass compositing, equator thickness,
  tectonic density, mountain falloff, and inland lake variety
- Keep recipe import/export as the canonical saved-generator representation
- Update comparison and stage-preview flows so the new settings can be
  inspected without leaving `/play`
- Preserve the existing recommendation against shipping a full node graph until
  the advanced control surface proves insufficient

## Relevant Files

- `apps/portal/src/components/MapgenSidebar.tsx`
- `apps/portal/src/lib/worldgenStudio.ts`
- `apps/portal/src/lib/worldgenShare.ts`
- `apps/portal/src/app/play/page.tsx`

## Acceptance Criteria

- Expert mode can edit the new worldgen controls without JSON hand-editing
- Recipe import/export and saved generators preserve the new settings
- Comparison view and preview updates stay compatible with the extended surface
- The portal remains the UI layer only; worldgen rules stay in `@civ/logic`

## Completion Notes

- Expert mode now exposes grouped controls for landmass compositing, climate and
  rainforest tuning, tectonic plate density, mountain falloff, and inland lake
  variety.
- Canonical recipe links and saved generators remain the source of truth for
  sharing and reapplying generated worlds.
- `/play` URL recipe sync now watches the extended worldgen settings so
  advanced recipe links update the active preview.
