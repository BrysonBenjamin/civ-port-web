# Logic Backlog (`packages/logic`)

> **Append-only.** Add `- [ ]` items below. Do NOT check off, delete, or reorder existing items.
> Pending items can later be promoted into `tasks/active/` during triage.
>
> **Format:** `- [ ] [PRIORITY] **Title** — Description. Acceptance criteria if known. (`ADR-001`, `D-003`)`
>
> Priority tokens: `[URGENT]` `[HIGH]` `[NORMAL]` `[LOW]` (defaults to `[NORMAL]` if omitted)

---

## Game Progression Systems

## State & Data Migration

## Utility & Infrastructure
- [ ] [HIGH] **Terrain Legality Matrix Export** — Generate and maintain a logic-owned matrix of all legal feature × terrain × relief × river-edge combinations so engine visual refinement work can key off game-truth instead of ad hoc assumptions. Include at minimum woods, rainforest, marsh, reef, geothermal fissure, floodplains, ice, oasis, volcano, and volcanic soil. Acceptance criteria: matrix is derivable from shared validation rules and can be reused by sandbox tooling or tests. (`D-003`)
