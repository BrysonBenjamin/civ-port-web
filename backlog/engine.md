# Engine Backlog (`apps/engine`, `packages/math`)

> **Append-only.** Add `- [ ]` items below. Do NOT check off, delete, or reorder existing items.
> Pending items can later be promoted into `tasks/active/` during triage.
>
> **Format:** `- [ ] [PRIORITY] **Title** — Description. Acceptance criteria if known. (`ADR-005`, `ADR-006`)`
>
> Priority tokens: `[URGENT]` `[HIGH]` `[NORMAL]` `[LOW]` (defaults to `[NORMAL]` if omitted)

---

## Unit Rendering

## Camera & Navigation

## Visual Polish
- [ ] [HIGH] **Feature Asset Legality Coverage Pass** — Build a visual refinement checklist for every currently legal feature-to-terrain-to-relief combination from the shared logic rules, then review each in the sandbox for silhouette, grounding, scale, wetness, and color separation. Minimum coverage set: Woods on Plains/Grassland/Tundra flat+hills; Rainforest on Plains/Grassland/Tundra flat+hills; Marsh on flat Grassland; Oasis on flat Desert; Floodplains on flat Desert/Plains/Grassland with simulated river edge; Reef on Coast; Ice on Ocean and Coast; Geothermal Fissure on Plains/Grassland/Tundra/Desert/Snow flat+hills; Volcanic Soil on Plains/Grassland/Tundra flat+hills; Volcano on mountain-grade Plains/Grassland/Tundra/Desert/Snow. Acceptance criteria: each legal combination has at least one reviewed sandbox preset or screenshot target and notes for asset/texturing follow-up. (`ADR-005`, `ADR-006`)
- [ ] [NORMAL] **Relief Transition Review For Overlay Features** — Audit how overlay features read across flat, hill, and mountain relief where logic allows or disallows them. Focus specifically on woods, rainforest, volcanic soil, geothermal fissure, volcano, marsh, oasis, and floodplains so hill lift, prop offsets, and terrain blending remain legible at a glance. Acceptance criteria: backlog notes identify which combinations need mesh offset, shader blend, decal, or clutter-density adjustments. (`ADR-005`, `ADR-006`)
- [ ] [NORMAL] **Floodplain River Readability Study** — Prototype 2-3 floodplain looks that visually imply river-fed sediment even before dedicated river spline rendering lands, using the simulated river-edge sandbox path as the review harness. Evaluate desert, plains, and grassland floodplains independently for contrast, moisture breakup, and adjacency readability. (`ADR-005`, `ADR-006`)
