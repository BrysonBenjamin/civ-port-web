---
id: T-P002
domain: portal
title: Replace hardcoded engine URL with NEXT_PUBLIC_ENGINE_URL env var
status: done
priority: high
completed_date: 2026-04-27
adr_impact: [ADR-003]
linked_debt: [D-004]
linked_adr: [ADR-003]
created: 2026-04-27
updated: 2026-04-27
---

# T-P002: Replace Hardcoded Engine URL

Replaced hardcoded `http://localhost:5173` in `apps/portal/src/app/page.tsx:31` with `process.env.NEXT_PUBLIC_ENGINE_URL || "http://localhost:5173"`.
