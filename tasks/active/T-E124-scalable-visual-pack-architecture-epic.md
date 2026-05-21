---
id: T-E124
domain: engine
title: EPIC: Architect a scalable visual-pack and content-rendering structure
status: todo
task_type: epic
priority: high
depends_on: [T-X017, T-X018]
blocks: []
claimed_by: null
linked_debt: []
linked_adr: [ADR-005, ADR-006, ADR-007]
created: 2026-05-20
updated: 2026-05-20
---

# T-E124: EPIC — Scalable Visual-Pack Architecture

This epic exists so renderer architecture is treated as its own deliverable,
not as an afterthought inside content-coverage tasks.

## Why This Exists

`T-E122` is about outcome coverage: render the full gameplay-relevant world
surface. It should not also be responsible for defining the long-term code
structure that makes multi-pack rendering maintainable.

The repo already has a meaningful visual-pack surface:

- pack manifests and contract modes in `packages/assets/src/visualPacks.ts`
- render-profile routing in `apps/engine/src/environments/shared/renderProfiles.ts`
- pack-specific behavior scattered across engine components like `TileGrid`,
  `UnitManager`, `CityBorderOverlay`, `ClutterInstanced`, and low-poly prop
  helpers

Without a dedicated architecture track, future packs and content passes are
likely to turn into condition-heavy branching spread across many files.

## Scope

- Define a scalable engine structure for visual packs, themes, asset mappings,
  and content renderers
- Reduce scattered `if profile === ...` branching where a registry, strategy,
  or adapter seam would scale better
- Separate pack-level style decisions from content-coverage decisions
- Make feature/resource/improvement/unit/city-center rendering extensible per
  pack without duplicating whole rendering pipelines unnecessarily
- Keep the engine display-only and avoid introducing gameplay logic into visual
  adapters

## Target Architecture Questions

- What is pack-global vs content-pass-local?
- Where do pack themes live versus asset mappings?
- How should required packs differ from reference or experimental packs?
- How do we add a new pack without touching every renderer file?
- How do we express pack-specific overrides for features, resources,
  improvements, units, borders, yields, and overlays?

## Implementation Decomposition

- `T-E136` — extract the visual-pack adapter and strategy seam (`wave-1`,
  foundation)
- `T-E137` — create shared content-family registries for terrain themes,
  features, resources, improvements, borders, yields, and city cues
  (`wave-1`, foundation)
- `T-E138` — separate theme tokens and material policy from content-pass
  implementation details (`wave-1`, foundation)
- `T-E139` — define support semantics and override rules for required,
  reference, and experimental packs (`wave-1`, foundation)
- `T-E140` — document the visual-pack extension model and minimum integration
  steps (`wave-1`, foundation)
- `T-E141` — add manifest-driven QA hooks consumed by readability, coverage,
  and fixture tasks (`wave-1`, foundation)

## Acceptance Criteria

- Adding a new visual pack does not require editing a large number of unrelated
  renderer files
- Pack manifests, coverage rules, and renderer behavior align around a clear
  extension model
- Required, reference, and experimental packs have explicit support semantics
- `T-E122` and related coverage tasks can build on stable rendering seams
  instead of growing new ad hoc branches
