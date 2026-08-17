---
id: T-X027
domain: cross
title: Build the pack-backed early-city food and growth loop
status: done
task_type: feature
priority: urgent
delivery_wave: gameplay-wave-3
depends_on: [T-L159, T-L161, T-L162, T-P035, T-P036, T-X025, T-X026]
blocks: [T-L104]
claimed_by: codex/t-x027-pack-backed-city-growth
completed_date: 2026-08-17
adr_impact: [ADR-001, ADR-002, ADR-004, ADR-014]
verification_surface: six-yield rules binding, worked-tile commands, early-city scenario, deterministic replay, live city HUD
linked_debt: []
linked_adr: [ADR-001, ADR-002, ADR-004, ADR-014]
created: 2026-08-17
updated: 2026-08-17
---

# T-X027: Pack-Backed Early-City Food and Growth Loop

Open gameplay Wave 3 with one deterministic, content-backed city loop that can
found a city, assign citizens, improve a worked tile with a Farm, complete a
Granary, and grow under Civilization VI Food and Housing rules. This removes
the legacy four-channel yield aliases before later city, district, improvement,
and leader mechanics build on them.

## Scope

- Replace the shared four-channel tile yield contract with independent Food,
  Production, Gold, Science, Culture, and Faith values
- Keep strategic stockpiles and other secondary currencies outside the six
  primary yield contract
- Add authoritative worked-tile assignments and a typed atomic command with
  ownership, radius, population, workability, and cross-city uniqueness rules
- Compute city output from its center plus worked tiles instead of every tile
  in its territory
- Project Farm and Granary runtime definitions from the compiled rules pack
  and fail closed when required content is missing or malformed
- Make improvements contribute derived yields rather than permanently baking
  their output into a tile's base yields
- Correct Food consumption, Housing growth multipliers, overflow retention,
  and active-player-only city progression
- Surface the six live city yields and worked tiles in the existing city UI
- Preserve deterministic save, restore, and replay behavior under the new
  rules and state contracts

## Acceptance Criteria

- Food, Production, Gold, Science, Culture, and Faith are independent through
  content, state, city calculation, UI projection, serialization, and hashing
- A Farm adds Food without changing Production; Faith survives end to end;
  Gold and Culture never alias one another
- The city center contributes automatically and assigned non-center tiles are
  limited by population, owned by that city, within radius three, workable,
  and not assigned to another city
- Invalid worked-tile assignments reject without mutating the source state
- Each citizen consumes 2 Food per turn
- Growth uses 100% speed with at least two spare Housing, 50% with one spare,
  25% at or above Housing, and stops at Housing plus five
- Food overflow is retained and only the active player's cities progress once
  per player turn
- Farm and Granary behavior comes from the bound compiled pack; Granary grants
  +1 Food and +2 Housing
- Food never advances a Production queue
- A seeded Farm-to-Granary-to-growth fixture replays to the identical state hash
- Logic, content/rules, portal, full-workspace typecheck, lint, and live browser
  verification pass

## Out of Scope

- Amenities, luxury-resource allocation, specialists, and governor assignments
- Gold or Faith purchases and production-cost scaling
- District adjacency, wonders, projects, occupation, razing, and liberation
- Tactical pathfinding, Zone of Control, combat presentation, and AI city plans
- Completing the remaining relief/feature compatibility cleanup in T-X012

## Result

- Replaced the shared four-channel economy aliases with independent Food,
  Production, Gold, Science, Culture, and Faith values across content, logic,
  protocol, engine projections, portal surfaces, save parsing, and hashing.
- Added a strict `SET_WORKED_TILES` command with ownership, territory, radius,
  population, workability, duplicate, and cross-city assignment validation.
- Made city output derive from the automatic center plus assigned citizens,
  including the Civilization VI city-center minimum and pack-derived
  improvement/building contributions.
- Projected Farm and Granary definitions from the compiled minimal pack;
  Farms add Food without mutating base tile yields, and Granaries cost 65
  Production while granting +1 Food and +2 Housing.
- Corrected citizen Food consumption, Housing growth bands, hard growth cap,
  Food and Production overflow, active-player city progression, and blocked
  unit overflow retention.
- Added six-yield city cards, effective worked-tile rows, citizen assignment,
  a pack-restricted building catalog, Gold/Faith treasury display, and a
  functional direct-canvas hex picker for the live play route.
- Added a seeded Farm-to-Granary-to-growth scenario that restores by command
  replay to the identical authoritative state and hash.

## Verification

- `@civ/logic`: 37 test files and 452 tests passed
- `@civ/portal`: 17 test files and 148 tests passed
- `@civ/content`: 1 test file and 2 tests passed
- `@civ/rules`: 2 test files and 12 tests passed
- Full-workspace typecheck passed across 9 projects
- Repository lint and `git diff --check` passed
- Live `/play` QA selected the starting Settler through the renderer, founded
  a city, assigned one citizen, displayed all six yields, exposed Granary as
  the bound building, and queued it with no application console errors
