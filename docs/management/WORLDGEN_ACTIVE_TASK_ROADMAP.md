# Worldgen Active Task Roadmap

Created: 2026-05-12

This roadmap converts the promoted worldgen backlog into an execution sequence
that respects both the existing active hydrology stream and the new generator
architecture work.

## Ready Now

These promoted tasks can start immediately without waiting on new foundations:

- `T-L134` — Golden-seed regression fixtures
- `T-L136` — Worldgen benchmarks
- `T-P018` — Explicit worldgen share-link UX
- `T-P022` — Worldgen comparison view

These already-active tasks are also part of the current worldgen stream and
should finish before the deeper refactors begin:

- `T-L115` — River source and length tuning
- `T-L116` — Inland lake basin pass
- `T-L117` — Uplift and mountain variety
- `T-L118` — Rainfall-driven river sources
- `T-L119` — River flow constraints and bend control
- `T-L120` — Directed floodplains and sink lakes
- `T-X009` — Directed river hydrology parity
- `T-E110` — River flow debug overlay

## Phase 1: Stabilize The Current Generator

Goal: finish hydrology parity, lock in regression fixtures, and establish a
performance baseline before large refactors touch `state/initial.ts`.

Tasks:

- `T-L115`
- `T-L116`
- `T-L117`
- `T-L118`
- `T-L119`
- `T-L120`
- `T-X009`
- `T-E110`
- `T-L134`
- `T-L136`
- `T-P018`
- `T-P022`

Exit criteria:

- Directed hydrology behavior is stable enough to freeze against fixtures
- A benchmark baseline exists for future refactors
- Studio users can already share and compare generated worlds

## Phase 2: Extract And Decouple Worldgen

Goal: break `state/initial.ts` into cleaner public and internal boundaries
without changing the user-facing snapshot contract.

Tasks:

- `T-L121`
- `T-L122`
- `T-L123`
- `T-L127`

Exit criteria:

- Worldgen public API no longer hangs off the bootstrap file
- Initial-state bootstrap is separate from world synthesis
- Synthesis and analysis have explicit boundaries
- The pass pipeline is named and declared in one place

## Phase 3: Harden The Internal Worldgen Runtime

Goal: improve the internal execution model once the pipeline exists.

Tasks:

- `T-L124`
- `T-L125`
- `T-L126`
- `T-L128`
- `T-L133`

Exit criteria:

- Typed draft buffers back the hot worldgen path
- PRNG behavior is isolated per pass
- Hydrology lives in dedicated modules
- Optional stage capture exists for tooling
- Authored maps can flow through the same downstream analysis pipeline

## Phase 4: Build The Recipe Platform

Goal: expose generator composition as a stable, shareable, validation-friendly
contract.

Tasks:

- `T-L129`
- `T-L130`
- `T-L131`
- `T-L132`
- `T-L135`

Exit criteria:

- `WorldgenRecipe` is versioned, validated, and compilable
- Built-in and custom generators run through one execution path
- Recipe-driven snapshots are test-backed and public

## Phase 5: Upgrade Preview And Debug Plumbing

Goal: let the portal and engine iterate on worldgen without pretending every
preview is a cold game boot.

Tasks:

- `T-E111`
- `T-E112`
- `T-E113`
- `T-E114`

Exit criteria:

- Intermediate stages can be replayed in the engine
- Preview refreshes have a dedicated IPC contract
- Overlay layers use canonical worldgen ids
- The team has a recommendation on faster preview buffer transport

## Phase 6: Productize Mapgen Studio

Goal: turn the experimental playground into a deeper authoring surface once the
logic and preview contracts stabilize.

Tasks:

- `T-P017`
- `T-P019`
- `T-P020`
- `T-P021`
- `T-P023`
- `T-P024`
- `T-P025`

Exit criteria:

- Studio supports presets, expert controls, import/export, and saved generators
- Intermediate stages are inspectable from the UI
- Regeneration remains responsive under expert workflows
- The node-editor decision is made from evidence rather than instinct

## Recommended Parallelization

Use this as the default execution plan:

- Run `T-L134` and `T-L136` in parallel with the active hydrology stream
- Run `T-P018` and `T-P022` in parallel with logic work because they depend only
  on the current snapshot surface
- Keep `T-L121` through `T-L128` mostly serialized because they touch the same
  worldgen module boundaries
- Start portal recipe UX only after `T-L132`
- Start engine preview work only after `T-L128` and `T-L132`
