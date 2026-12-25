# ALL symbols wired on /finance/ — design (2026-12-25)

Owner: "DOWNLOAD ALL THE COMPANIES SYMBOLS AND DEPLOY OF ALL THE INDEXES ALL OVER THE WORLD AND WIRE THEM" → "I WANT ALL SYMBOLS WIRED".
Approach B chosen by owner (literal all, not curated majors). This doc is the
design; approval of this doc is the gate before `writing-plans` + build.

## Intent and why

Today /finance/ → Markets already wires two things:

- **Live Indices:** candles for **42 world indices / 5 regions** (`agent/finance/chart-series.mjs`, WORLD map), Lightweight Charts, intraday per-index files.
- **Stock Fundamentals:** scheduled snapshots for **597 symbols** (500 NSE + 67 global large-caps + 18 indices + 12 ETFs; `data/finance/universe.v1.json`, `agent/finance/refresh-fundamentals.mjs` → R2 `stock/{KEY}.json` + `stock-search.json`), served cache-first by `mu-plugins/saralhelp-markets-fundamentals.php` with an on-demand Screener.in adapter for NSE statements.

Any symbol outside the 597 is unsearchable and unchartable. The owner wants
**every** company symbol and **every** world index reachable: type it, see it.

## Goals / non-goals / anti-goals

Goals:
1. Every listed equity/ETF symbol from the major exchanges is **searchable** in Stock Fundamentals.
2. Opening any of them renders the same dashboard (quote, chart, ratios where
   a real source exists) — wired **on demand**, no pre-published file per symbol.
3. The Live Indices picker gains every major world index Yahoo actually
   serves candles for, with the same timeframes as today.
4. Honest data only: a source that returns nothing → the symbol/index is
   absent or labelled unavailable. Never guessed, never fabricated.

Non-goals: filing PDFs, FII/DII splits, buyback history, real-time tick
streaming, options chains, drawing the line at paid data. No new indexable
URLs (canonical stays `/finance/`, which is `noindex` while it shares the
news feed — T-SR-1). No API keys invented; no per-user vendor quota.

Anti-goals (failure means): 50k pre-published snapshot files refreshed daily
(quota/time blow-up), a directory that claims symbols Yahoo can't quote,
intraday publishing that silently exceeds the R2 free tier, or breaking the
working 597-symbol path.

## Constraints (verified 2026-12-25)

- `data/finance/universe.v1.json` = 597 items (567 equity / 18 index / 12 ETF). Live keys per board: `dash-markets.v68` (next free v69), `stock-fundamentals.v9.css + v12.js` (next free css v10 / js v13), `mk-movers` v8.css live, v9.css/v6.js claimed by Finance session.
- Free bulk sources probed from this machine: **SEC `company_tickers.json` → 200, 789,602 B** (all NASDAQ/NYSE/AMEX tickers + names; needs declared UA `SaralHelp research …`; ticker uses `/` e.g. `BRK/B`, Yahoo wants `BRK-B`). **NSE archive `nsearchives…/content/indices/ind_nifty500list.csv` → 200** (the pattern `build-universe.mjs` + `chart-series.mjs` members already use). NSE all-equities `EQUITIES.csv` → 404 at both tried hosts today; NASDAQ list API → timeout from here. Design therefore treats each source as an adapter: tried at build time, failures logged + skipped, never fabricated. US floor = SEC; India floor = NSE index constituents (500 + Next 50/Midcap/Smallcap lists the members code already reads).
- Yahoo chart API works from the publisher (42/42 verified in board RESULTs); there is no bulk "all symbols" Yahoo endpoint, and no 10m interval (browser builds it from 5m — existing pattern).
- R2 write volume: the 5-minute intraday job at 42 indices already writes ≈726k objects/mo (board note); with the 30-min job's 15m/60m files the current 42 total ≈847k writes/mo — inside R2's 1M/month free Class A tier, i.e. **$0**. Owner constraint (2026-12-25): symbols free to download and wire — so publishing must stay inside the free tier (see §4 tiers). Directory JSONs are publicly readable from R2 like the existing `media/site/data/*.json` (no key, no login, no per-symbol fee anywhere in the chain).
- Deploy protocol (`.ai/DEPLOY-PROTOCOL.md`): one claim in `.ai/COORDINATION.md` before edits, never reuse a version number, bump + `rebuild_cache()` + purge + verify rendered + commit immediately. Two sibling sessions live (Finance page, Nvidia-removal); this work claims only new files + the mu-plugin search fallback + page-17 refs for its own assets.

## Approaches considered

**A. Curated majors' constituents only (~3–5k symbols).** Expand scheduled
snapshots to S&P 1500 / NIFTY-all / FTSE 350 etc. Rejected by owner ("ALL").

**B. All-symbols directory + on-demand wiring (CHOSEN).** Publish one compact
symbol directory for every symbol the free sources list; search hits it;
opening a symbol resolves quote/chart/fundamentals on demand through the
existing mu-plugin (snapshot first, live Yahoo second, Screener for NSE
statements). Scheduled snapshots stay for the headline 597. Indices expand
to every verified Yahoo index. Every symbol is wired; nobody pays to
pre-publish 50k files.

**C. Pre-publish a snapshot file for every symbol, refresh daily.** Rejected:
~50k R2 objects, daily Yahoo fetch of 50k symbols blows rate limits and run
time, and 99% of files are never opened. B gives the same user-visible result.

## Design (approach B)

### 1. Symbol directory — `agent/finance/build-all-symbols.mjs` (NEW)

- Adapters (each: fetch → rows `symbol, name, exchange, currency, type`):
  SEC company tickers (US floor); NASDAQ/NYSE list APIs (optional upgrade,
  better exchange labels); NSE archive lists (all-equities CSV if it answers,
  else index constituents already proven); BSE scrip master (optional);
  curated global majors already in `build-universe.mjs` (67 names, keep);
  indices/ETF lists from `build-universe.mjs` (keep).
- Yahoo symbol mapping lives here, one table: SEC `BRK/B` → `BRK-B`; India
  `RELIANCE` → `RELIANCE.NS` (BSE `.BO` where the source is BSE); suffixes
  for `.L .TO .AX .HK .T .KS .PA .DE .MI .SS .SZ` etc. Only mappings the
  exchange source itself supports are emitted.
- Output: chunked compact JSON on R2 — `media/site/data/symbols/{US,IN,GLOBAL}.json`
  with rows as arrays `[symbol,name,exchange,currency]` (~60k rows ≈ 4–6 MB
  total, each chunk < ~2 MB). Plus `symbols/manifest.json` {counts per
  source, generatedAt, failedSources[]}. Builder prints per-source counts;
  a source returning 0 is logged, not silently zero-filled.
- Weekly workflow `all-symbols-refresh.yml` (exchange lists move slowly);
  `workflow_dispatch` for manual rebuild. Data files live on R2 only
  (builder + manifest in repo; no 5 MB JSON in git).

### 2. Search wiring — mu-plugin (`saralhelp-markets-fundamentals.php`, edit)

- `shmfd_index()` (scheduled 597) stays first. On miss/short results,
  `GET /markets/search` also queries the directory chunks: fetch chunk →
  case-insensitive symbol-prefix + name-substring match → merge, de-duped,
  scheduled hits ranked first. Chunk cached in a transient 30 min
  (per-chunk transients, never one giant option).
- Response shape unchanged (`items[].symbol/name/exchange/type/key`), so
  `stock-fundamentals.js` combobox needs no logic change; group label for
  directory-only hits = their exchange (honest provenance).

### 3. On-demand company wiring — mu-plugin overview (edit)

- Snapshot hit → exactly today's path (no behaviour change for the 597).
- Miss → live resolve, same payload shape the UI already renders. Transport
  matters (verified 2026-12-25): Yahoo's chart API sends **no CORS header**
  (browser-direct blocked), and **Yahoo is unreachable from the MilesWeb host**
  (IPv4 refused / IPv6 no route — board RESULT, proxy deleted). So the Yahoo
  call goes through a tiny Cloudflare Worker proxy (`cloudflare/quotes-worker.mjs`
  in repo, ~50 lines: allowlisted `/v8/finance/chart/*` + quote endpoints,
  symbol regex = directory symbols, Cache API 300 s, pass-through status):
  mu-plugin (MilesWeb → CF edge, reachable) → Worker → Yahoo → cached
  payload (quote, previous close, day range, 52w from 1y bars, sparkline
  closes, chart ranges 1D..MAX). Profile fields (name/exchange/currency)
  come from the directory row; ratios null where unavailable; statements =
  Screener adapter for `.NS` (existing code, reachable from MilesWeb), else
  `null` with the UI's existing "not reported" treatment.
- Caching: Worker Cache API 300 s + mu-plugin transient 5 min (quote/chart),
  profile per directory version. Failure (Yahoo 404/rate-limit, Worker not
  yet deployed) → honest error payload the UI already renders with Retry;
  pre-Worker, a directory-only global symbol shows its directory identity +
  "not reported" states — never fabricated numbers. **Nothing estimated.**
- **Owner action (one-time):** deploy the Worker needs a Cloudflare token
  with Workers Edit on account `fde6eb27…` (current token is purge-only —
  board T-12). Paste-deploy from the dashboard works too; the file is the
  spec. Until deployed, §3's global on-demand path is dark; search, indices,
  NSE Screener path, and the scheduled 597 all work without it.

### 4. All world indices — `chart-series.mjs` (edit) + manifest

- Extend `WORLD` from 42 to every major index Yahoo serves (target list
  ~120–180: keep the 42, add the rest of the national blue-chips — e.g.
  ASX 200 variants, STOXX 600, MSCI world/emerging proxies where Yahoo
  exposes them, GCC/EM Africa/Asia majors). The builder **verifies each**
  with a chart call and drops non-responders (logged list in output JSON);
  only verified indices are published. No index is listed that has no candles.
- Publish `media/site/data/chart/indices.json` manifest {symbol, name,
  region, currency, exchange} from the verified set. `dash-markets.js`
  (next free **v69**) reads the manifest for the picker/search with the
  current built-in 42 as offline fallback — so future index adds need zero
  UI deploys.
- Candles, in free-tier tiers (total stays < 1M writes/mo = $0):
  - **Current 42 indices:** unchanged — 1m/5m/15m/60m per-index files on the
    existing 5-min + 30-min jobs (≈847k writes/mo with the new indices' 1h
    files below; still $0).
  - **New indices (~138):** 1y-1d / 5y-1wk / max-1mo aggregates on the 30-min
    job (3 files, negligible writes) + per-index 60m files published hourly
    (138 × 24 × 30 ≈ 99k writes/mo). Their 1m/5m/10m/15m buttons fall back
    to the hourly/daily bars the UI already derives — the feed-status dot
    says so honestly; no interval is promised that has no file.
  - `movers.json` + heat map + members logic unchanged (members stay
    NSE-only, honestly labelled in UI copy).

### 5. UI

- Stock Fundamentals: no layout change. Directory-only symbols show the same
  dashboard; missing statements render the existing empty states. (CSS/JS
  bump only if the builder-check or QA forces it: next free css v10 / js v13.)
- Live Indices: picker/groups come from the manifest; search already exists.
  No visual redesign (owner has been iterating visuals with the Finance
  session in parallel — do not collide).

## Limits budget — GitHub / Cloudflare / MilesWeb (verified 2026-12-25)

Configured so nothing hits a paid limit. Owner constraint: free.

| Surface | Budget today | After this work | Why it stays free |
|---|---|---|---|
| GitHub Actions (public repo `sunilgarnayak/saralhelp`) | intraday `*/5` (288 runs/day, `timeout-minutes: 10` already set), history `*/30`, fundamentals daily, content hourly | + directory weekly (1 run/wk) | Public-repo standard minutes are $0; scheduler delay is the only risk and the UI's feed-status dot already says so honestly. No artifacts uploaded (no storage quota). Add `concurrency: {group: intraday, cancel-in-progress: true}` so a backlog never stacks runs. |
| Cloudflare R2 writes | ≈847k/mo (42 indices, all interval tiers) | <1M/mo (§4 tiers: 42 full intraday + new indices aggregates/hourly-1h ≈ +99k) | Inside the 1M/mo free Class A tier = $0. Builder computes projected writes from the verified index count and **must** report if ≥950k (trim hourly set; never buggy-warn silently). |
| Cloudflare reads / Worker | media Worker immutable cache; chart JSONs served from edge | + directory chunks (mu-plugin transient 30 min ≈ ≤4k fetches/mo) + quotes Worker (Cache API absorbs repeats) | Edge cache keeps R2 Class B negligible; Worker free tier 100k req/day is far above on-demand open volume (each open = 1–2 cached calls). |
| MilesWeb (origin, WP) | PHP 8.2 + WP-CLI; **no Node** (`node: command not found`), **no crontab** (`Command unavailable in website container`, probed 2026-12-25), Yahoo unreachable | unchanged role: WP + mu-plugin (§2 search over R2 chunks, §3 Screener adapter) | MilesWeb is *not* required for publishing and cannot run it; GitHub stays the publisher. If a future plan adds cron+node, the same Node scripts move verbatim — zero redesign. |

No new Cloudflare zone config is required (existing cache rules + media
Worker stand). The only CF-side addition is the §3 quotes Worker, gated on
the owner's Workers-Edit token.

### 6. SEO / honesty

- `/finance/` remains `noindex` replica policy; no per-symbol URLs, no
  per-symbol sitemap entries, no JSON-LD for directory symbols.
- Source lines stay visible: directory manifest names its sources; company
  pages keep snapshot/live status labelling (`status`/`statusLabel` fields
  already distinguish snapshot vs delayed vs eod — on-demand hits label
  `delayed`/`eod` truthfully from the fetch time).

## Verification (build is not done until these pass)

1. Builder dry-run from a clean checkout: per-source counts printed; SEC ≥
   9,000 rows; US+IN+GLOBAL total printed; failed sources listed honestly.
2. `php -l` on the mu-plugin; existing `tests/stock-fundamentals.test.mjs`
   (9) + `.ui.mjs` (11) still pass.
3. Live rendered QA on `/finance/`: search a directory-only symbol (small
   US name from SEC list, not in the 597) → dashboard opens with real quote
   + chart; search an NSE name outside NIFTY 500 if the directory carries
   one; an invalid symbol → honest error + Retry. New index (one added this
   round) → chart loads on 1D/1M/1Y. Overflow 0 at 1440/768/375/320,
   light + dark, 0 console/page errors from this code.
4. Deploy per protocol: claim → bump versions (dash-markets v69 if JS
   changes; mu-plugin is file-deploy, no version) → purge LiteSpeed + CF →
   verify served bytes contain the change → commit → board RESULT entry.

## Rollout / rollback

All new keys (`symbols/*`, `chart/indices.json`) + additive mu-plugin
fallback. Rollback: revert mu-plugin edit (search returns to 597-only) and
point `dash-markets` back at the built-in picker; directory/indices files
on R2 are inert without readers. No data migration, no schema change.

## Open calls (builder's, flagged for approval)

1. **Intraday publishing for new indices — RESOLVED by owner: FREE.**
   Symbols must be free to download and wire, so no tier may exceed R2's
   free Class A allowance. §4's tiers do that (current 42 keep full
   intraday; new indices get aggregates + hourly 1h; total < 1M/mo = $0).
   If verified-index count grows past ~250, the builder trims the hourly
   set first and reports it — never silently starts billing.
2. **Scheduled snapshot widening** to all index constituents (3–5k daily
   fetches) is Phase 2, only if directory counts come back sane. Phase 1
   ships directory + on-demand + indices.
3. Chunk split by market (US/IN/GLOBAL) vs by exchange — builder picks by
   measured chunk sizes, ≤ ~2 MB each.

## Files touched (claims at build time)

NEW `agent/finance/build-all-symbols.mjs`, `.github/workflows/all-symbols-refresh.yml`,
`cloudflare/quotes-worker.mjs` (paste-ready spec; deploy needs owner's Workers-Edit token);
EDIT `agent/finance/chart-series.mjs`, `.github/workflows/finance-chart-intraday.yml`
(concurrency guard only), `mu-plugins/saralhelp-markets-fundamentals.php`,
`wp/dash-markets.js` (only if manifest read needs it → v69), page-17 refs for
changed assets only, `data/finance/universe.v1.json` untouched,
`.ai/DECISIONS.md` + `.ai/COORDINATION.md` entries. No edits to
`finance-menu.*`, `aurora-banking.css`, `finance-core.js`, `mk-movers.*`,
`stock-fundamentals.*` (unless QA forces a bump, claimed then).
