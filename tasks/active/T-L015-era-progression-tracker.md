---
id: T-L015
domain: logic
title: Era progression tracker
status: todo
priority: normal
depends_on: []
blocks: []
claimed_by: null
linked_debt: []
linked_adr: []
created: 2026-04-30
updated: 2026-04-30
---

# T-L015: Era Progression Tracker

Add `era: EraType` to `GameState` (Ancient/Classical/Medieval/Renaissance/Industrial/Modern/Atomic/Information). Systems should be able to gate behavior on era; era advances when enough techs of the current era are researched.

## What to Do

1. Add `EraType` union type to `packages/logic/src/types.ts`
2. Add `era: EraType` to `GameState`, defaulting to `"Ancient"`
3. In `researchTech` handler (T-L011) or a new `eraSystem.ts`, check if enough era techs are researched and advance `era` accordingly
4. Threshold can be a constant in `packages/logic/src/constants/index.ts`

## Acceptance Criteria

- `GameState.era` field present and typed
- `era` advances when the era research threshold is crossed
- Systems can read `state.era` to gate behavior (no hard coupling required for this task)

## Notes

Depends logically on T-L011 (tech tree) for the advancement trigger, but type layer can land independently.
