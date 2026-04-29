---
id: T-E009
domain: engine
title: Extract shared WebGPURenderer configuration into a reusable engine utility
status: done
priority: high
completed_date: 2026-04-28
adr_impact: [ADR-006]
linked_debt: []
linked_adr: [ADR-006]
created: 2026-04-28
updated: 2026-04-28
---

# T-E009: Shared Renderer Configuration

Extracted the shared renderer bootstrap into
`apps/engine/src/renderer/createConfiguredWebGPURenderer.ts` and routed all
environments through the shared `EngineViewport` Canvas shell.

`ACESFilmicToneMapping`, exposure, and `SRGBColorSpace` now come from one
utility, which keeps Sandbox, Studio, and Production visually aligned while
still allowing exposure overrides from the shared debug shell.
