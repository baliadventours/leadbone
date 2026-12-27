# MapLead

A clean Google Maps and Tripadvisor business finder built for **Cloudflare Workers** (with Static Assets), **D1 (SQLite)**, and **R2** object storage, powered by the Gemini API.

## Deployment & Getting Started

### 1. One-Click Cloudflare Deploy

Click the button below to deploy your instance directly into your Cloudflare account (replace `YOUR_GITHUB_USERNAME/maplead` with your repository URL after pushing to GitHub):

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/YOUR_GITHUB_USERNAME/maplead)

The deploy button reads `wrangler.toml` and automatically:
- Provisions your **D1 SQLite database** (`maplead-db`) and applies schema migrations
- Provisions your **R2 bucket** (`maplead-exports`) for archived CSV/JSON exports
- Lets you configure **`GEMINI_API_KEY`** (default `AI_PROVIDER=gemini`) or switch to **OpenRouter** by setting `AI_PROVIDER=openrouter` with **`OPENROUTER_API_KEY`** (optional `OPENROUTER_MODEL`, default `google/gemini-2.5-flash`)
- Connects your Git repository so every push to `main` redeploys automatically

For detailed step-by-step instructions and GitHub Actions CI setup, see [CLOUDFLARE_DEPLOY.md](./CLOUDFLARE_DEPLOY.md).

### 2. Local Development

**Prerequisites:** Node.js 22+ and a Gemini API key.

```bash
# 1. Install dependencies
npm install

# 2. Configure local secrets
cp .dev.vars.example .dev.vars
# Edit .dev.vars and paste your GEMINI_API_KEY

# 3. Apply D1 schema locally
npm run cf:d1:local

# 4. Run locally on Cloudflare Workers runtime (with D1 & R2 emulation)
npm run cf:dev
```
