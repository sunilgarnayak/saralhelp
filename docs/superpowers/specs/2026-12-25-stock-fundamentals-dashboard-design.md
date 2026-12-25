# Company Search & Fundamentals Dashboard — Design

Date: 2026-12-25
Surface: `/finance/` → Markets → Stock Fundamentals (`#markets/stock-fundamentals`)
Owner brief: "Build Prompt: SaralHelp Company Autosuggest Search & Premium Fundamentals Dashboard".

## Intent
Turn the existing bare Stock Fundamentals quote lookup into a complete, premium research
surface: a command-style company search that ranks any Indian or major global company, and a
diagram-led fundamentals dashboard where every number is real, timestamped and honestly
attributed. Users are ordinary Indian investors comparing companies — not traders on a terminal.

## Stack adaptation (existing repo, not a greenfield app)
The repo is WordPress (PHP mu-plugins + REST) on MilesWeb, static versioned JS/CSS on R2,
and scheduled GitHub Actions workers writing JSON to R2. There is no Next.js/TS/Postgres/Redis.
The brief's contracts are delivered in that stack:
- `/api/search?q=` → `GET /wp-json/saralhelp/v1/markets/search?q=&limit=`
- `/api/company/[symbol]/overview` → `GET /wp-json/saralhelp/v1/markets/company/{symbol}/overview`
- `/api/company/[symbol]/statements` → `GET /wp-json/saralhelp/v1/markets/company/{symbol}/statements`
- Search index = edge JSON (`media/site/data/stock-search.json`) cached in WP transients; per-company
  snapshot = `media/site/data/stock/{KEY}.json`; 580-company catalog = Nifty 500 (NSE CSV, ISIN +
  industry) + major US/global equities + indices/ETFs.
- Ingestion worker = Node ESM `agent/finance/refresh-fundamentals.mjs`, run nightly + manual dispatch
  by `.github/workflows/fundamentals-refresh.yml` (Yahoo crumb flow works from GitHub runners; the
  MilesWeb host cannot reach Yahoo directly).
- Secondary filings adapter = PHP `DOMDocument` parser for Screener.in (reachable from the server),
  on-demand per selected Indian NSE company, transient-cached 12h with failure cooldown; provides
  full quarterly/annual P&L, balance sheet, cash flow, ratios (incl. ROCE) and shareholding
  (Promoter/FII/DII/Government/Public + QoQ). Falls back cleanly to the Yahoo snapshot.
- Deep link: `#markets/stock-fundamentals?symbol=RELIANCE.NS` (existing Finance hash router, still
  canonical `/finance/`; no thin indexable stock URLs).

## Visual direction
Existing Finance studio "Aurora" system plus the brief's Daylight Silkscreen Finance tokens:
Fraunces (company/section titles), Plus Jakarta Sans (UI/tables), IBM Plex Mono tabular numerals.
Burnished Gold `#B7791F`, Deep Emerald `#0F6B4A`, Amber Foil `#F59E0B` (never white text on it),
Negative `#D61F26`, ink `#0F1115`/`#181A1F`/`#373B42`, surface `#F1EFEA`, hairline `#D8D3C8`.
Canvas stays site `#FCFCFA` (owner's single-premium-white rule) rather than the brief's `#FAF9F6`
— a deliberate one-token adaptation. Dark theme parity via scoped `.sfd` tokens.
Editorial layout: command search bar → company identity strip → price/range hero (custom SVG chart
from real daily history + range bars + Trader/Investor toggle) → four data-driven diagrams
(Revenue & Profit bridge, Cash & capital allocation, Debt/assets & liquidity, Ownership + peer
valuation scatter) → tabbed statements/filings with CSV export and plain-English ratio notes → FAQ.
No fake gauges; unavailable metrics read "Not reported" with the reason.

## Data contract
Search index item: `{ symbol, key, ticker, name, exchange, exchangeLabel, isin, type:
'equity'|'index'|'etf', currency, sector, industry, price, change, changePct, spark,
marketCap, pe, roe, aliases }`.
Company JSON: `{ meta:{symbol,key,ticker,name,exchange,...,asOf,source,isDelayed,marketState,stale},
quote:{...}, valuation:{...}, profitability:{...}, health:{...}, dividend:{...}, ownership:{...},
analyst:{...}, earnings:{quarterly[],annual[],history[],trend[]}, calendar:{...}, chart:{ranges},
profile:{...} }`.
Overview endpoint adds `meta.stale`, `meta.status`, `peers[]` (same-sector Nifty 500 top by
market cap), and Screener-derived `roce`/`ownership` when available.
Statements endpoint returns `{ meta, source, screener:{available, url, fetchedAt}, income,
balanceSheet, cashFlow, ratios, shareholding, earnings, filings }`.

## Non-goals / guardrails
- No fabricated or estimated metrics; derived values (CapEx = OCF − FCF, net debt, public float
  remainder, pivot points) are labelled as derived with the formula.
- No separate indexable company pages, no search result indexing, no API keys in the client.
- No edits to `dash-markets.js`: a wrapper around `SHDashboards.markets.mount/show` owns the
  stock-fundamentals route; other Markets sub-tabs keep TradingView embeds untouched.
