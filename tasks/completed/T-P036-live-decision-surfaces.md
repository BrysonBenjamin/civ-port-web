---
id: T-P036
domain: portal
title: Bind live research, civic, and city production decisions
status: done
task_type: feature
priority: urgent
delivery_wave: wave-2
depends_on: [T-P035]
blocks: []
claimed_by: codex/t-p036-live-decision-surfaces
completed_date: 2026-08-10
adr_impact: [ADR-002, ADR-003, ADR-004, ADR-014]
verification_surface: portal component tests plus live play route verification
linked_debt: []
linked_adr: [ADR-002, ADR-003, ADR-004, ADR-014]
created: 2026-08-10
updated: 2026-08-10
---

# T-P036: Live Decision Surfaces

Replace the hardcoded technology and civic route data with decision views bound
to the authoritative progression DAGs and active-player research state. Extend
the selected-city surface with a production catalog that dispatches the existing
typed production command.

## Scope

- Render technology and civic nodes from `TECH_NODES` and `CIVIC_NODES`
- Derive researched, active, available, and locked state from the active player
- Dispatch `SET_RESEARCH` only for legal live choices
- Show accumulated progress, cost, prerequisite, unlock, and yield information
- List queueable unit and building blueprints from the logic catalog
- Dispatch `QUEUE_PRODUCTION` for the selected active-player city
- Keep navigation back to the authoritative `/play` session
- Add component coverage for live choices, locked states, and queue updates

## Acceptance Criteria

- No hardcoded turn or static research status remains on `/play/tech` or
  `/play/civics`
- Selecting a legal node updates the active player's research target
- Locked research nodes expose unmet prerequisites and cannot dispatch
- A selected owned city can queue a catalog-backed production item
- Duplicate or otherwise invalid production choices are disabled
- Portal test, typecheck, lint, and repository integration gates remain green

## Out of Scope

- Expanding the current runtime progression DAGs to full Civilization VI data
- Technology or district prerequisites for the legacy production catalog
- Production completion/spawn correctness, handled by the next logic slice
- Visual graph parity with the legacy decorative tree

## Result

- Replaced both hardcoded tree routes with one live, responsive decision view
  backed by the logic-owned technology/civic DAG and active-player progress.
- Added live yield, progress, prerequisite, unlock, active-target, and completed
  state together with validator-gated `SET_RESEARCH` commands.
- Exported the authoritative unit/building catalogs and added searchable,
  filterable production choices to owned selected-city details.
- Added typed `QUEUE_PRODUCTION` dispatch, full queue presentation, duplicate
  rejection, and active-turn ownership gating.
- Added focused component coverage for available/locked research, dependent
  unlocks, research dispatch, catalog queueing, duplicate rejection, and city
  ownership.

## Verification

- `@civ/portal`: 15 test files and 137 tests passed
- Portal and full-workspace typechecks passed
- Portal targeted lint and repository lint passed
- Local browser verification confirmed responsive technology/civic layouts,
  live prerequisite states, immediate research-target updates, and `/play`
  decision navigation
- Browser console contained no application errors; only the existing Three.js
  `Clock` deprecation warning was present on the renderer route
- `git diff --check` passed
