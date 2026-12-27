# Deploying MapLead to Cloudflare (One-Click, Auto-Deploy & CLI)

MapLead uses **Cloudflare Workers with Static Assets** (`wrangler.toml`), **D1** (SQLite database), and **R2** (object storage for CSV/JSON exports).

## Switching Between Gemini and OpenRouter (ENV)

All API calls stay server-side inside the Worker. Choose your provider with environment variables in Cloudflare (**Settings → Variables and Secrets**) or `.dev.vars` locally:

| Variable | Default | Description |
| --- | --- | --- |
| `AI_PROVIDER` | `gemini` | Set to `gemini` or `openrouter` |
| `GEMINI_API_KEY` | — | Secret required when `AI_PROVIDER=gemini` |
| `OPENROUTER_API_KEY` | — | Secret required when `AI_PROVIDER=openrouter` |
| `OPENROUTER_MODEL` | `google/gemini-2.5-flash` | Optional OpenRouter model slug (uses live web search plugin) |

You can verify which provider is active by opening `/api/health`.

## Option A: One-Click Deploy Button (Recommended)

1. Push this project to a GitHub repository.
2. Open the Deploy URL (replacing `YOUR_GITHUB_USERNAME/maplead` with your repo):
   ```text
   https://deploy.workers.cloudflare.com/?url=https://github.com/YOUR_GITHUB_USERNAME/maplead
   ```
3. Cloudflare detects `wrangler.toml` automatically, provisions **D1 (`maplead-db`)** and **R2 (`maplead-exports`)**, runs the build and D1 migration, and connects your Git repo so every future push deploys automatically.
4. Set `GEMINI_API_KEY` (default) or switch `AI_PROVIDER=openrouter` and set `OPENROUTER_API_KEY`.

## Option B: GitHub Actions Auto-Deploy

The included workflow at `.github/workflows/deploy-cloudflare.yml` builds, type-checks, runs D1 migrations, and deploys on every push to `main`.

Add these secrets in your GitHub repository under **Settings → Secrets and variables → Actions**:
- `CLOUDFLARE_API_TOKEN` (Workers Scripts Edit + D1 Edit + R2 Edit permissions)
- `CLOUDFLARE_ACCOUNT_ID`

## Option C: Manual CLI Deploy

```bash
npm install
npx wrangler login
# Choose one:
npx wrangler secret put GEMINI_API_KEY
# OR for OpenRouter:
npx wrangler secret put OPENROUTER_API_KEY
npm run cf:deploy
```
