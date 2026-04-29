---
id: T-E016
domain: engine
title: Strip debug tooling and mock boot logic from the production engine path
status: done
priority: high
completed_date: 2026-04-28
adr_impact: [ADR-003, ADR-006]
linked_debt: []
linked_adr: [ADR-003, ADR-006]
created: 2026-04-28
updated: 2026-04-28
---

# T-E016: Production Engine Sanitization

Sanitized the production engine path by making shared viewport debug tooling
explicitly opt-in and leaving ProductionRoot on the lean renderer path only.

Sandbox and Studio now opt into URL-driven debug controls and local overlays,
while the production environment ignores those controls and no longer installs
the old global in-browser error overlay from `main.tsx`.
