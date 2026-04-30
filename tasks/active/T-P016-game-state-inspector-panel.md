---
id: T-P016
domain: portal
title: Game state inspector panel
status: todo
priority: normal
depends_on: []
blocks: []
claimed_by: null
linked_debt: []
linked_adr: []
created: 2026-04-30
updated: 2026-04-30
---

# T-P016: Game State Inspector Panel

Dev-only panel (toggled via `?debug` URL param) showing raw `GameState` as a collapsible JSON tree.

## What to Do

1. Create `apps/portal/src/components/StateInspector.tsx`
2. Detect `?debug` in the URL; conditionally render the panel (do not import in production)
3. Use dynamic `import()` or Next.js `dynamic()` with `ssr: false` to ensure zero production bundle impact
4. Display `useGameStore.getState().gameState` as a collapsible JSON tree (a lightweight library or hand-rolled `<details>` tree is fine)

## Acceptance Criteria

- Visible only when `?debug` URL param is present
- Does not affect production bundle size (code-split / dynamic import)
- Shows full `GameState` as collapsible JSON
