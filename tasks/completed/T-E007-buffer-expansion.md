---
id: T-E007
domain: engine
title: Implement ADR-005 buffer expansion — 4 to 6 floats per tile
status: done
priority: high
completed_date: 2026-04-28
adr_impact: [ADR-005]
linked_debt: []
linked_adr: [ADR-005]
created: 2026-04-27
updated: 2026-04-28
---

# T-E007: ADR-005 Buffer Expansion (4→6 floats/tile)

Expanded the shared GPU tile buffer from 4 floats to 6 floats per tile by
adding `elevation` and `featureType` slots in `packages/math/src/bufferMath.ts`
and updating `apps/engine/src/TileGrid.tsx` to consume the new stride through
paired `vec3` chunks.

This checkout no longer contained the `HeightmapCompute.ts` path referenced by
the original task notes, so the completion work also reconciled the ADR and
engine docs to the live TSL-only renderer implementation instead of inventing an
unused compute module.
