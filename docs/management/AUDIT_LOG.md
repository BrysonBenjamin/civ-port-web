# Audit Log — Reasoning Traces

This file records micro-decisions, architectural choices, and the reasoning behind non-obvious implementation moves. Append only — never edit existing entries.

---

## Format

```
### [YYYY-MM-DD] Task/Change Title
**Decision:** What was decided.
**Reasoning:** Why (the non-obvious part).
**Debt introduced (if any):** D-NNN — description.
```

---

### [2026-04-27] Root CLAUDE.md — Initial Creation
**Decision:** Created `CLAUDE.md` at repo root covering monorepo layout, commands, architecture overview, naming conventions, and the two-process portal/engine split.
**Reasoning:** Scattered guidance across `README-AI.md` and `ARCHITECTURE.md` was inaccessible to AI assistants that read only `CLAUDE.md` by convention; consolidation into one file reduces context overhead.

---

### [2026-04-27] `packages/logic` Full Restructure — Functional Layout
**Decision:** Moved all files from domain folders (`combat/`, `economy/`, `movement/`, `core/`, `helpers/`) to a functional layout (`actions/handlers/`, `systems/`, `state/`, `utils/`).
**Reasoning:** ADR-002 mandates the ActionRegistry pattern and a file layout that separates command handlers from systems. The old layout grouped by game concept (combat, economy) rather than by role (action vs. system), making the pipeline hard to follow and action additions error-prone.
**Debt introduced:** D-001 (initial.ts stub), D-002 (modifiers scaffold).

---

### [2026-04-27] Import Depth Fix — `actions/registry.ts`, `systems/pipeline.ts`, `systems/healingSystem.ts`
**Decision:** Changed `from "../../types"` to `from "../types"` in files one level deep under `src/`.
**Reasoning:** Files at `src/actions/` and `src/systems/` are one directory level below `src/`, so `../types` resolves to `src/types.ts`. The initial write used two levels (`../../types`), which would resolve to `packages/logic/types.ts` (nonexistent). Caught by `tsc --noEmit`.

---

### [2026-04-27] `constants/index.ts` — Partial Extraction Only
**Decision:** Created the constants file with key balance values but did not yet update all action/system files to import from it.
**Reasoning:** Full constant extraction (updating every inline literal in 8+ files) risked merge conflicts and scope creep in a docs-focused session. The constants file establishes the canonical source; individual import migrations are tracked as D-006 and D-007 and queued as T-005.

---

### [2026-04-27] `/docs/management/` Governance System — Initialization
**Decision:** Created `CLAUDE.md` (agent constitution), `MANIFEST.md` (project state + debt), `TASKS.md` (action ledger), and `AUDIT_LOG.md` (this file) under `/docs/management/`.
**Reasoning:** Project had no centralized place for technical debt tracking, task priority, or micro-decision history. ADR files capture architectural decisions but not evolving project state or short-cycle task management. Pre-populated from a codebase scan to ensure immediate accuracy rather than starting from a blank template.
