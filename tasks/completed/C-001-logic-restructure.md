---
id: C-001
domain: logic
title: Restructure packages/logic/src/ from domain to functional layout
status: done
priority: high
completed_date: 2026-04-27
adr_impact: [ADR-002]
linked_debt: []
linked_adr: [ADR-002]
created: 2026-04-27
updated: 2026-04-27
---

# C-001: Logic Package Restructure

Migrated `packages/logic/src/` from domain folders (`combat/`, `economy/`, `movement/`, `core/`, `helpers/`) to functional layout (`actions/handlers/`, `systems/`, `state/`, `utils/`). All imports fixed; barrel updated.
