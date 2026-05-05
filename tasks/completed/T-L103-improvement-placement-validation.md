---
id: T-L103
domain: logic
title: Unify and harden improvement placement validation
status: done
priority: high
completed_date: 2026-04-30
adr_impact: [ADR-001, ADR-002]
linked_debt: []
linked_adr: [ADR-001, ADR-002]
created: 2026-04-30
updated: 2026-04-30
---

# T-L103: Improvement Placement Validation

Hardened improvement geography rules and removed the validation drift between
`BUILD_IMPROVEMENT` and `IMPROVE_TILE`.

## Result

- Added `packages/logic/src/utils/improvementValidation.ts` as the shared
  placement validator used by both improvement actions
- Encoded rule coverage for farms, mines, quarries, camps, pastures, fishing
  boats, plantations, lumber mills, oil wells, and the existing futuristic
  improvements
- Made coast-only and resource-gated placement explicit instead of relying on
  broad land/ocean checks
- Updated logic tests and Eureka integration fixtures to use valid mine/quarry
  placement scenarios

## Verification

- `pnpm --filter @civ/logic typecheck`
- `pnpm --filter @civ/engine typecheck`
- `pnpm --filter @civ/logic test`
