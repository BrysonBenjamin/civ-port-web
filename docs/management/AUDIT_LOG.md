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

---

### [2026-04-27] Sprints 1.1–1.3 — Test Harness + Three Combat Mechanics (T-L001)
**Decision:** Added Vitest to `packages/logic`, wrote 45 tests across placeDistrict (11), adjacency yield solver (19), and layered unit stacking (15).
**Reasoning:** D-008 (zero tests) was the highest-priority critical gap — a pure deterministic state machine with no tests cannot be safely extended or refactored. Three sprints delivered the mechanics that most needed validation: spatial placement invariants, mathematical yield aggregation, and the triple-state invariant for unit position.
**ADR Impact:** Sprint 1.1 implements **ADR-008** (geospatial validation pattern — runtime neighbour iteration over cached index). Sprint 1.2 implements **ADR-009** (adjacency yield JIT resolution via pure `resolveDistrictYield` solver). Sprint 1.3 implements **ADR-010** (layered unit stacking with `unitSlots: Record<HexId, UnitSlots>` in GameState).

---

### [2026-04-27] T-002 — Replace Hardcoded Engine URL
**Decision:** Changed `href="http://localhost:5173"` in `apps/portal/src/app/page.tsx` to `href={process.env.NEXT_PUBLIC_ENGINE_URL ?? "http://localhost:5173"}`.
**Reasoning:** Hardcoded localhost URL made every non-local deployment silently broken. Using `NEXT_PUBLIC_ENGINE_URL` with a local fallback is the minimal change that unblocks deployment without requiring any config in development.

---

### [2026-04-27] T-003 — Create `.env.example`
**Decision:** Created `.env.example` at repo root documenting `OPENAI_API_KEY` and `NEXT_PUBLIC_ENGINE_URL` with inline comments explaining where each is consumed.
**Reasoning:** New developers and CI environments need a machine-readable list of required env vars. `.env.example` is the conventional location; it can be safely committed because it contains no secrets.

---

### [2026-04-28] T-E007 — ADR-005 Buffer Expansion
**Decision:** Expanded `generateMapBuffer()` to the 6-float ADR-005 layout and updated `TileGrid.tsx` to consume the new stride through paired `vec3` chunks; reconciled stale engine docs that still referenced `HeightmapCompute.ts`.
**Reasoning:** The live checkout no longer contained the compute module named in the original task notes, so the safe coordinated change was the active producer/consumer pair plus the contract docs. Packing each tile as two `vec3` chunks preserves current visuals while unblocking dedicated `elevation`, `featureType`, and `visibility` slots for downstream GPU work.
**Debt introduced (if any):** None.

### [2026-04-28] T-E008 — GLB Feature Asset Integration
**Decision:** Replaced the placeholder tree clutter path with instanced GLB-backed woods, rainforest, and mountain feature rendering, normalized each asset to hex scale, and pushed feature color treatment into the terrain palette layer.
**Reasoning:** ADR-005 already exposed feature metadata in the tile buffer, so the missing piece was an engine-side rendering path that could consume wildly different source GLB scales without abandoning the display-only engine boundary or introducing custom GLSL outside ADR-006.
**Debt introduced (if any):** None.
