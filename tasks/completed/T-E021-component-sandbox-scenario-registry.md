---
id: T-E021
domain: engine
title: Introduce a component-based sandbox scenario registry
status: done
priority: high
depends_on: []
blocks: [T-E022, T-E023, T-E024, T-X005]
claimed_by: d928
completed_date: 2026-04-29
adr_impact: [ADR-003, ADR-006, ADR-007]
linked_debt: []
linked_adr: [ADR-003, ADR-006, ADR-007]
created: 2026-04-29
updated: 2026-04-29
---

# T-E021: Component Sandbox Scenario Registry

Refactored the Sandbox scenario system so `apps/engine/src/environments/sandbox/scenarios/`
now exports React scenario components and a lightweight scenario context instead
of the old data-builder registry.

## Result

- Replaced the legacy fixture-definition export with `SCENARIO_REGISTRY`
  keyed by user-facing scenario labels
- Derived `ScenarioKey` from the registry itself so Sandbox no longer keeps a
  duplicated scenario-id union in shared engine types
- Added a small `SandboxScenarioContext` contract that lets wrappers load scenes
  and consume the shared sandbox event log without touching production roots
- Moved reusable scene-generation utilities into scenario helpers so feature
  sandboxes can stay isolated while still sharing deterministic tile/unit builders
- Preserved the previous baseline fixtures by migrating them into wrapper
  components for the large-island and all-desert sandboxes

## Acceptance Criteria Met

- Sandbox scenarios are registered as React components, not raw scene-data definitions
- Scenario keys/types are derived from the registry export rather than duplicated unions
- The scenario directory now supports feature-scoped folders for fog-of-war,
  unit instancing, and logic integration
- Existing baseline sandbox coverage remains accessible after the refactor
- No production-engine path was coupled to sandbox-only scenario internals

## Notes

The key architectural choice was adapting the scenario-wrapper idea to the
existing `EngineViewport` API instead of forcing a deeper renderer rewrite.
Scenarios now mount inside the shared viewport as children and drive snapshots
through a sandbox-only context.
