# Cloudflare Deployment

Two separate Cloudflare projects — the portal runs as a **Cloudflare Worker** (standard Next.js server output), the engine deploys as a **Cloudflare Pages** static site (Vite SPA). Both are free tier with global CDN.

## Projects

| Project | App | Type | Build command | Output |
|---------|-----|------|---------------|--------|
| `civ-port-web` | `apps/portal` | Workers | `npx turbo build --filter=@civ/portal` | `.next/` (standard) |
| `civ-engine` | `apps/engine` | Pages | `npx turbo build --filter=@civ/engine` | `apps/engine/dist` |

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

## Step 2 — Deploy the Portal (Cloudflare Workers)

The portal is already connected to Cloudflare Workers (`civ-port-web`). To configure the engine URL:

1. In the Workers dashboard, go to **Settings → Variables**.
2. Add a plain-text variable:
   ```
   NEXT_PUBLIC_ENGINE_URL = https://civ-engine.pages.dev
   ```
   Replace with your actual engine URL from Step 1.
3. Redeploy.

---

## Local Verification

```bash
# Build portal (standard Next.js output — no static export)
cd apps/portal && pnpm build
# Output: apps/portal/.next/

# Run portal production server locally
cd apps/portal && pnpm start
```

---

## Custom Domains

In Workers → Custom domains, add your domain to `civ-port-web`. The engine can stay on `*.pages.dev` since it's only accessed as an iframe.

---

## Future: Adding a Backend (Drizzle + Turso)

When accounts or multiplayer are needed:

1. Install: `pnpm add drizzle-orm @libsql/client` in a new `packages/db` package.
2. Define schema: world seed, global modifiers, and a single `map_state` JSON/blob column per save.
3. Add API routes to `apps/portal/src/app/api/` (already scaffolded).
4. Bind a Turso (libSQL) database via `wrangler.toml`.
5. Deploy with `wrangler deploy`.
