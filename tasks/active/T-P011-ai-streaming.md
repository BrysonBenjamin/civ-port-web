---
id: T-P011
domain: portal
title: Enable AI Vibe Console streaming via Vercel AI SDK
status: blocked
priority: normal
depends_on: []
blocks: []
claimed_by: null
linked_debt: [D-003]
linked_adr: []
created: 2026-04-27
updated: 2026-04-28
---

# T-P011: Enable AI Vibe Console Streaming

Wire up the Vercel AI SDK `streamText` call in `apps/portal/src/app/api/ai/route.ts` once an `OPENAI_API_KEY` is provisioned.

## Blocked By

`OPENAI_API_KEY` environment variable not yet provisioned. Route currently stubs a hardcoded response.

## What to Do When Unblocked

1. Add `OPENAI_API_KEY` to `.env.local` (gitignored)
2. Uncomment the `streamText` import and call in `apps/portal/src/app/api/ai/route.ts`
3. Remove the hardcoded stub response
4. Verify streaming works end-to-end in the portal UI

## Files

- `apps/portal/src/app/api/ai/route.ts` — main change
- `apps/portal/src/lib/ai/config.ts` — system prompt and model config (`gpt-4o-mini`)

## Acceptance Criteria

- Streaming responses visible in AI Vibe Console UI
- No fallback stub in production code path
- `OPENAI_API_KEY` documented in `.env.example` at repo root (already done by T-X003)
