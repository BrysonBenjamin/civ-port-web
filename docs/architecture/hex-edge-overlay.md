# Hex Edge Overlay

This document defines the canonical renderer technique for rivers and cliffs on
hex borders.

## Canonical Technique

Hex-edge overlays render as **top-face strip meshes** that sit just above the
terrain cap.

- The overlay source of truth is the flat-top corner ring in `@civ/math`.
- Each visible border side is defined by an exact consecutive corner pair:
  `N`, `NE`, `SE`, `S`, `SW`, `NW`.
- Each overlay strip is a quad:
  - outer edge = exact corner-to-corner border segment
  - inner edge = the same segment shifted inward toward the hex center

The outer edge must lie exactly on the canonical corner pair. The strip extends
inward only; it is never centered around the border line.

## Ownership vs Rendering

Game logic ownership remains unchanged:

- stored edges: `NE`, `E`, `SE`
- serialized in `edgeMask`
- resolved between adjacent tiles through shared ownership helpers

Rendering does **not** infer geometry from center-to-center bisectors anymore.
Instead:

1. Resolve a logical owned edge to a visible side.
2. Resolve the visible side to the canonical corner pair.
3. Build the strip quad from that corner pair plus an inward offset.

For opposite-side previews such as `S`, `SW`, and `NW`, ownership may still
live on neighboring tiles, but the rendered strip is still built from the
target hex's visible side geometry.

## Shared Math Contract

`packages/math/src/hexMath.ts` is the canonical geometry source for:

- flat-top vertex ring generation
- visible side corner-pair segments
- visible-side ownership resolution
- border strip local/world point generation

Engine code should consume those helpers directly and must not invent alternate
edge primitives, centered bars, or ad hoc side mappings.

## Debugging

Red corner dots may be rendered as optional debug markers for the canonical
corner ring.

- Corner markers are a separate debug aid.
- They are not part of the overlay technique itself.
- Guide-line comparison geometry is not part of the canonical system.

## Why Strips Instead of Bars

Centered 3D bars are a poor fit for hex-border overlays because they introduce
thickness, perspective drift, and inset-looking diagonals even when the segment
math is correct.

Top-face strips avoid that by matching the actual visible border shape:

- exact border alignment on the outer edge
- consistent inward thickness
- stable appearance in top-down and angled views
- one geometry model for normal rendering and sandbox preview scenes
