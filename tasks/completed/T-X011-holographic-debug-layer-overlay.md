---
id: T-X011
domain: cross
title: Holographic debug layer overlays as per-tile RGBA blend in engine
status: done
priority: normal
depends_on: [T-X010]
blocks: []
claimed_by: keen-mahavira-910761
linked_debt: [D-010]
linked_adr: [ADR-003, ADR-005, ADR-006]
created: 2026-05-11
updated: 2026-05-11
completed_date: 2026-05-11
---

# T-X011: Holographic Debug Layer Overlays

Replace the tile-replacement approach for debug visualization layers (Elevation,
Moisture, Temperature, Tectonic, Hydrology, Ownership) with a per-tile RGBA
color overlay blended in the TSL shader on top of real terrain geometry.

## Motivation

The previous approach swapped terrain types and features to fake debug layers
using the base tile color. This destroyed terrain readability during inspection
and required per-layer tile transform logic tied to the terrain model. The
holographic overlay keeps real terrain visible underneath and composes cleanly
with any future layers.

## Architecture

### Transport: `overlayColors?: Float32Array` on `InitMapEvent`

Added to `packages/protocol/src/index.ts` and `EngineSceneData` in
`apps/engine/src/environments/shared/types.ts`. Threaded through
`sceneDataFromInitMapEvent`, `validateInitMapEventForRender`, and
`buildInitMapEvent` in `portalMessages.ts`. Sent via `postMessage` structured
clone (~36KB for 48×48 map, ~100KB for 80×80).

### Engine: second `StorageInstancedBufferAttribute` in `TileGrid.tsx`

A `overlayAttr` (`StorageInstancedBufferAttribute`, 4 floats/tile RGBA) is
created from `overlayBuffer` (or a zero-filled fallback). In the TSL material
graph, overlay is read per-instance as `vec4`, alpha is multiplied by
`topSurfaceBlend = smoothstep(0.72, 0.97, normalWorld.y)` to restrict overlay to
the top face of hex prisms, then blended with `mix(terrainColor, overlayRgb,
overlayAlpha)`. Applied to both the palette fallback path and the splat material
path.

`overlayAttr` prop passed through to all three TileGrid bands in the wrapped
world render in `EngineViewport.tsx`.

### Portal: `computeLayerOverlayColors` in `apps/portal/src/app/play/page.tsx`

Computes a `Float32Array(count * 4)` sorted by `(r, q)` — matching
`generateMapBuffer`'s instance order — using per-tile `WorldTileSnapshot` fields
for each layer. The six layers and their color palettes:

| Layer | Palette |
|-------|---------|
| Elevation | deep blue → lowland green → peaks white |
| Moisture | arid orange → dry yellow → wet dark green (water at 0.45α) |
| Temperature | frigid near-white → cold → temperate → warm → hot red |
| Tectonic | stable dark blue → cyan → green → orange → extreme red |
| Hydrology | sources cyan, rivers blue, confluences green, outlets purple, lake sinks teal |
| Ownership | water soft blue, mountains gray, land warm neutral |

All overlays use `OVERLAY_ALPHA = 0.74` as the base alpha (adjusted per layer/tile).

`buildInitMapEvent` was simplified to pass `snapshot.map` directly (real tile
data) and append `overlayColors`. The sidebar color-swatch legend panel was added
to the /play UI in place of the old text legend.

## Files Changed

| File | Change |
|------|--------|
| `packages/protocol/src/index.ts` | `overlayColors?: Float32Array` on `InitMapEvent` |
| `apps/engine/src/environments/shared/types.ts` | `overlayColors?: Float32Array` on `EngineSceneData` |
| `apps/engine/src/environments/shared/portalMessages.ts` | Thread `overlayColors` through 3 functions |
| `apps/engine/src/environments/shared/EngineViewport.tsx` | Pass `overlayBuffer` to TileGrid bands |
| `apps/engine/src/TileGrid.tsx` | `overlayAttr` + TSL blend in both material paths |
| `apps/portal/src/app/play/page.tsx` | `computeLayerOverlayColors`, swatch legend, simplified `buildInitMapEvent` |
| `apps/portal/src/components/MapgenSidebar.tsx` | Remove corner-markers prop (cleanup) |

## Known Debt (D-010)

- `computeLayerOverlayColors` runs synchronously on the React render thread.
  For 80×80 maps (6400 tiles), this is ~1ms but should be moved to a `useMemo`
  with stable deps or a Web Worker for larger maps.
- Every `overlayAttr` change (new `Float32Array` in `useMemo`) triggers the full
  TSL `materialNode` graph to recompile. Mutating the buffer in-place with
  `needsUpdate = true` would eliminate shader recompiles on layer switch.
- `overlayColors` is structured-cloned through the iframe postMessage boundary
  on every `INIT_MAP`. A dedicated `UPDATE_OVERLAY` IPC message type would avoid
  re-sending full map data on layer-only changes.
