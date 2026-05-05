---
id: T-L015
domain: logic
title: Era progression tracker
status: done
priority: normal
depends_on: []
blocks: []
claimed_by: codex/t-l012-t-l013-t-p012
completed_date: 2026-05-04
adr_impact: [ADR-001]
linked_debt: []
linked_adr: []
created: 2026-05-03
updated: 2026-05-04
---

# T-L015: Era Progression Tracker

Add `era: EraType` to `GameState` so systems can gate behavior on era and the
game can advance through the standard Civilization-style progression bands.

## What to Do

1. Define an `EraType` union covering Ancient through Information
2. Add `era: EraType` to `GameState`
3. Establish the initial era in state creation paths
4. Advance the era when enough tech progress has been made in the current era

## Acceptance Criteria

- `GameState` carries a strongly typed current era
- The initial state starts in a deterministic baseline era
- Era advancement is modeled off researched-tech progress rather than ad hoc UI
  state
