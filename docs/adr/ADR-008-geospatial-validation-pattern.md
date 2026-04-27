# ADR-008: Geospatial Validation Pattern for District Placement
**Date**: 2026-04-27
**Status**: Accepted
**Sprint**: 1.1 — Entity Ownership & Unstacked Placement

## Context

A City is not a single tile. It is a logical entity that *owns* a set of hexes
and contains zero or more **Districts** — specialised facilities (Campus,
Encampment, Aqueduct, …) each occupying exactly one owned hex.

District placement must enforce spatial constraints:

- **Encampment** — must not be placed adjacent to any City Center (military
  districts cannot be built inside a city's core ring).
- **Aqueduct** — must be adjacent to a mountain hex (acts as a water source
  proxy until river tiles are implemented).
- All districts — cannot be placed on a hex already occupied by another
  district; the hex must belong to the placing city's territory.

Two implementation strategies were considered:

### Option A — Cached spatial index
Build a `Map<HexId, DistrictType>` lookup alongside `GameState.districts`.
Lookups become O(1) per hex. Requires a second data structure to stay in
sync on every `PLACE_DISTRICT`, `RAZE_CITY`, and any future district-removal
command.

### Option B — Runtime neighbour iteration
At validation time, iterate `state.districts` (linear scan) and the
target hex's six neighbours (constant work = 6 map lookups). No secondary
cache; pure functional; requires only `GameState.districts: readonly District[]`.

### Why Option B was chosen

| Factor | A (cached index) | B (runtime iteration) |
|--------|------------------|-----------------------|
| Lookup cost | O(1) | O(d) where d = total districts |
| Cache invalidation | Every district mutation | N/A — no cache |
| State shape complexity | Two sources of truth | Single source of truth |
| Determinism risk | Cache divergence possible | None |
| Map size bound | 64 × 64 = 4 096 tiles max | Same bound applies |

District counts in a typical game remain in the low hundreds. O(d) iteration
at player-action frequency (not per-frame) is negligible. The immutability
guarantee (`packages/logic` forbids mutation) makes cache invalidation
error-prone without offsetting benefit at this scale.

## Decision

All geospatial validation is performed at **runtime** via pure functions over
`GameState.districts` and `GameState.map`. No spatial cache is maintained.

### Coordinate system

Flat-top axial `(q, r)` throughout, consistent with ADR-007. The derived
third axis `s = -q - r` is computed on demand via `hexS()` when needed but is
not stored. `HexId = "q,r"` string keys index `GameState.map`.

### Validation pipeline (evaluated in order)

```
PLACE_DISTRICT command
  │
  ├─ 1. Player owns city
  │      city.owner_id === activePlayer.player_id
  │
  ├─ 2. City owns target hex
  │      city.territory.includes(targetHexId)
  │
  ├─ 3. No existing district on target hex
  │      !state.districts.find(d => d.hex_id === targetHexId)
  │
  └─ 4. Type-specific spatial rules
         ENCAMPMENT → hexDistance(target, cityCenter) > 1
                       AND hexDistance(target, any other cityCenter) > 1
         AQUEDUCT   → any neighbour of target has feature === "mountains"
         others     → no additional constraint
```

Each rule is implemented as a pure predicate in
`actions/handlers/placeDistrict.ts`. The pipeline short-circuits on the first
failure and returns a human-readable `reason` string.

### District entity shape

```typescript
interface District {
  readonly district_id: string;  // deterministic: "${cityId}:${districtType}:${hexId}"
  readonly city_id: string;
  readonly type: DistrictType;
  readonly hex_id: HexId;
}
```

`district_id` is deterministically derived from its three natural keys
(`cityId`, `districtType`, `hexId`), avoiding a mutable counter and ensuring
replay-safe IDs.

`CITY_CENTER` is a `DistrictType` but is **not** placeable via `PLACE_DISTRICT`.
It is created automatically when a city is founded (`FOUND_CITY` action) and
represents the city's origin hex.

### State additions

```typescript
// GameState (new field)
districts: readonly District[];

// City (new field)
districtIds: readonly string[];
```

`City.districtIds` is a derived index (subset of `GameState.districts`) kept
in sync by `placeDistrict.perform()`. It exists for fast city-scoped queries
without iterating all districts.

## Consequences

**Easier:**
- Validation logic is a pure function of `GameState` — trivially testable
  with inline state fixtures (no mock infrastructure).
- Adding new district types requires only a new predicate in `placeDistrict.ts`
  and a new `DistrictType` variant — no cache schema changes.
- Deterministic IDs make district state reproducible across replays and
  multiplayer sync.

**Harder:**
- Adding hundreds of districts (modded maps) would increase validation cost
  linearly. If this becomes a profiling bottleneck, introduce a
  `spatialIndex: Record<HexId, string>` cache alongside `districts` (Option A)
  as a pure-read derived projection, populated in `perform()` alongside the
  district array.
- The `CITY_CENTER` guard in `validate()` must be kept as map size grows —
  all city positions are in `state.cities.map(c => c.position)`, which is O(c).
