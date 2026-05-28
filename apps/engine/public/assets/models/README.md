# Entity GLB Drop-In Guide

This tree holds all 3-D entity meshes consumed by `@civ/engine` at runtime.
The folder layout matches the categories declared in
`packages/assets/src/index.ts` (`AssetManifest.models`).

```
public/assets/models/
  units/         — combat and civilian unit meshes
  buildings/     — city center and district meshes
  features/      — terrain feature meshes (woods, mountains, etc.)
  improvements/  — player-built tile improvements (farm, mine, etc.)
  resources/     — strategic / bonus / luxury resource props
  wonders/       — natural and built wonders
```

## Adding a new mesh

1. Export the model from your DCC tool as a `.glb` (glTF 2.0 binary).
2. Drop it into the matching folder, e.g. `units/horseman.glb`.
3. Register it in `packages/assets/src/index.ts` under the matching category:
   ```ts
   units: {
     // ...
     HORSEMAN: "/assets/models/units/horseman.glb",
   }
   ```
4. The type ID key (`HORSEMAN`) must match the simulation's `Unit.type_id`
   (or the equivalent `type_id` field for the category). No other code changes
   are required — `useEntityModel(category, typeId)` resolves the path through
   the manifest, and `UnitManager` swaps the GLB in once it loads.

## Fallback behaviour

- If a manifest entry does **not** exist for a type ID, the renderer uses the
  procedural fallback geometry (sphere for units, etc.).
- If a manifest entry exists but the file 404s, the loader logs a warning and
  falls back to the procedural geometry — no crash.
- Low-poly facets render profile (`?env=sandbox&profile=lowPolyFacets`) keeps
  procedural geometry regardless of GLB availability so the style stays
  consistent.

## Scale & pivot conventions

All meshes are normalized at load time to a target world-space height, so you
do not need to match these dimensions exactly — but staying close to them
avoids visual surprises:

| Category    | Target height | Pivot                                  |
| ----------- | ------------- | -------------------------------------- |
| units       | 0.6 units     | Base at Y=0, centered on XZ            |
| buildings   | 1.2 units     | Footprint corner / center at Y=0       |
| features    | 1.0 units     | Base at Y=0, centered on XZ            |
| improvements | 0.5 units    | Base at Y=0, centered on XZ            |
| resources   | 0.4 units     | Base at Y=0, centered on XZ            |
| wonders     | 1.6 units     | Base at Y=0, centered on XZ            |

The loader normalizes by *bounding-box height* (not max dimension), so meshes
that are very wide for their height may overflow the hex; design accordingly.

## Manual tuning

Tweak art directly by re-exporting the GLB — no rebuild of `packages/assets`
is required since `AssetManifest` only stores public URLs. The Vite dev
server hot-serves the new file on next page load.
