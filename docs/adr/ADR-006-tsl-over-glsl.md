# ADR-006: TSL (Three Shading Language) over GLSL
**Date**: 2026-04-26
**Status**: Accepted

## Context

The engine renderer targets WebGPU via Three.js's WebGPU backend (`three/webgpu`).
WebGPU does not support GLSL — it uses WGSL for compute shaders. Three.js's
legacy WebGL material system (GLSL `ShaderMaterial`, `RawShaderMaterial`) is
incompatible with the WebGPU renderer.

Three.js provides Two shader paths for WebGPU:
1. **WGSL** — raw compute shaders, written directly as strings.
2. **TSL (Three Shading Language)** — a TypeScript-embedded node graph that
   compiles to either WGSL (WebGPU) or GLSL (WebGL) at runtime.

## Decision

All material shaders in `apps/engine` use **TSL nodes** imported from
`three/tsl`:

```typescript
import {
  storage, instanceIndex, color, mix, normalWorld,
  positionLocal, vec2, vec3, float, add, sub, mul, div,
  select, equal, texture, clamp, smoothstep, varying,
} from 'three/tsl';
```

The hex tile `instancedMesh` in `TileGrid.tsx` is driven entirely by TSL:
- Tile positions are computed GPU-side from the `q, r` values in the
  `StorageInstancedBufferAttribute` (read via `storage()` node).
- Biome colour is selected via `select(equal(typeIdNode, float(N)), …)` chains.
- Height displacement samples the heightmap texture via `texture()` node.
- Cliff shading uses `smoothstep` + `normalWorld.y` for face-angle blending.

The heightmap bake (`HeightmapCompute.ts`) uses WGSL directly because compute
shaders are not yet expressible in TSL. This is the only WGSL in the project.

## Consequences

**Easier:**
- TSL compiles to both WebGPU and WebGL, future-proofing the renderer.
- Modifier logic (e.g., loyalty-driven tile tint) can be injected dynamically
  by composing TSL nodes at runtime — no shader recompilation needed.
- TypeScript type-checking catches node composition errors at build time.

**Harder:**
- TSL API is not stable GLSL — documentation is sparse and evolving.
  Read Three.js source or the `three/tsl` type definitions when in doubt.
- Standard GLSL examples from the web do not translate 1:1.
- `MeshStandardNodeMaterial` replaces `MeshStandardMaterial` — only the
  node variant accepts TSL material assignments (`.colorNode`, `.roughnessNode`).
