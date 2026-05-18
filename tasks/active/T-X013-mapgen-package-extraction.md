---
id: T-X013
domain: cross
title: Extract mapgen runtime utilities out of @civ/math into a dedicated package
status: blocked
priority: normal
depends_on: [T-L150, T-L151]
blocks: []
claimed_by: null
linked_debt: []
linked_adr: [ADR-001, ADR-005, ADR-007]
created: 2026-05-16
updated: 2026-05-16
---

# T-X013: `@civ/mapgen` Package Extraction

`mapgen-platform.md` recommends splitting `packages/math` into:

- coordinate/render math needed by the engine
- mapgen runtime utilities needed by logic/worldgen

Right now those concerns still live together, which keeps engine consumers
closer than necessary to noise and buffer-encoding internals.

## Scope

- Create a dedicated package for worldgen-specific helpers such as noise,
  substreams, and buffer-encoding/runtime utilities
- Leave `@civ/math` focused on coordinate transforms, hex geometry, and
  renderer-facing buffer layout constants
- Update imports in logic, engine, and any protocol helpers to reflect the new
  boundary without changing seeded output
- Document the package split and migration rules for future mapgen work

## Relevant Files

- `packages/math/src/`
- `packages/logic/src/worldgen/`
- `apps/engine/src/`
- `pnpm-workspace.yaml`
- `docs/architecture/mapgen-platform.md`

## Acceptance Criteria

- Engine-only code no longer depends on worldgen-noise/runtime helpers
- Logic/worldgen imports remain deterministic and test-backed after the split
- The new package boundary is obvious enough that future mapgen work does not
  drift back into `@civ/math`
