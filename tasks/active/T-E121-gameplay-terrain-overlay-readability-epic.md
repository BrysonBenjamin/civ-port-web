---
id: T-E121
domain: engine
title: EPIC: Complete gameplay-ready terrain and overlay readability
status: todo
task_type: epic
priority: high
depends_on: [T-X017, T-X018]
blocks: []
claimed_by: null
linked_debt: [D-010]
linked_adr: [ADR-005, ADR-006, ADR-007]
created: 2026-05-20
updated: 2026-05-20
---

# T-E121: EPIC — Gameplay Terrain and Overlay Readability

This epic covers the remaining visual-language work needed for the engine to
feel gameplay-readable at a glance, not just technically rendered.

## Why This Exists

The renderer has already made major progress on relief identity, production
profiles, and the low-poly demo track, but Phase 1 is not complete while core
terrain, fog, water, ownership, and interaction overlays still need deliberate
unification into a stable gameplay look.

## Scope

- Finalize terrain readability across the current visual-pack surface used in
  sandbox and `/play`
- Treat `lowPolyFacets` as the current required pack contract and keep
  `gameDemo`, `production`, and `default` readable as reference/baseline packs
- Keep experimental packs reviewable without forcing them to meet the same
  polish bar as the required pack
- Improve water, coast, lake, river, and cliff visual separation
- Tighten fog-of-war, visibility, and ownership overlay clarity
- Improve hover, selection, focus, and border readability at gameplay camera
  distances
- Establish clear contrast rules for overlay-on-terrain combinations

## Current Visual-Pack Context

The current visual-pack layer already exists in `packages/assets/src/visualPacks.ts`
and includes:

- required: `lowPolyFacets`
- reference/baseline: `gameDemo`, `production`, `default`
- experimental: `reliefBakedAtlas`, `reliefSplatLite`, `reliefMeshStamps`,
  `reliefImpostorRamp`, `lowPolyTokens`

This epic should evaluate readability with that explicit pack taxonomy in mind
instead of treating every look as an equal-priority shipping target.

## Implementation Decomposition

- `T-E125` — build the pack-tier terrain readability audit matrix (`wave-1`,
  foundation)
- `T-E126` — improve water, coast, lake, river, and cliff separation for the
  required pack with reference-pack parity checks (`wave-2`, coverage)
- `T-E127` — tighten fog, visibility, ownership, and border contrast rules
  across supported packs (`wave-2`, coverage)
- `T-E128` — improve hover, selection, focus, and interaction cues for
  gameplay camera defaults and `/play` (`wave-2`, coverage)
- `T-E129` — close the readability fixture loop and checklist coverage tied to
  `T-X018` (`wave-2`, foundation)

## Acceptance Criteria

- The required `lowPolyFacets` pack is easy to read for terrain, relief,
  water, and ownership state without opening debug tooling
- The reference packs `gameDemo`, `production`, and `default` remain readable
  enough to serve as comparison baselines
- Overlay modes remain legible across the actively supported pack set
- Sandbox review scenarios exist for terrain, fog, ownership, and interaction
  readability
- The work stays within the engine display-only boundary and does not widen
  gameplay ownership
