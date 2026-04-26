# Architecture Decision Records

This directory tracks architectural decisions using the [Nygard ADR format](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions).

## Index

| ADR | Title | Status | Date |
|-----|-------|--------|------|
| [ADR-001](./ADR-001-deterministic-state-machine.md) | Deterministic State Machine Mandate | Accepted | 2026-04-26 |
| [ADR-002](./ADR-002-command-registry-pattern.md) | Command Registry Pattern & Logic Package Structure | Accepted | 2026-04-26 |
| [ADR-003](./ADR-003-portal-engine-two-process.md) | Two-Process Portal/Engine Split | Accepted | 2026-04-26 |
| [ADR-004](./ADR-004-two-zustand-store-strategy.md) | Two Zustand Store Strategy | Accepted | 2026-04-26 |
| [ADR-005](./ADR-005-float32array-buffer-format.md) | Float32Array Buffer Format Expansion | Proposed | 2026-04-26 |
| [ADR-006](./ADR-006-tsl-over-glsl.md) | TSL over GLSL for Shader Code | Accepted | 2026-04-26 |
| [ADR-007](./ADR-007-flat-top-axial-hex-coordinates.md) | Flat-Top Axial Hex Coordinate System | Accepted | 2026-04-26 |

## Statuses

- **Accepted** — Decision is in force. Code has been written to implement it.
- **Proposed** — Decision is under consideration. Implementation not yet started.
- **Superseded** — A newer ADR replaces this one. Linked in the superseded ADR.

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
