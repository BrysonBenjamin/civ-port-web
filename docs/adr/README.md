# Architecture Decision Records

This directory tracks architectural decisions using the [Nygard ADR format](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions).

## Index

| ADR | Title | Status | Date | Domain | Implementing Tasks |
|-----|-------|--------|------|--------|--------------------|
| [ADR-001](./ADR-001-deterministic-state-machine.md) | Deterministic State Machine Mandate | Accepted | 2026-04-26 | Logic | C-001, C-005, T-L005 |
| [ADR-002](./ADR-002-command-registry-pattern.md) | Command Registry Pattern & Logic Package Structure | Accepted | 2026-04-26 | Logic | C-001, T-L010 |
| [ADR-003](./ADR-003-portal-engine-two-process.md) | Two-Process Portal/Engine Split | Accepted | 2026-04-26 | Cross | T-P002, C-003 |
| [ADR-004](./ADR-004-two-zustand-store-strategy.md) | Two Zustand Store Strategy | Accepted | 2026-04-26 | Portal | — |
| [ADR-005](./ADR-005-float32array-buffer-format.md) | Float32Array Buffer Format Expansion | Accepted | 2026-04-26 | Engine + Math | T-E007 |
| [ADR-006](./ADR-006-tsl-over-glsl.md) | TSL over GLSL for Shader Code | Accepted | 2026-04-26 | Engine | — |
| [ADR-007](./ADR-007-flat-top-axial-hex-coordinates.md) | Flat-Top Axial Hex Coordinate System | Accepted | 2026-04-26 | Cross | — |
| [ADR-008](./ADR-008-geospatial-validation-pattern.md) | Geospatial Validation Pattern for District Placement | Accepted | 2026-04-27 | Logic | T-L001 (Sprint 1.1) |
| [ADR-009](./ADR-009-adjacency-caching-strategy.md) | Adjacency Yield Caching vs. JIT Calculation | Accepted | 2026-04-27 | Logic | T-L001 (Sprint 1.2) |
| [ADR-010](./ADR-010-layered-unit-stacking.md) | Layered Unit Stacking — Slot System Design | Accepted | 2026-04-27 | Logic | T-L001 (Sprint 1.3) |
| [ADR-011](./ADR-011-hill-elevation-strategy.md) | Hill Elevation Strategy | Accepted | 2026-04-30 | Engine | T-E100, T-E101 |
| [ADR-012](./ADR-012-standardized-wrapped-camera.md) | Standardized Wrapped Camera as Canonical Production Camera | Accepted | 2026-05-11 | Engine + Cross | — |
| [ADR-013](./ADR-013-hill-lighting-approach.md) | Hill Lighting — Stylized colorNode Shading over PBR Displacement Normals | Accepted | 2026-05-16 | Engine | T-E100, T-E101 |
| [ADR-014](./ADR-014-contract-authoring-standard.md) | Contract Authoring Standard — TypeScript Schemas with JSON Data Contracts | Accepted | 2026-05-17 | Cross | — |

## Statuses

- **Accepted** — Decision is in force. Code has been written to implement it.
- **Proposed** — Decision is under consideration. Implementation not yet started.
- **Superseded** — A newer ADR replaces this one. Linked in the superseded ADR.

## Domain Legend

- **Logic** — Applies to `packages/logic` (pure TS state machine)
- **Portal** — Applies to `apps/portal` (Next.js UI + Zustand)
- **Engine** — Applies to `apps/engine` and/or `packages/math` (WebGPU renderer)
- **Math** — Applies to `packages/math` (shared coordinate/buffer math)
- **Cross** — Applies to multiple domains or the monorepo as a whole

## Template

```markdown
# ADR-NNN: Title
**Date**: YYYY-MM-DD
**Status**: Accepted | Proposed | Superseded by [ADR-NNN]

## Context

What situation or problem prompted this decision?

## Decision

What was decided, and how does it work?

## Consequences

What are the trade-offs? What becomes easier? What becomes harder?
```
