---
id: T-L115
domain: logic
title: Tune river source selection and minimum path quality
status: in-progress
priority: high
depends_on: [T-L112, T-X008]
blocks: []
claimed_by: codex/t-x008-wrap-worldgen
linked_debt: []
linked_adr: [ADR-001, ADR-005, ADR-007, ADR-008]
created: 2026-05-09
updated: 2026-05-09
---

# T-L115: River Source and Length Tuning

Reduce tiny isolated rivers by tightening where sources are allowed to spawn
and by requiring traced paths to meet a minimum quality bar before they are
committed to the generated map.

## Scope

- Filter source vertices away from trivial coastal starts and map-edge outlets
- Tune source spacing and inland-distance heuristics so dense maps do not spawn
  multiple micro-rivers from the same upland pocket
- Add a minimum accepted river length or comparable path-quality gate before a
  traced river is stamped into tile edge state
- Preserve deterministic generation and `riverDensity` behavior while reducing
  short dead-end rivers

## Acceptance Criteria

- Generated maps no longer produce frequent 2-3 edge isolated rivers near
  coastlines or map seams
- River starts still originate from uplands and remain deterministic for the
  same seed and settings
- The resulting river counts remain sensitive to `riverDensity`
- Regression tests cover source inland distance and minimum river length
