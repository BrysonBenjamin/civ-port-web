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

- [ ] [NORMAL] **Demand-mode render loop** — The R3F `<Canvas>` renders every RAF tick because animated water TSL nodes use the `time` uniform, keeping the scene perpetually dirty. Switch to `frameloop="demand"` and manually call `invalidate()` on camera moves, INIT_MAP, and overlay updates to eliminate idle GPU work. (`ADR-006`)

## Performance

- [ ] [HIGH] **Disable shadow casting entirely** — The `castShadow` directional light forces the 2304-tile `instancedMesh` to render twice per frame in a shadow depth pass. For a fixed near-top-down strategy view, shadows contribute little visual value. Disabling `castShadow` on the directional light and `receiveShadow` on tile/unit meshes would eliminate the entire shadow pass. Shadow map was halved to 1024×1024 in T-X010 as a partial mitigation; this is the full fix. (`ADR-006`)
- [ ] [NORMAL] **In-place overlay buffer mutation** — Every layer switch in the /play playground allocates a new `Float32Array` and passes it as a new `overlayAttr` prop to `TileGrid`, which triggers the full ~700-line TSL `materialNode` useMemo to recompile and re-upload to GPU. Instead: allocate once, mutate in-place, and set `overlayAttr.needsUpdate = true`. Eliminates shader recompile cost on layer change. (`D-010`, `ADR-006`)
- [ ] [NORMAL] **`UPDATE_OVERLAY` IPC message type** — Currently `overlayColors` (up to ~100KB for 80×80 maps) is structured-cloned through the iframe postMessage on every `INIT_MAP`. Adding a `{ type: 'UPDATE_OVERLAY', overlayColors: Float32Array }` message type allows the portal to push layer changes without re-sending full map data. (`D-010`, `ADR-003`)
- [ ] [NORMAL] **Move `computeLayerOverlayColors` off the render thread** — For large maps (80×80 = 6400 tiles), the sort + loop in `computeLayerOverlayColors` runs synchronously during React render. Move to a `useMemo` with stable deps (already partially the case) or a Web Worker to unblock the main thread. (`D-010`)
- [ ] [NORMAL] **Surface rejected overlay deltas** — When an `UPDATE_OVERLAY` buffer length does not match the active scene, return and log a validation error or request a full-scene resend instead of silently retaining the previous overlay. (`T-X023`, `ADR-003`, `ADR-005`)

## Visual Polish
- [ ] [HIGH] **Feature Asset Legality Coverage Pass** — Build a visual refinement checklist for every currently legal feature-to-terrain-to-relief combination from the shared logic rules, then review each in the sandbox for silhouette, grounding, scale, wetness, and color separation. Minimum coverage set: Woods on Plains/Grassland/Tundra flat+hills; Rainforest on Plains/Grassland/Tundra flat+hills; Marsh on flat Grassland; Oasis on flat Desert; Floodplains on flat Desert/Plains/Grassland with simulated river edge; Reef on Coast; Ice on Ocean and Coast; Geothermal Fissure on Plains/Grassland/Tundra/Desert/Snow flat+hills; Volcanic Soil on Plains/Grassland/Tundra flat+hills; Volcano on mountain-grade Plains/Grassland/Tundra/Desert/Snow. Acceptance criteria: each legal combination has at least one reviewed sandbox preset or screenshot target and notes for asset/texturing follow-up. (`ADR-005`, `ADR-006`)
- [ ] [NORMAL] **Relief Transition Review For Overlay Features** — Audit how overlay features read across flat, hill, and mountain relief where logic allows or disallows them. Focus specifically on woods, rainforest, volcanic soil, geothermal fissure, volcano, marsh, oasis, and floodplains so hill lift, prop offsets, and terrain blending remain legible at a glance. Acceptance criteria: backlog notes identify which combinations need mesh offset, shader blend, decal, or clutter-density adjustments. (`ADR-005`, `ADR-006`)
- [ ] [NORMAL] **Floodplain River Readability Study** — Prototype 2-3 floodplain looks that visually imply river-fed sediment even before dedicated river spline rendering lands, using the simulated river-edge sandbox path as the review harness. Evaluate desert, plains, and grassland floodplains independently for contrast, moisture breakup, and adjacency readability. (`ADR-005`, `ADR-006`)
