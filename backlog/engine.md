# Engine Backlog (`apps/engine`, `packages/math`)

> **Append-only.** Add `- [ ]` items below. Do NOT check off, delete, or reorder existing items.
> Pending items can later be promoted into `tasks/active/` during triage.
>
> **Format:** `- [ ] [PRIORITY] **Title** — Description. Acceptance criteria if known. (`ADR-005`, `ADR-006`)`
>
> Priority tokens: `[URGENT]` `[HIGH]` `[NORMAL]` `[LOW]` (defaults to `[NORMAL]` if omitted)

---

## Unit Rendering

- [x] [HIGH] **Unit mesh instanced rendering** — Render units as `instancedMesh` objects in `UnitManager.tsx`. Each unit type maps to a distinct geometry + TSL material. Acceptance: 100 units render without per-draw-call overhead; unit positions update on `HEX_CLICKED` / `INIT_MAP` messages; uses TSL materials only. (`ADR-006`, `ADR-007`, `T-E019`)
- [ ] [NORMAL] **Unit selection highlight** — When a unit is selected (signaled via `HEX_CLICKED` or a new `SELECT_UNIT` IPC message), render a highlight ring under the unit mesh using a TSL node material. Acceptance: highlight appears/disappears correctly; no GLSL. (`ADR-006`)

## Camera & Navigation

- [ ] [NORMAL] **Camera bounds clamping** — Clamp camera pan so it cannot move beyond the map bounding box (derived from the hex grid extents in `generateMapBuffer()`). Acceptance: camera cannot be dragged into empty space outside the map edges; zoom-to-fit still works. (`ADR-007`)
- [ ] [LOW] **Smooth camera pan to selected unit** — When portal sends a `FOCUS_UNIT` IPC message (new message type needed in `@civ/protocol`), smoothly animate the camera to center on that unit's world position. Acceptance: eased animation over ~300ms; no jitter. (`ADR-003`)

## Visual Polish

- [x] [NORMAL] **Fog of war shader layer** — Add a TSL overlay material to `TileGrid.tsx` that darkens tiles where `visibility === 0` (unexplored) and applies a subtle desaturation for `visibility === 1` (seen but not current). Blocked by T-E007 (buffer expansion must add visibility field first). (`ADR-005`, `ADR-006`, `T-E020`)
- [ ] [LOW] **Terrain transition blending** — Soften hard edges between different terrain types using a TSL `mix()` node that blends textures based on neighbor terrain IDs sampled from the buffer storage. Acceptance: visually smooth transitions at terrain boundaries; no new buffer fields required. (`ADR-005`, `ADR-006`)
