# Logic Backlog (`packages/logic`)

> **Append-only.** Add `- [ ]` items below. Do NOT check off, delete, or reorder existing items.
> A routine runs daily at 8:47am PDT and converts pending items into `tasks/active/` files.
>
> **Format:** `- [ ] [PRIORITY] **Title** — Description. Acceptance criteria if known. (`ADR-001`, `D-003`)`
>
> Priority tokens: `[URGENT]` `[HIGH]` `[NORMAL]` `[LOW]` (defaults to `[NORMAL]` if omitted)

---

## Game Progression Systems

- [ ] [HIGH] **Tech tree scaffold** — Implement a `TechTree` data structure in `packages/logic/src/types.ts` with tech nodes (id, cost, era, prerequisites, eurekaCondition). Add a `researchTech` command + handler. Acceptance: `GameState.researchedTechs` tracks unlocked techs; cost deducted from science yield. (`ADR-001`, `ADR-002`)
- [ ] [HIGH] **Civic tree scaffold** — Mirror tech tree with `CivicTree` and `adoptCivic` command. Civics unlock policy slots and government tiers. Acceptance: `GameState.adoptedCivics` tracks progress; inspiration triggers parallel eureka system. (`ADR-001`, `ADR-002`)
- [ ] [NORMAL] **City growth cap system** — Population growth should be gated by housing. Add `housing` field to city entity; `growthSystem.ts` should skip growth when `population >= housing`. Acceptance: cities with full housing do not grow past cap. (`D-007`)

## State & Data Migration

- [ ] [NORMAL] **Religion system stub** — Add `Religion` entity type to `packages/logic/src/types.ts` (id, founder, tenets, spreadCount). No logic yet — just the type layer so portal can reference it. Acceptance: `GameState.religions` map compiles cleanly.
- [ ] [NORMAL] **Era progression tracker** — Add `era: EraType` to `GameState` (Ancient/Classical/Medieval/Renaissance/Industrial/Modern/Atomic/Information). Systems should be able to gate behavior on era. Acceptance: `era` advances when enough techs of the current era are researched.

## Utility & Infrastructure

- [ ] [LOW] **HexPath BFS utility** — Add `hexPath(start: HexId, end: HexId, costFn: (h: HexId) => number): HexId[]` to `utils/hexMath.ts`. Used by unit movement validation and AI pathfinding. Acceptance: returns shortest path respecting terrain costs; returns `[]` if unreachable.
