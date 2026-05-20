---
id: T-X015
domain: cross
title: Recover production relief visuals with stress performance coverage
status: done
priority: high
depends_on: [T-X014]
blocks: []
claimed_by: codex/relief-visual-performance
completed_date: 2026-05-18
adr_impact: [ADR-003, ADR-005, ADR-006, ADR-007]
linked_debt: [D-010]
linked_adr: [ADR-003, ADR-005, ADR-006]
created: 2026-05-18
updated: 2026-05-18
---

# T-X015: Production Relief Visual Recovery

Revamp the production `/play` relief treatment for hills and mountains without
undoing the PR 36 performance budget work.

## Result

Added a dedicated `gameDemo` render profile that keeps the PR 36 fast terrain
path while giving hills and mountains stronger silhouettes, ridge masks,
directional relief shading, and higher-but-still-bounded prism detail.

The `/play` production engine now defaults to `gameDemo`, while the lower-cost
`production` profile and the richer `default` profile remain available as
comparison baselines in the sandbox.

Added a `Relief Stress Test` sandbox scenario plus URL-selectable sandbox render
profiles so dense hill and mountain maps can be visually compared without
touching portal IPC or gameplay ownership.

Extended the portal benchmark harness with default, max-size, relief-heavy, and
synthetic relief-stress rows so prep and buffer costs stay visible as relief
visuals evolve.

## Scope

- Add a dedicated game-demo relief path for the production renderer rather than
  falling back to the expensive rich terrain shader.
- Keep the terrain geometry budget close to PR 36 while improving hill and
  mountain silhouettes, shading, and biome readability.
- Add stress-test coverage that can compare the existing production relief path
  against the richer demo path on relief-heavy maps.
- Preserve `/play` protocol boundaries and the overlay-only update path.

## Acceptance

- `/play` uses a game-ready relief profile by default.
- Hills read as rolling terrain instead of flat domes.
- Mountains read as sharper high relief without requiring GLB terrain meshes.
- A sandbox stress scenario can exercise dense hill and mountain maps across
  selectable relief profiles.
- Benchmark coverage reports relief-heavy prep/buffer costs alongside the
  existing default and max `/play` worlds.
- Existing engine and portal typechecks pass.

## Verification

- `pnpm --filter @civ/engine typecheck`
- `pnpm --filter @civ/portal typecheck`
- `pnpm --filter @civ/portal bench:play`
- `pnpm --filter @civ/engine build`
- Opened the engine sandbox at `?env=sandbox&scenario=relief-stress-test&renderProfile=gameDemo`
  and confirmed the dense relief map renders without console errors beyond the
  existing Three.js clock deprecation warning.

## Benchmark Notes

- Default `77x48`: `portalPrepMs 121.89`, `portalPrepP95 136.16`,
  `bufferMs 1.08`, `bufferP95 1.39`.
- Max `106x66`: `portalPrepMs 348.15`, `portalPrepP95 378.85`,
  `bufferMs 2.79`, `bufferP95 3.23`.
- Relief-heavy `77x48`: `portalPrepMs 126.66`, `portalPrepP95 129.96`,
  `bufferMs 0.94`, `bufferP95 1.30`.
- Synthetic relief stress `77x48`: `hillTiles 1734`, `mountainTiles 1122`,
  `bufferMs 1.29`, `bufferP95 2.02`.
