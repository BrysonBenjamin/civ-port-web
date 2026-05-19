---
id: T-X017
domain: cross
title: Develop low poly facets as the demo visual track
status: in-progress
priority: high
depends_on: [T-X016]
blocks: []
claimed_by: codex/relief-visual-performance
linked_debt: [D-010]
linked_adr: [ADR-005, ADR-006, ADR-007]
created: 2026-05-18
updated: 2026-05-18
---

# T-X017: Low Poly Facets Demo Track

Focus the sandbox visual-development work on `lowPolyFacets` as the primary
fast-demo rendering theme and freeze the other experimental relief alternatives
as reference baselines only.

## Scope

- Promote `lowPolyFacets` into `/play` as the default production render look
  while keeping alternate looks available as comparison tools.
- Promote `lowPolyFacets` into a full engine-only theme seam covering terrain,
  fog, ownership, units, resources, improvements, yield chips, and city-center
  cues.
- Add sandbox audit scenarios for feature legality, resource/improvement review,
  and gameplay-complete look-dev.
- Narrow `bench:relief` comparison capture to `default`, `production`,
  `gameDemo`, and `lowPolyFacets`.

## Acceptance

- The primary sandbox render-profile selector centers on the four comparison
  profiles while shelved experiments remain out of the main iteration flow.
- `lowPolyFacets` renders dedicated low-poly props for features, resources,
  improvements, and city centers without relying on the rich GLB clutter path.
- Units, selection rings, borders, cliffs, rivers, yields, and fog all adopt a
  consistent low-poly visual language.
- The low-poly audit scenarios expose the logic-coverage surface described in
  this task for manual review.
- `/play` defaults to `lowPolyFacets`, exposes a render-look lab in the studio
  dock, and preserves the selected look in the URL/share link.
- Engine typecheck/build and portal prep benchmarks still pass.

## Verification

- `pnpm --filter @civ/engine typecheck` — passed
- `pnpm --filter @civ/engine build` — passed
- `pnpm --filter @civ/portal typecheck` — passed
- `pnpm --filter @civ/portal bench:play` — passed
- `pnpm --filter @civ/engine bench:relief` — still flaky as an automated
  Playwright harness; the local Vite bind required escalation and repeated
  WebGPU route changes timed out across profiles, but browser-backed manual
  steady captures for the key comparison routes were recorded successfully
- Browser sanity pass on:
  - `?env=sandbox&scenario=low-poly-gameplay-fixture&renderProfile=lowPolyFacets`
  - `?env=sandbox&scenario=low-poly-feature-legality-review&renderProfile=lowPolyFacets`
  - `?env=sandbox&scenario=low-poly-resource-improvement-gallery&renderProfile=lowPolyFacets`
  - `/play?seed=3465847&wrapped=1` with default `lowPolyFacets`, `gameDemo`,
    and `lowPolyTokens` look switching via the studio dock

## Progress Notes

- This pass is intentionally sandbox-first and keeps protocol contracts
  unchanged.
- Full district/building rendering remains out of scope; city-center cues are
  the bounded settlement representation for this track.
- Added a shared low-poly theme seam plus dedicated low-poly prop rendering for
  features, resources, improvements, and city centers.
- Narrowed the active sandbox render-profile selector to the baseline trio plus
  `lowPolyFacets`, while leaving the shelved variants URL-addressable.
- `/play` now drives `renderProfile` through the page URL, defaults missing or
  invalid values to `lowPolyFacets`, reloads the engine iframe on look changes,
  and surfaces the full render-look lab in the studio dock with explicit
  experimental labeling.
- The `lowPolyFacets` water path now reuses the richer animated ocean/coast/lake
  treatment from the original terrain branch while leaving low-poly land,
  overlays, props, and units intact.
- Browser-backed steady metrics with `perfframes=90`:
  - Relief stress: `default` `73.67ms` mean / `13.57fps`; `production`
    `11.58ms` / `86.34fps`; `gameDemo` `13.23ms` / `75.59fps`;
    `lowPolyFacets` `9.6ms` / `104.19fps`
  - Gameplay fixture: `default` `48.24ms` / `20.73fps`; `production`
    `11.63ms` / `86.01fps`; `gameDemo` `11.22ms` / `89.16fps`;
    `lowPolyFacets` `8.64ms` / `115.8fps`
