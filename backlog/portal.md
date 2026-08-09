# Portal Backlog (`apps/portal`)

> **Append-only.** Add `- [ ]` items below. Do NOT check off, delete, or reorder existing items.
> Pending items can later be promoted into `tasks/active/` during triage.
>
> **Format:** `- [ ] [PRIORITY] **Title** — Description. Acceptance criteria if known. (`ADR-003`, `D-005`)`
>
> Priority tokens: `[URGENT]` `[HIGH]` `[NORMAL]` `[LOW]` (defaults to `[NORMAL]` if omitted)

---

## Game HUD & UI

## Map & Rendering

- [ ] [HIGH] **Compact pending engine messages across reconnects** — Keep only the latest scene-bootstrap or preview message and latest overlay update per iframe connection generation, clearing stale queued work when the frame identity changes so reconnects cannot replay obsolete scenes. (`T-X019`, `T-X023`, `ADR-003`, `D-010`)

## Developer Experience
