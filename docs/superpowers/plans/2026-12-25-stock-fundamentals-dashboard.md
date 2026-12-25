# Company Search & Fundamentals Dashboard — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (native, this session).

**Goal:** Ship the Company Search & Fundamentals Dashboard at `/finance/#markets/stock-fundamentals` with real data, autosuggest, diagrams, statements tabs, CSV export, backend endpoints and a scheduled ingestion worker.

**Architecture:** Node ESM worker (GitHub Actions nightly) fetches Nifty 500 + global + indices/ETFs from Yahoo Finance (crumb flow), writes search index + per-company JSON to R2. WordPress mu-plugin serves normalized REST endpoints from R2 and on-demand Screener.in statements/shareholding for Indian equities. Vanilla JS/CSS module on R2 wraps `SHDashboards.markets.mount/show` to own the Stock Fundamentals sub-route.

**Tech Stack:** Node 22 ESM, PHP 8 (WordPress REST + DOMDocument), vanilla JS (IIFE), CSS custom properties, custom SVG charts, R2 static JSON, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-25-stock-fundamentals-dashboard-design.md`

## Global Constraints
- No fabricated numbers; derived metrics labelled; unavailable metrics show "Not reported".
- Colors: gold `#B7791F`, emerald `#0F6B4A`, amber `#F59E0B` (ink `#0F1115` on it), negative `#D61F26`; canvas `#FCFCFA`; dark parity.
- Motion GPU-only (`transform`, `opacity`), ease `cubic-bezier(0.22,1,0.36,1)`, reduced-motion respected.
- WCAG 2.2 AA: combobox/listbox aria, keyboard nav, 44px targets, contrast, no overflow at 320–1440.
- Never edit shared `dash-markets.js`, `aurora-banking.css`, `finance-core.js`, `banking-dashboard.js`.
- Versioned R2 code assets: `stock-fundamentals.v1.css`, `stock-fundamentals.v1.js`; data keys unversioned JSON with cache-control + manifest hashes.
- Follow DEPLOY-PROTOCOL: claim, upload, bump page 17 refs via REST (preserve concurrent refs), purge LS+CF, verify live, commit touched files, ledger result.

## Tasks
1. **Universe catalog** (`data/finance/universe.v1.json`): Nifty 500 from NSE CSV (name/industry/symbol/ISIN) + ~60 US/global equities + 18 indices + 12 ETFs + curated aliases; build helper in worker or one-off script.
2. **Ingestion worker** (`agent/finance/refresh-fundamentals.mjs` + `.github/workflows/fundamentals-refresh.yml`): Yahoo crumb session, circuit breaker/retry, quoteSummary + chart (`max|1d`, `1d|5m`) normalization; chart series ranges 1D/5D/1M/6M/YTD/1Y/5Y/MAX; per-company JSON + search index + manifest; content-hash diff; fallback to previous index on symbol failure; flags `--out-dir`, `--symbols`, `--limit`, `--no-upload`.
3. **Backend mu-plugin** (`mu-plugins/saralhelp-markets-fundamentals.php`): `/markets/search`, `/markets/company/{symbol}/overview`, `/markets/company/{symbol}/statements`; R2 fetch + transients; live-quote merge from `finance-live.json`; peers from index; Screener adapter (DOMDocument tables: quarters, P&L, balance sheet, cash flow, ratios, shareholding; symbol→slug fallback via search; 12h cache + 10m failure cooldown; source URL + fetchedAt); cache headers; validation.
4. **Frontend module** (`wp/stock-fundamentals.css`, `wp/stock-fundamentals.js`): wrapper for Markets show; combobox with `/` shortcut, 150ms debounce, AbortController, groups Recent/Equities/Indices-ETFs, keyboard/ARIA, skeletons, empty/error; dashboard header strip + watchlist + compare toggle + peer switcher; hero SVG price chart with ranges, prev-close line, day/52W range bars, Trader/Investor toggle (pivots derived); diagrams: Revenue & Profit bars (quarterly/annual), Cash flow waterfall, Assets/liabilities & liquidity, Ownership donut/stacked with QoQ, peer scatter/table; statements tabs (Income, Balance Sheet, Cash Flow, Ratios, Earnings & Filings) with CSV export + plain-English notes; stale banner; FAQ mount; deep link `?symbol=` URL sync; dark parity; reduced motion.
5. **Tests** (`tests/stock-fundamentals.test.mjs`, `tests/stock-fundamentals.ui.mjs`): unit tests for ranking, normalization/derivation/staleness, PHP contract shape via live API; Playwright UI for keyboard nav, empty/error states, stale banner, deep link, tabs, CSV export.
6. **Deploy & verify**: upload universe? (repo), run worker (local or R2), upload CSS/JS via put_css/put_js, deploy mu-plugin via scp+php -l, bump page 17 content (add link + script before banking-dashboard) + template sync, purge LS+CF, verify live API + rendered 1440/768/375/320 light/dark, screenshots, console, commit, ledger + decisions.

## Review Focus
- Yahoo crumb expiry / 429 under batch load → session refresh + backoff, preserve prior payload.
- Screener page markup changes or 404 for renamed symbols → adapter returns `available:false`, UI shows gap, no crash.
- Banks/NBFCs with null debt/equity, EV/EBITDA, current ratio → display "Not reported", never 0/NaN.
- Deep-link load before wrapper installs / double render with dash-markets listener → wrapper before banking-dashboard + idempotent open.
- Stale snapshot / market closed → explicit status chip + stale banner; no false "Live" claim.
