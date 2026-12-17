# SaralHelp

India-first explainers and tools for ordinary citizens: tax, schemes, money, jobs, travel and local rates. Built at $0/month infrastructure cost.

**Operating manual:** `SaralHelp Master Blueprint v2 (AI Agent Edition).md` — binding. Blueprint Section 12 (quiet-newsroom anti-slop) overrides every other section, including the legacy preview files (`index.html`, `styles.css`, `assets/`).

## Stack (Blueprint §1)

| Layer | Service | Role |
| --- | --- | --- |
| Hosting | MilesWeb — clean WordPress + LiteSpeed Cache | Full posts, pillar pages |
| Edge | Cloudflare | DNS, SSL, Brotli, edge cache, purge |
| Automation | GitHub + GitHub Actions | Scheduled fetchers, AI pipeline, static JSON |
| Static data | jsDelivr over this repo (`data/`) | `news-pulse.json`, micro-update JSON, tax/scheme data |
| AI | NVIDIA NIM (6 rotating keys) | Triage, embeddings, writing, safety |
| Dev | Local PC with OpenCode | Authoring, testing, dry runs |

## Repository layout (Blueprint §1.1)

```text
saralhelp/
  .github/workflows/        scheduled jobs (added when pipeline code exists)
  agent/                    ingest, cluster, generate, validate, publish, micro
    prompts/  schemas/  config/{feeds,categories,models}.yaml
  data/                     served via jsDelivr
    news-pulse.json  news/<category>.json  micro/  mf/  rates/  schemes/  tax/
  state/
    editorial-lock.json  seen-urls.json  clusters.json  quarantine/
  .env.example  README.md
```

## Setup (in order)

### 1. GitHub

1. Log in once locally: `gh auth login` (HTTPS, browser).
2. Create the public repo and push (jsDelivr serves `data/` from public repos only):
   `gh repo create <owner>/<repo> --public --source . --push`
3. Add Actions secrets (Settings → Secrets and variables → Actions, or `gh secret set <NAME>`): names from `.env.example` — at minimum `NVIDIA_KEY_1..6`, `WP_BASE_URL`, `WP_USER`, `WP_APP_PASSWORD`, `CF_API_TOKEN`, `CF_ZONE_ID`. Never print or commit values.

### 2. Cloudflare

1. Add the domain as a zone; switch registrar nameservers to the two Cloudflare ones.
2. SSL/TLS mode: Full (strict) once the origin certificate is active on MilesWeb. Brotli on.
3. Cache rules (Blueprint §1.2):

| Asset | Edge TTL | Browser TTL |
| --- | --- | --- |
| `news-pulse.json` | 5 min | 1 min |
| `micro/*.json` | 30 min | 5 min |
| WP posts | 1 hour | 5 min |
| Static tools JS/CSS (fingerprinted) | 1 year | 1 year |
| `/media/catalogue/*` | 1 year, immutable | 1 year |

4. Create a **Cache Purge–only** API token (zone-scoped) → `CF_API_TOKEN`; zone ID → `CF_ZONE_ID`.
5. After each data push, purge jsDelivr: `https://purge.jsdelivr.net/gh/<user>/<repo>@main/<path>` and the Cloudflare URL list (post, category, home, `/news/`).

### 3. MilesWeb (WordPress)

1. Install clean WordPress; remove default themes/plugins/posts; install LiteSpeed Cache.
2. Permalinks: Post name. Site address must be `https://` and match `WP_BASE_URL`.
3. Create an **Editor** (or Author) user for automation — never Administrator — and generate an Application Password for it → `WP_USER` / `WP_APP_PASSWORD`.
4. Confirm REST API works: `GET {WP_BASE_URL}/wp-json/wp/v2/posts` returns 200.
5. Install the article template (Blueprint §5.1) as a WPCode snippet / block pattern and the theme CSS tokens (Blueprint §12.1) for light and dark.

## Local environment

Copy `.env.example` → `.env` and fill it locally. `.env`, drafts, quarantine and inbox are git-ignored. Secrets live in `.env` locally and GitHub Secrets in CI; never in Git, `.ai/`, or logs.
