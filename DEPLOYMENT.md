# Cloudflare Pages Deployment

Two separate Cloudflare Pages projects — one for the portal (Next.js static export), one for the engine (Vite SPA). Both are free tier with global CDN.

## Projects

| Project | App | Build command | Output directory |
|---------|-----|---------------|-----------------|
| `civ-portal` | `apps/portal` | `npx turbo build --filter=@civ/portal` | `apps/portal/out` |
| `civ-engine` | `apps/engine` | `npx turbo build --filter=@civ/engine` | `apps/engine/dist` |

Set **Node.js version** to `22` in both projects (CF Pages → Settings → Build & deployments → Language and frameworks).

---

## Step 1 — Deploy the Engine

1. In the Cloudflare Pages dashboard, create a new project connected to this repo.
2. Set root directory to the **repo root** (not `apps/engine`).
3. Build command: `npx turbo build --filter=@civ/engine`
4. Build output directory: `apps/engine/dist`
5. No environment variables needed.
6. Deploy. Note the assigned URL, e.g. `https://civ-engine.pages.dev`.

---

## Step 2 — Deploy the Portal

1. Create a second Cloudflare Pages project from the same repo.
2. Root directory: **repo root**.
3. Build command: `npx turbo build --filter=@civ/portal`
4. Build output directory: `apps/portal/out`
5. Add environment variable:
   ```
   NEXT_PUBLIC_ENGINE_URL = https://civ-engine.pages.dev
   ```
   Replace with your actual engine URL from Step 1.
6. Deploy.

---

## Local Verification

```bash
# Build portal static export
cd apps/portal && pnpm build
# Output: apps/portal/out/

# Verify play page exists
ls apps/portal/out/play/

# Serve locally to smoke-test (engine must be running on :5173)
npx serve apps/portal/out -p 3000
```

---

## Custom Domains

In CF Pages → Custom domains, add your domain to `civ-portal`. The engine can stay on `*.pages.dev` since it's only accessed as an iframe.

---

## Future: Adding a Backend (Drizzle + Turso)

When accounts or multiplayer are needed, add a Cloudflare Worker alongside the portal:

1. Install: `pnpm add drizzle-orm @libsql/client` in a new `packages/db` package.
2. Define schema: world seed, global modifiers, and a single `map_state` JSON/blob column per save.
3. Create a Cloudflare Worker at `apps/api/` using `hono` for routing.
4. Bind a Turso (libSQL) database in `wrangler.toml`.
5. Deploy with `wrangler deploy`.

The portal→worker boundary uses the same `fetch`-based API routes pattern already scaffolded in `apps/portal/src/app/api/`.
