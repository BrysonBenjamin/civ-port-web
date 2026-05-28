# Cloudflare Deployment

Two separate Cloudflare projects — the portal runs as a **Cloudflare Worker** via [OpenNext for Cloudflare](https://opennext.js.org/cloudflare), the engine deploys as a **Cloudflare Pages** static site (Vite SPA). Both are free tier with global CDN.

## Projects

| Project | App | Type | Scripts | Output |
|---------|-----|------|---------|--------|
| `portal` | `apps/portal` | Workers (OpenNext) | `pnpm cf:build` / `pnpm cf:deploy` | `.open-next/` |
| `civ-engine` | `apps/engine` | Pages (static) | `pnpm build` | `apps/engine/dist` |

Set **Node.js version** to `22` in both projects.

---

## Step 1 — Deploy the Engine (Cloudflare Pages)

1. In the Cloudflare Pages dashboard, create a new project connected to this repo.
2. Root directory: **repo root**.
3. Build command: `npx turbo build --filter=@civ/engine`
4. Build output directory: `apps/engine/dist`
5. No environment variables needed.
6. Deploy. Note the assigned URL, e.g. `https://civ-engine.pages.dev`.

---

## Step 2 — Deploy the Portal (Cloudflare Workers via OpenNext)

The portal uses `@opennextjs/cloudflare` to wrap Next.js output for the Workers runtime. `apps/portal/wrangler.toml` is pre-configured (project name `portal`, entry `.open-next/worker.js`, assets binding `ASSETS`). `apps/portal/open-next.config.ts` uses the default Cloudflare adapter.

### Build and deploy

```bash
cd apps/portal

# Build: runs `next build` then the OpenNext Cloudflare adapter
pnpm cf:build

# Build + deploy to Cloudflare in one step
pnpm cf:deploy

# Build + local Wrangler preview (closest to production behaviour)
pnpm cf:preview
```

### Set the engine URL

After deploying the engine in Step 1, configure the engine URL. Either:

**Cloudflare dashboard** — Workers → `portal` → Settings → Variables:
```
NEXT_PUBLIC_ENGINE_URL = https://civ-engine.pages.dev
```

**Or `wrangler.toml`** (add before deploying):
```toml
[vars]
NEXT_PUBLIC_ENGINE_URL = "https://civ-engine.pages.dev"
```

Replace with your actual engine URL from Step 1.

---

## Edge Worker SSR — Error 1102 prevention

Cloudflare Workers enforce a **10 ms CPU budget** per request. Components that touch browser APIs must be excluded from the SSR pass to avoid this limit.

**Pattern already applied** — `LandingEngine` is loaded via `dynamic(..., { ssr: false })` in the landing page. This prevents the OpenNext edge handler from pre-rendering it during SSR, which would pull in the iframe/`EngineProvider` evaluation path and blow the 10 ms budget.

`EngineProvider` itself uses a `hasMounted` guard so it emits only a static black-div placeholder during SSR; the iframe never renders on the edge.

**Rule for new code** — any component that uses `window`, `navigator`, `localStorage`, WebGPU, or other browser-only APIs must be imported with `dynamic(..., { ssr: false })` at the page level. Never rely on `"use client"` alone to suppress SSR on the edge.

---

## Local verification

```bash
# Standard Next.js dev server — fast iteration, node runtime (no Wrangler)
cd apps/portal && pnpm dev

# Full Cloudflare simulation — uses Wrangler + Miniflare, matches production
cd apps/portal && pnpm cf:preview
```

Use `pnpm cf:preview` to catch 1102-class issues before deploying. The node dev server will not surface them.

---

## Branch → Environment Mapping

| Branch | Environment | How to deploy |
|--------|-------------|---------------|
| `develop` | Staging (preview) | `cd apps/portal && pnpm cf:preview` |
| `main` | Production | `cd apps/portal && pnpm cf:deploy` |

**Staging flow (`develop`):**
```bash
# After merging feature PRs into develop, run a staging smoke test:
git checkout develop && git pull origin develop

# Verify typecheck + tests are green
pnpm typecheck && pnpm lint
cd packages/logic && pnpm test

# Start local Cloudflare simulation from develop
cd apps/portal && pnpm cf:preview
# Open http://localhost:8788/play — test terrain, minimap, camera pan
```

**Production promotion (`develop → main`):**
```bash
# Open a PR: develop → main with a changelog summary
# After merge:
cd apps/portal && pnpm cf:deploy
```

Feature branches should never be deployed directly to production. Always land on `develop` first.

---

## Custom domains

In Workers → Custom domains, attach your domain to the `portal` project. The engine can stay on `*.pages.dev`; it is only accessed as an iframe, never navigated to directly by users.

---

## Future: Adding a Backend (Drizzle + Turso)

When accounts or multiplayer are needed:

1. Install `drizzle-orm` and `@libsql/client` in a new `packages/db` package.
2. Define schema: world seed, global modifiers, and a `map_state` JSON/blob column per save.
3. Add API routes under `apps/portal/src/app/api/` (already scaffolded).
4. Bind a Turso (libSQL) database in `wrangler.toml`.
5. Deploy with `pnpm cf:deploy`.
