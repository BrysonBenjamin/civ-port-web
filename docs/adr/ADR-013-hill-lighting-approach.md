# ADR-013: Hill Lighting — Stylized colorNode Shading over PBR Displacement Normals

**Date**: 2026-05-16
**Status**: Accepted
**Domain**: Engine

## Context

ADR-011 chose TSL vertex displacement to render hills. After implementing the
fractal hill field and subdivided hex prism geometry (`hexPrismGeometry.ts`,
8 cap rings × 36 slices + 6 wall quads per side), the question became how to
make displaced hill surfaces respond to lighting — so players can read ridge
silhouettes and shadow relationships — while keeping full biome colors visible.

Two approaches were attempted:

1. **PBR displacement normals via `mat.normalNode`** — derive per-pixel view-space
   normals from the displaced geometry using screen-space derivatives of `positionView`,
   set those on `mat.normalNode` to let Three.js's PBR pipeline (hemisphere + directional
   lights) do the shading work.

2. **Stylized colorNode shading** — compute a local-space NdotL against a faux sun
   direction inside the TSL `colorNode`, apply the result as a cool-shadow / warm-sun
   color tint (`directionalTint`) and a per-biome hill shade scalar (`hillShadeScalar`).

## Decision

Use **stylized colorNode shading**. PBR displacement normals via `mat.normalNode` were
rejected (see below).

### Implementation

All shading lives inside the `useMemo` material block in `TileGrid.tsx`:

**Faux sun** (world-space, matches scene `directionalLight` at azimuth=255, elevation=35):
```ts
const fauxSunDir = normalize(vec3(float(-0.62), float(0.45), float(0.64)));
```

**Local-space displaced surface normal** — used only for stylized NdotL, not for PBR:
```ts
const displacedSurfaceNormal = normalize(cross(dFdy(finalPosition), dFdx(finalPosition)));
const terrainSunLitMask = smoothstep(float(-0.15), float(0.85), dot(displacedSurfaceNormal, fauxSunDir));
```

**Directional tint** — cool/warm color grade applied to all terrain; keeps shadow-side
tiles readable as color rather than collapsing to near-black:
```ts
const shadowColorTint = vec3(float(0.74), float(0.80), float(0.94));
const sunColorTint    = vec3(float(1.06), float(1.02), float(0.94));
const directionalTint = mix(shadowColorTint, sunColorTint, terrainSunLitMask);
```

**Hill shade scalar** — emphasis multiplier applied only on the cap (gated by
`topSurfaceBlend`); widens apparent light/shadow contrast on hill surfaces:
```ts
const hillShadeScalar = mul(
  mul(
    mix(float(0.92), float(1.06), hillHighlightMask),
    mix(float(0.96), float(1.08), hillShadowMask),
  ),
  mix(float(0.82), float(1.12), hillSunLitMask),
);
```

**Application**: `hillCapTinted = mul(hillFinalSurfaceColor, directionalTint)` then
`styledHillSurfaceColor = mul(hillCapTinted, mix(1.0, hillShadeScalar, topSurfaceBlend))`.
The scene's hemisphere and directional lights operate normally on the mesh's geometry
normals (all cap verts are `(0, 1, 0)`, side verts are outward-facing — both correct).

## Why Not PBR Displacement Normals

**Attempted**: `mat.normalNode = normalize(cross(dFdy(positionView), dFdx(positionView)))`.

`positionView` is derived by Three.js from `mat.positionNode`, so its screen-space
derivatives should give view-space tangents whose cross product is the view-space surface
normal — theoretically correct input for `mat.normalNode`.

**What went wrong**: the cross product winding in WebGPU's screen-space derivative
convention produced normals pointing away from the camera on essentially all faces.
PBR `NdotL ≈ 0` across the board → only the dim hemisphere fill contributed → terrain
rendered as uniform near-black regardless of biome or displacement. Flipping the cross
product order (`dFdx × dFdy`) was not tested before reverting, but there is a deeper
structural reason to avoid this path:

All cap vertex normals in `hexPrismGeometry.ts` are `(0, 1, 0)` (flat). Without
hard-edge boundary quads or per-vertex differential normals baked into the geometry,
any derivative-based normal map captures only the smooth TSL displacement polynomial,
not the geometry's actual face orientation. The stylized shading in `colorNode` captures
the same displacement signal (via `displacedSurfaceNormal`) and applies it as color tone,
which works regardless of space convention issues.

## Consequences

### Easier

- Biome colors, hill texture, and directional shadow read simultaneously — the
  primary goal
- No space-convention pitfalls: stylized NdotL uses local-space vectors throughout
- `mat.normalNode` is absent; Three.js uses geometry vertex normals for PBR, which
  are correct and produce stable ambient fill from hemisphere and directional lights
- `hillShadeScalar` and `directionalTint` values are easy to tune independently
  (color grade vs. shadow depth)

### Harder

- Shadow depth is bounded by the stylized multiplier range (`0.82–1.12` for hills,
  `0.74–1.06` color tint). At steep top-down camera angles the shadow reads as a color
  shift more than a geometric shadow
- Hill ridgeline shadows are driven by the continuous fractal noise field, not by
  actual geometry occlusion — adjacent tiles do not cast shadows on each other

## Future Work

### Shape improvement

- **More dramatic peak variation**: current `mx_fractal_noise_float` with 4 octaves
  gives rolling hills; adding a sharpening pass (e.g. `abs(noise) * gain`) could
  produce sharper mountain ridges distinct from smooth hills
- **Biome-specific profile**: mountains on tundra/snow tiles could use a higher peak
  amplitude and narrower footprint than tropical or plains hills
- **Hill cluster boundary fade**: the `hillSurfaceMask` blends hill shading in/out
  per-tile; adding a soft inter-tile noise fade at tile edges could reduce the
  visible hex-shaped boundary of hill shading

### Extended shadow physics

- **Tile-to-tile cast shadows**: the scene `directionalLight` already exists; enabling
  `castShadow` / `receiveShadow` on the instanced terrain mesh would give geometrically
  correct inter-tile shadows. Requires tuning `shadowMap.type` (PCFSoftShadowMap),
  `shadow.camera` frustum, and `shadow.bias` to avoid self-shadowing artifacts on the
  subdivided cap
- **Contact shadow at tile bases**: a cheap screen-space ambient occlusion pass (or a
  baked AO term using the `mat.aoNode` slot already wired to `float(1.0)`) could deepen
  the visual weight of tiles sitting against each other
- **View-space displacement normals (revisit)**: if PBR normal mapping is desired in a
  future pass, the correct approach is to transform `displacedSurfaceNormal` from local
  space into view space explicitly via the inverse-transpose of the view matrix (exposed
  in TSL as `modelViewMatrix`), rather than using screen-space derivatives of
  `positionView` whose winding convention is implementation-defined in WebGPU

## Implementing Tasks

- T-E100, T-E101: hill elevation scaffolding and geometry (prior work)
- ADR-011: vertex displacement strategy (prior decision)
