# `@civ/rules`

Pure TypeScript contracts and deterministic compilation for JSON-backed
gameplay content.

## Version 1 boundary

A rules pack declares:

- its schema version, supported rulesets, layer, priority, and dependencies
- ordered `define`, `replace`, and `remove` operations
- typed content definitions and explicit cross-content references
- inert requirement, target, formula, effect, trigger, and phase syntax trees

Pack composition is deterministic. Dependencies are resolved first, then ready
packs are ordered by layer, priority, and ASCII pack id. The layer order is:

`base -> ruleset -> content -> persona -> mode -> scenario -> user`

Compilation fails on malformed JSON, missing dependencies, dependency or
prerequisite cycles, unsafe overrides, unresolved references, reference-kind
mismatches, or executable identifiers absent from the supplied runtime
registry. Successful output includes sorted definition indexes, source-pack
ownership, and a deterministic identity hash.

The package only compiles contracts. `@civ/logic` can bind compiled identity and
bootstrap data to a game session, but executing effects and evaluating formulas
remain separate runtime tasks.
