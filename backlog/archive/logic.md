# Logic Backlog Archive

Converted items, append-only. Each line shows: original item → assigned task ID (conversion date).
This file is maintained by the backlog conversion routine — do not edit manually.

---

- [x] [HIGH] **Tech tree scaffold** — Implement a `TechTree` data structure in `packages/logic/src/types.ts` with tech nodes (id, cost, era, prerequisites, eurekaCondition). Add a `researchTech` command + handler. Acceptance: `GameState.researchedTechs` tracks unlocked techs; cost deducted from science yield. (`ADR-001`, `ADR-002`) -> T-L011 (2026-04-30)
- [x] [HIGH] **Civic tree scaffold** — Mirror tech tree with `CivicTree` and `adoptCivic` command. Civics unlock policy slots and government tiers. Acceptance: `GameState.adoptedCivics` tracks progress; inspiration triggers parallel eureka system. (`ADR-001`, `ADR-002`) -> T-L012 (2026-04-30)
- [x] [NORMAL] **City growth cap system** — Population growth should be gated by housing. Add `housing` field to city entity; `growthSystem.ts` should skip growth when `population >= housing`. Acceptance: cities with full housing do not grow past cap. (`D-007`) -> T-L013 (2026-04-30)
- [x] [NORMAL] **Religion system stub** — Add `Religion` entity type to `packages/logic/src/types.ts` (id, founder, tenets, spreadCount). No logic yet — just the type layer so portal can reference it. Acceptance: `GameState.religions` map compiles cleanly. -> T-L014 (2026-04-30)
- [x] [NORMAL] **Era progression tracker** — Add `era: EraType` to `GameState` (Ancient/Classical/Medieval/Renaissance/Industrial/Modern/Atomic/Information). Systems should be able to gate behavior on era. Acceptance: `era` advances when enough techs of the current era are researched. -> T-L015 (2026-04-30)
- [x] [LOW] **HexPath BFS utility** — Add `hexPath(start: HexId, end: HexId, costFn: (h: HexId) => number): HexId[]` to `utils/hexMath.ts`. Used by unit movement validation and AI pathfinding. Acceptance: returns shortest path respecting terrain costs; returns `[]` if unreachable. -> T-L016 (2026-04-30)
