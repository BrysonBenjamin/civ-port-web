# `@civ/content`

Static, JSON-backed gameplay content validated and compiled through
`@civ/rules`.

The current `minimal-core` pack is a Wave 1 compiler fixture. It proves the six
canonical yields, cross-content references, ruleset compatibility, and stable
hashing. It is not yet wired into `@civ/logic`; the existing logic registries
remain runtime-authoritative until a dedicated migration task switches that
boundary.
