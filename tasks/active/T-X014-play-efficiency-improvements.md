---
id: T-X014
domain: cross
title: Improve /play efficiency with a steady-frame performance budget
status: in-progress
priority: high
depends_on: []
blocks: []
claimed_by: codex/t-x012-play-efficiency
linked_debt: [D-010]
linked_adr: [ADR-003, ADR-005, ADR-006]
created: 2026-05-16
updated: 2026-05-17
---

# T-X014: /play Efficiency Improvements

Reduce the cost of the `/play` experience with a measurable focus on steady
frame consistency first, then startup latency and portal-side prep.

## Baseline

- Portal benchmark (`pnpm --filter @civ/portal bench:play`)
  - `77x48` / `3696` tiles: `portalPrepMs` ~`125.14` mean / `138.68` p95
  - `106x66` / `6996` tiles: `portalPrepMs` ~`346.81` mean / `356.63` p95
- Live `/play?seed=42&devhud=1&perf=1`
  - `portalPrepMs` ~`92.6`
  - `loadToPlayMs` ~`727.6`
  - `steadyP95FrameMs` ~`100.5`
  - `meanFps` ~`10.8`
  - `longFramePct` ~`99.58`

## Current Read

`generateWorldSnapshot()` dominates portal prep, but the larger gameplay issue
is engine-side steady-state frame cost. Buffer packing and overlay generation do
not currently justify top priority optimization.

## What to Do

1. Treat `steadyP95FrameMs` as the primary KPI for consistent play, with
   `loadToPlayMs` as the secondary startup KPI.
2. Profile the default `/play` renderer path for likely heavy costs:
   shadow pass, `TileGrid` material complexity, clutter / billboard work, and
   always-on scene updates.
3. Reduce unnecessary cross-frame and cross-iframe work, especially cases where
   overlay-only or preview-only changes resend or rebuild more scene data than
   needed.
4. Keep the new perf harnesses as the source of truth:
   `pnpm --filter @civ/portal bench:play` and `/play?perf=1`.
5. Split follow-up work into narrower engine or portal tasks if one hotspot
   becomes clearly dominant.

## Relevant Files

- `apps/portal/src/app/play/page.tsx`
- `apps/portal/src/lib/playWorldPerf.test.ts`
- `apps/engine/src/environments/shared/EngineViewport.tsx`
- `apps/engine/src/TileGrid.tsx`
- `apps/portal/src/components/EngineProvider.tsx`
- `packages/protocol/src/index.ts`

## Acceptance Criteria

- Default `/play` profiling is repeatable through the benchmark and live perf
  probe without ad hoc manual measurement.
- The default `77x48` map materially improves versus the recorded baseline, with
  special attention to `steadyP95FrameMs` and `longFramePct`.
- Phase 1 target: `steadyP95FrameMs <= 33ms` and `loadToPlayMs <= 600ms` on the
  default `/play` map in the local dev harness.
- Portal prep does not regress beyond the current default-map benchmark budget.
- Any remaining hot paths are called out explicitly with follow-up task IDs or
  linked debt.

## Progress (2026-05-16)

- Added a production-only render profile for `/play` that disables the shadow
  pass while keeping terrain, clutter, and units visible.
- Made production clutter static, skipped hidden yield-billboard batch work,
  and stopped unit instance matrices from updating every frame once units settle.
- Added `UPDATE_OVERLAY` IPC plus in-place `TileGrid` overlay buffer updates so
  layer-only changes no longer rebuild the full scene.
- Updated the production engine handoff to apply incoming scene payloads
  synchronously; this restored `/play` scene boot after the overlay-path work.
- Portal benchmark after the pass:
  - `77x48` / `3696` tiles: `portalPrepMs` ~`103.61` mean / `109.52` p95
  - `106x66` / `6996` tiles: `portalPrepMs` ~`275.96` mean / `287.70` p95
- Live `/play?seed=42&devhud=1&perf=1` after the pass:
  - `portalPrepMs` ~`87.8`
  - `loadToPlayMs` ~`679.8`
  - `steadyP95FrameMs` ~`49.8`
  - `meanFps` ~`18.89`
  - `longFramePct` ~`99.17`
  - `maxFrameMs` ~`904.3`
- Verified overlay-only layer changes now stay on the lightweight path:
  switching from `terrain` to `elevation` updated the portal scene id while the
  engine perf scene id stayed on the original capture, confirming no full scene
  resend.
- Remaining gap: the renderer is materially faster, but `steadyP95FrameMs` and
  `loadToPlayMs` are still above the phase-1 target and the large `maxFrameMs`
  spikes point to more GPU / hitch cleanup still needed.

## Progress (2026-05-17 — post `origin/main` sync)

- Fast-forwarded the worktree branch onto `origin/main` commit `e683f05` and
  replayed the local `/play` performance work on top of the merged worldgen
  changes.
- Resolved the portal overlap in `apps/portal/src/app/play/page.tsx` by keeping
  the perf capture + `UPDATE_OVERLAY` path while preserving the newer worldgen
  search keys and spawn-score inspector wiring from upstream.
- Renamed the local task from `T-X012` to `T-X014` because upstream introduced
  a different active `T-X012` on 2026-05-16.
- Portal benchmark on the merged branch:
  - `77x48` / `3696` tiles: `portalPrepMs` ~`139.16` mean / `147.68` p95
  - `106x66` / `6996` tiles: `portalPrepMs` ~`324.28` mean / `337.86` p95
- Read: the new worldgen split increased `generateWorldSnapshot()` cost again,
  so the engine-side wins remain valuable, but portal prep is back above the
  2026-05-16 post-pass numbers.
- Verification note: portal + engine typechecks and the benchmark pass on the
  merged branch; the live `/play?perf=1` capture did not produce a fresh
  `window.__CIV_PLAY_PERF` sample in the dev-browser harness after the sync,
  so steady-frame numbers still need one clean recapture on this exact branch.

## Progress (2026-05-17 — worldgen prep recovery)

- Optimized worldgen post-processing in `packages/logic` to reduce allocation
  pressure after synthesis:
  - `buildWorldgenAnalysis()` now uses direct edge checks, avoids extra object
    spreads, and reads coast-distance values by `hexId`.
  - `countLandClusters()` now uses a cursor-based queue over `HexId`s instead of
    repeated `shift()` + neighbor re-parsing.
  - `buildWorldgenSpawnScores()` now counts neighbor traits in a single pass
    without allocating filtered neighbor arrays.
  - `buildWorldgenSpawnRecommendations()` now keeps only the top-N results for
    `/play` instead of sorting every scored candidate.
- Updated `hasRiverEdge()` and the shared edge counter helper to avoid creating
  temporary edge maps when all we need is a direct three-edge check.
- Portal benchmark after the worldgen-side optimization pass:
  - `77x48` / `3696` tiles: `portalPrepMs` ~`113.42` mean / `120.93` p95
  - `106x66` / `6996` tiles: `portalPrepMs` ~`279.06` mean / `286.71` p95
- Net result versus the merged-branch regression:
  - default `/play` prep recovered by about `25.74ms` mean and `26.75ms` p95
  - max `/play` prep recovered by about `45.22ms` mean and `51.15ms` p95
- Verification:
  - `pnpm --filter @civ/portal typecheck`
  - `pnpm --filter @civ/engine typecheck`
  - `pnpm --filter @civ/logic typecheck`
  - `pnpm --filter @civ/logic exec vitest run tests/worldgenInternalSplit.test.ts tests/worldgenGoldenFixtures.test.ts tests/worldgenRecipe.test.ts tests/worldgenAudit.test.ts`
  - `pnpm --filter @civ/portal bench:play`
- Remaining gap: portal prep is back near the earlier post-pass range, but we
  still need one clean live `/play?perf=1` capture on this merged branch to
  re-baseline `steadyP95FrameMs`, `loadToPlayMs`, and hitch behavior.

## Progress (2026-05-17 — production hill simplification)

- Added a cheaper production terrain path for `/play` in
  `apps/engine/src/TileGrid.tsx` and
  `apps/engine/src/terrain/hexPrismGeometry.ts`.
- Production terrain now uses a lower-density shared tile prism:
  - default profile: `8` cap rings / `36` cap slices
  - production profile: `4` cap rings / `18` cap slices
- Production hills now use a simpler dome-style displacement mask instead of
  the multi-noise peak field, and production terrain shading falls back to the
  base world normal instead of recomputing displaced normals with `dFdx/dFdy`.
- The richer hill treatment remains intact for non-production rendering paths.
- Verification:
  - `pnpm --filter @civ/engine typecheck`
  - `pnpm --filter @civ/portal typecheck`
  - `pnpm --filter @civ/portal bench:play`
- Portal benchmark remained in budget after the render-only pass:
  - `77x48` / `3696` tiles: `portalPrepMs` ~`108.14` mean / `119.42` p95
  - `106x66` / `6996` tiles: `portalPrepMs` ~`295.43` mean / `303.58` p95
- Live perf recapture remains blocked by a local dev-environment issue: the
  current `next dev` session on `localhost:3001` resolves to an unrelated app
  shell (`/vendor` / "CookShare"), so the `/play?perf=1` probe cannot yet be
  sampled from this worktree without fixing the local routing/root mismatch.

## Progress (2026-05-17 — aggressive production hill pass)

- Tightened the production terrain mesh again:
  - default profile remains `8` cap rings / `36` cap slices
  - production profile now uses `2` cap rings / `12` cap slices
- Split the production material into an early-return lightweight builder in
  `apps/engine/src/TileGrid.tsx`, before the rich terrain path is constructed.
- The production material now avoids the expensive rich-path features:
  `mx_fractal_noise_float`, `mx_noise_float`, `texture`, `time`, `dFdx`,
  `dFdy`, displaced-normal recomputation, and `createSplatMaterial`.
- Production terrain keeps the core readability stack:
  palette-based terrain colors, static water colors, visibility blending, the
  existing overlay buffer, and basic debug color modes.
- Production relief shaping is now intentionally stylized:
  - hills use a center-falloff dome with a small wall shoulder
  - mountains and volcanoes use stronger squared center lift with a modest wall
    shoulder
  - hill mottle, animated water, and multi-peak hill fields remain limited to
    the rich non-production path
- Added a perf-capture-only invalidation loop so static production scenes still
  have a path to request frames while `/play?perf=1` is active.
- Verification:
  - `pnpm --filter @civ/engine typecheck`
  - `pnpm --filter @civ/portal typecheck`
  - `pnpm --filter @civ/portal bench:play`
- Portal benchmark after the aggressive render-only pass:
  - `77x48` / `3696` tiles: `portalPrepMs` ~`109.20` mean / `120.79` p95
  - `106x66` / `6996` tiles: `portalPrepMs` ~`301.91` mean / `315.79` p95
- Strict-port live probe now reaches the correct local app using:
  - engine: `127.0.0.1:3173`
  - portal: `127.0.0.1:3100`
- Live strict-port capture produced scene and first-frame samples, but still did
  not complete the steady 240-frame sample in the headless WebGL fallback
  harness:
  - best `portalPrepMs` sample: ~`86.1`
  - best `loadToPlayMs` sample: ~`1534.1`
  - steady-frame sample: unavailable in this run
- Remaining gap: the production hill path is now much cheaper by construction,
  but acceptance still needs a reliable steady-frame recapture, ideally in a
  visible/WebGPU-capable browser or after making the perf probe independent of
  headless fallback frame throttling.
