---
id: T-L105
domain: logic
title: Extend strategic resource accumulation to the full resource roster
status: done
priority: high
completed_date: 2026-04-30
adr_impact: [ADR-001, ADR-002]
linked_debt: []
linked_adr: [ADR-001, ADR-002]
created: 2026-04-30
updated: 2026-04-30
---

# T-L105: Strategic Resource Accumulation System

Extended the end-turn resource system so strategic accumulation is driven by
shared tile resource state and compatible improvements instead of the old
two-resource shortcut.

## Result

- Expanded strategic extraction beyond `iron` and `horses` to the shared
  `horses`, `iron`, `niter`, `coal`, `oil`, `aluminum`, and `uranium` roster
- Moved generation rules to tile resource + improvement compatibility using
  `STRATEGIC_RESOURCE_IMPROVEMENTS` and per-resource extraction rates
- Preserved the existing player ledger and stockpile-cap behavior while letting
  land and sea oil flow through the same `oil_well` path for now
- Kept maintenance and deficit logic attached to unit tags and the existing
  combat-penalty modifier model
- Added logic coverage for horses, iron, and coast-oil extraction scenarios as
  well as multi-turn accumulation, deficit cleanup, and stockpile caps

## Verification

- `pnpm --filter @civ/logic typecheck`
- `pnpm --filter @civ/logic test`
