---
id: T-P031
domain: portal
title: Composer UX alignment for canonical zone-backed worlds
status: done
priority: medium
depends_on: [T-L145, T-L147]
blocks: []
claimed_by: codex/analyze-cloudflare-deployment
linked_debt: []
linked_adr: [ADR-001]
created: 2026-05-14
updated: 2026-05-14
completed_date: 2026-05-14
---

# T-P031: Composer UX alignment for canonical zone-backed worlds

Keep the current quick-compose expert controls while making recipe round-trips
and preset matching compatible with canonical zone-backed worlds.

## Scope

- Preserve the existing expert-mode composer controls.
- Do not add a full zone editor in this phase.
- Update preset matching and expert summaries to recognize canonical
  compositions.
- Ensure imported zone-backed recipes survive non-composition edits but switch
  cleanly back to legacy quick-compose behavior when the composer controls are
  edited.

## Acceptance

- Recipe import/export round-trips canonical compositions.
- Preset matching works for equivalent legacy and zone-backed shapes.
- The studio communicates when a world is zone-backed versus legacy-composed.
