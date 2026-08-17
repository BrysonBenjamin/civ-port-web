# ADR-014: Contract Authoring Standard — TypeScript Schemas with JSON Data Contracts
**Date**: 2026-05-17
**Status**: Accepted
**Domain**: Cross

## Context

The project now has several different kinds of "contracts":

- shared runtime contracts such as `Tile`, `WorldgenSettings`, and buffer-facing
  encodings in `packages/types/src/index.ts`
- logic-local blueprint dictionaries such as
  `UNIT_BLUEPRINTS` in `packages/logic/src/blueprints/data/units.ts`,
  `DISTRICT_BLUEPRINTS` in `packages/logic/src/blueprints/data/districts.ts`,
  and
  `BUILDING_BLUEPRINTS` in `packages/logic/src/blueprints/data/buildings.ts`
- versioned import/export-safe contracts such as
  `WorldgenRecipe` in `packages/types/src/index.ts` compiled and validated in
  `packages/logic/src/worldgen/recipe.ts`
- governance metadata stored as Markdown + YAML frontmatter under `tasks/`

At the same time, some domains already show duplication:

- lightweight runtime unit templates in
  `UNIT_TEMPLATES` in `packages/logic/src/types.ts` and richer unit blueprints
  in `UNIT_BLUEPRINTS` from `packages/logic/src/blueprints/data/units.ts`
- active progression DAG data in
  `TECH_NODES` in `packages/logic/src/systems/progression/techTree.ts` and a
  separate technology catalog in
  `TECH_BLUEPRINTS` from `packages/logic/src/blueprints/data/technologies.ts`

We need one standard for:

1. where schemas live
2. which contracts should be externalized as files
3. whether YAML or JSON is the default file format
4. how future systems such as appeal should be modeled without creating more
   parallel contract surfaces

## Decision

### 1. TypeScript remains the schema authority

All canonical contract shapes are defined in TypeScript first.

- Shared cross-package/runtime contracts live in `@civ/types`
- Logic-only contract types live in the owning logic module
- External contract files must be validated against explicit TypeScript-backed
  schemas before use

No file format replaces TypeScript as the source of truth for schema shape,
allowed enum values, or helper semantics.

### 2. Contracts are split into three categories

#### A. Runtime and execution contracts — TypeScript only

These stay in code and are not authored directly as YAML or JSON:

- `GameState`, `Command`, `GameEvent`, action payloads, and system outputs
- renderer/buffer contracts
- generated world snapshots and analysis structs
- resolver logic, validation logic, and any contract that depends on functions
  or procedural behavior

Examples:

- shared worldgen and tile contracts in `packages/types`
- modifier resolution behavior in
  `packages/logic/src/modifiers/resolver.ts`
- resource accumulation logic in
  `packages/logic/src/systems/resources/resourceSystem.ts`

#### B. Static gameplay blueprints — externalizable data contracts

These are good candidates for file-backed contracts because they are primarily
data:

- units
- districts
- buildings
- technologies and civics
- governments and policy cards
- adjacency rules
- terrain/resource lookup tables
- worldgen preset libraries and saved/imported recipes

These contracts must remain JSON-safe and inert:

- plain objects, arrays, strings, numbers, booleans, and null
- no functions
- no implicit behavior hidden in the file format

#### C. Documentation and workflow metadata — YAML allowed

YAML remains acceptable for human-maintained documentation metadata such as task
frontmatter, because those files are documentation artifacts rather than runtime
gameplay contracts.

This exception does not establish YAML as the default gameplay contract format.

### 3. JSON is the default file format for externalized contracts

For contracts in category B, JSON is the default and preferred format.

#### Why JSON over YAML

JSON is chosen because it is:

- less ambiguous than YAML
- easier to validate deterministically
- a direct match for the project's existing "JSON-safe" ADR language
- safer for import/export, persistence, IPC-adjacent tooling, and test fixtures
- easier for generators and automated transforms to round-trip without
  surprising type coercions

By contrast, YAML adds ergonomics for human authors but also adds:

- implicit scalar coercion edge cases
- multiple equivalent syntaxes for the same data
- anchors/aliases/merge behavior that complicates validation and review
- an extra parser/tooling dependency path that the runtime contract system does
  not currently need

### 4. YAML is not the default gameplay contract format

New gameplay contracts must not introduce YAML as their canonical storage format
unless a future ADR explicitly approves a YAML authoring pipeline for a
specific domain.

If a domain later proves that YAML authoring ergonomics are worth it, the
allowed model is:

`YAML source -> validation/compile step -> canonical JSON-safe data -> typed runtime consumption`

Even in that case, YAML is an authoring convenience layer, not the canonical
runtime contract boundary.

### 5. New systems should externalize rules, not algorithms

Future features such as appeal should follow this split:

- the appeal calculator stays in TypeScript
- thresholds, adjacency/source weights, and content-facing modifiers may live in
  JSON-safe contract data

For example, a future appeal system may externalize:

- appeal thresholds (`breathtaking`, `charming`, etc.)
- feature/improvement/district contributions
- consumer rules for Neighborhoods, National Parks, and related unlocks

It should not externalize:

- traversal logic
- neighborhood search algorithms
- procedural map evaluation code

### 6. Avoid duplicate contract surfaces

Each domain should have one canonical data contract per concept.

When a concept exists in both lightweight runtime form and richer content form,
the richer blueprint contract should be treated as the primary authoring surface
and derived runtime helpers should be generated or projected from it rather than
hand-maintained in parallel.

Current duplicated domains such as unit and technology catalogs should be
converged toward a single canonical contract over time.

## Consequences

**Easier:**

- Future content systems get one default answer: TypeScript schema + JSON file
  when externalization is justified
- Import/export and saved-contract features align with the existing
  `WorldgenRecipe` direction
- Review becomes clearer because data changes and algorithm changes are
  separated
- Systems like appeal can grow as data-driven rule sets without trying to store
  executable behavior in contract files

**Harder:**

- Existing duplicated blueprint/runtime dictionaries should be cleaned up over
  time
- JSON is less pleasant than YAML for large hand-authored files and does not
  support comments
- Any future desire for YAML authoring requires an explicit compile/validation
  pipeline rather than ad hoc file loading

## Implementing Tasks

- `T-L161` — introduced the versioned JSON rules-pack schema, strict
  deterministic compiler, and first file-backed official content fixture
- `T-L162` — bound compiled content identity and standard-start data to logic
  sessions with versioned command-log save and replay verification
