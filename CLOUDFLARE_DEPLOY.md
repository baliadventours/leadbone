# Deploying MapLead to Cloudflare (One-Click, Auto-Deploy & CLI)

MapLead uses **Cloudflare Workers with Static Assets** (`wrangler.toml`), **D1** (SQLite database), and **R2** (object storage for CSV/JSON exports).

> Note: Cloudflare's object storage service is called **R2** (configured under `[[r2_buckets]]` in `wrangler.toml`).

## Option A: One-Click Deploy Button (Recommended)

1. Push this project to a GitHub repository.
2. Open the Deploy URL (replacing `YOUR_GITHUB_USERNAME/maplead` with your repo):
   ```text
   https://deploy.workers.cloudflare.com/?url=https://github.com/YOUR_GITHUB_USERNAME/maplead
   ```
   *(This button is also included in `README.md`.)*
3. Cloudflare detects `wrangler.toml` automatically, provisions **D1 (`maplead-db`)** and **R2 (`maplead-exports`)**, prompts you for **`GEMINI_API_KEY`**, runs the build and D1 migration, and connects your Git repo so every future push deploys automatically.

## Option B: GitHub Actions Auto-Deploy

The included workflow at `.github/workflows/deploy-cloudflare.yml` builds, type-checks, runs D1 migrations, and deploys on every push to `main`.

Add these secrets in your GitHub repository under **Settings → Secrets and variables → Actions**:
- `CLOUDFLARE_API_TOKEN` (Workers Scripts Edit + D1 Edit + R2 Edit permissions)
- `CLOUDFLARE_ACCOUNT_ID`

And set your Gemini API key once in Cloudflare:
```bash
npx wrangler secret put GEMINI_API_KEY
```

## Option C: Manual CLI Deploy

```bash
npm install
npx wrangler login
npx wrangler secret put GEMINI_API_KEY
npm run cf:deploy
```

Because `database_id` is omitted in `wrangler.toml`, Wrangler automatically provisions both the D1 database and R2 bucket on first deploy, applies `migrations/0001_initial.sql`, and publishes the frontend and `/api/*` backend together.
