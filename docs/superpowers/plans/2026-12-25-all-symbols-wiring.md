# ALL Symbols Wiring Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On /finance/ → Markets, whichever symbol the user picks (index or any searchable company) is automatically the symbol shown in the chart, hero price, currency, stats and panels — every symbol free to download and wire, nothing hitting Cloudflare/GitHub paid limits.

**Architecture:** Three shipped pieces, each independently live-testable: (1) `dash-markets` v72 — picker fed from published data (manifest → movers → dataset), per-index currency already via `symCur`, missing-interval fallback with honest labelling, last-symbol memory; (2) publisher expansion in `chart-series.mjs` — verified world indices + `indices.json` manifest + hourly 60m mode, free-tier write tiers; (3) all-symbols directory (`build-all-symbols.mjs` → R2 chunks) merged into mu-plugin search, on-demand overview/statements via a small Cloudflare quotes Worker (owner-token-gated deploy).

**Tech Stack:** Vanilla JS (Lightweight Charts vendored), PHP mu-plugin, Node publisher scripts (Yahoo chart API, R2 S3 API), GitHub Actions crons, Cloudflare R2/Worker.

**Spec:** `docs/superpowers/specs/2026-12-25-all-symbols-wiring-design.md` (commits ff23513, 28f12fd, c761bc5, aaad668, ce672ea)

## Global Constraints

- Free only: sources = SEC/NSE/Yahoo public (no keys); R2 writes bucket-wide < 1M/mo (trim order: hourly set → new-index aggregates → core-42 cadence, owner-ruled last lever); GitHub public repo ($0 minutes), no artifacts.
- MilesWeb cannot publish: no Node, no cron, Yahoo unreachable from host (probed 2026-12-25). Publisher stays GitHub Actions; local runs seed R2 until owner authorises push (local main ahead of origin).
- Deploy protocol (`.ai/DEPLOY-PROTOCOL.md`): claim in `.ai/COORDINATION.md` before edits, never reuse version numbers, bump ref + purge LiteSpeed/CF + verify served bytes + rendered QA + commit + board RESULT.
- Ownership: Finance session owns `wp/dash-markets.js`. Coordinator claimed v72 on the board 2026-12-25 (owner GO). Single-owner page-17 swaps.
- No fabricated data: missing interval/statements → honest fallback label or "not reported". Directory stores Yahoo-form symbols (`BRK-B`, `RELIANCE.NS`).
- Next free versions at plan time: dash-markets **v72**, stock-fundamentals css v10 / js v13 (only if touched).

## Review Focus

- Hero shows ₹ (or another index's currency) while the chart shows DAX/S&P — expected: hero currency follows the chart symbol. Test in Task 1 Step 5 (DAX + GSPC picks).
- Search opens before `movers.json`/`indices.json` lands and lists only the open index — expected: list fills to the full published set once data lands, without reload. Test in Task 1 Step 5 (delay data routes).
- User taps 1m on an index with no 1m file (new indices) — expected: chart shows substituted bars + visible "1m not published — showing 1h" labelling, never blank/404. Test in Task 1/2 QA.
- Page reload mid-session — expected: same symbol restored (localStorage), picker/hero/chart agree. Test in Task 1 Step 5.
- Directory symbol whose Yahoo form differs from its printed ticker (`BRK/B`) — expected: stored/searched as `BRK-B`, opens dashboard. Test in Task 3.

---

### Task 1: dash-markets v72 — respective symbol follows the chart automatically

**Files:**
- Modify: `wp/dash-markets.js` (R2 `media/site/dash-markets.v72.js`)
- Modify (docs): `wp/finance-dashboards.html` template ref lines only if it carries the dash-markets ref (check first; page-17 content is the live source)

**Interfaces:**
- Consumes: `CHART_BASE` files `movers.json` (42 today), `indices.json` (Task 2; absent until then — must degrade silently), per-index + aggregate candle files.
- Produces: `fillPicker(ds)` source order manifest→movers→dataset; `loadDataset(sym, tfi)` promise resolving `{series, __fallback?: string}`; localStorage key `shmk-sym`.

- [ ] **Step 1: Write the failing probe**

Playwright probe (temporary `%TEMP%\opencode\mk72-probe.mjs`, pattern from `tests/stock-fundamentals.ui.mjs`): load `/finance/#markets/live-indices`, delay `movers.json` by 3 s via route interception, assert: (a) after load, search list contains DAX + Nikkei; (b) pick DAX → hero price does not contain ₹ and chart legend symbol is DAX; (c) pick S&P 500 → hero contains $; (d) reload → same symbol restored.
Expected now: (a) fails if race leaves 1-item list, (d) fails (no memory).

- [ ] **Step 2: Run probe, confirm failures**

Run: `node %TEMP%\opencode\mk72-probe.mjs`
Expected: FAIL on (d) at minimum; record which of (a)–(c) already pass (code reading says movers-first + `symCur` per-currency look correct — probe is the arbiter).

- [ ] **Step 3: Implement minimal fixes in `wp/dash-markets.js`**

Only what the probe proves broken, in existing style (ES5 var/function, no new deps):
1. Picker: add `INDICES_URL = CHART_BASE + 'indices.json'`; `loadPanels` fetches `[INDICES_URL, MOVERS, MEMBERS_URL]`; `fillPicker` prefers `idxData.indices` (Task 2 shape `{sym,name,region,currency,exchange}`) → movers → dataset. Placeholder count set from `mkIdx.length` in `fillPicker` (replace hardcoded `42` in `renderStrip`).
2. Memory: `selectSym` writes `localStorage['shmk-sym']`; init `curSym` from it, validated once movers/manifest loads (invalid → `^NSEI`).
3. Interval fallback (only if Task 2 indices need it now; else land with Task 2): `loadDataset` per-index failure after retry → try fallback chain [same-sym 1y-60m per-index, 1y-1d aggregate] tagged `__fallback`; `drawChart` renders `#mkTfNote` text `Showing {label} bars — {tf} is not published for {sym}` and clears it on exact matches.

- [ ] **Step 4: Syntax + deploy v72 (protocol order)**

Run: `node --check wp/dash-markets.js` → upload `put_js.mjs media/site/dash-markets.v72.js wp/dash-markets.js` (must print status 200) → swap page-17 ref v71→v72 (ssh swap script pattern from Finance session; verify served HTML contains `dash-markets.v72.js`) → LiteSpeed purge + `cf_purge_all.mjs`.

- [ ] **Step 5: Re-run probe + rendered QA at 1440/768/375/320, light+dark**

Expected: all probe assertions pass; overflowX 0; 0 console/page errors from this code.

- [ ] **Step 6: Commit + board RESULT**

`git add wp/dash-markets.js wp/finance-dashboards.html` (only files actually changed) + commit; append RESULT with live key, commit, probe evidence to `.ai/COORDINATION.md` (appended separately, not committed with code unless already dirty-tracked by protocol).

### Task 2: Publisher — all verified world indices + manifest + hourly mode

**Files:**
- Modify: `agent/finance/chart-series.mjs`
- Create: `.github/workflows/finance-chart-hourly.yml` (cron `0 * * * *`, timeout-minutes 10, concurrency guard)
- Modify: `.github/workflows/finance-chart-intraday.yml` (add `concurrency: {group: finance-intraday, cancel-in-progress: true}` only)

**Interfaces:**
- Produces: `media/site/data/chart/indices.json` `{as_of, indices:[{sym,name,region,currency,exchange}]}` (verified-only); extended `movers.json` (existing derivation, now over all verified); per-index 60m files for new indices under `1y-60m/<SYM>.json`.
- Publishing sets: CORE = today's 42 (unchanged groups/jobs); NEW = candidates below that verify. Modes: `intraday` (core 1m/5m, unchanged), `history` (aggregates all + core 15m/60m per-index), `hourly` (new-only 60m per-index).

- [ ] **Step 1: Add candidate list + sets + hourly mode**

Extend `WORLD` with NEW candidates (verifier drops non-responders — safety net is existing `chart()` null-drop): APAC `^AXORD ^KS200 ^KQ11 ^PSI ^VNI`; India `^CNX500` (sic: verify); Europe `^FTSE250 ^MDAXI ^SDAXI ^TECDAX ^OMXC25 ^OSEBX ^WIG20 ^BUX ^PX ^ATG ^XU100 ^IMOEX`; Americas `^NYA ^NDX ^SOX ^VIX ^IPSA ^COLCAP`; MEA `^TA35.TA ^J203.JO ^DFMGI ^GSAS`. Split `symbols` into core/new by membership in today's 42. History mode: aggregates over all, per-index 15m/60m core-only. New `hourly` mode: 60m per-index new-only. Publish `indices.json` from verified set (name/currency/exchange from Yahoo meta already captured in `chart()` result).

- [ ] **Step 2: Local verification run (seeds R2; GH scheduling pending owner push ruling)**

Run: `node agent/finance/chart-series.mjs history` then `node agent/finance/chart-series.mjs hourly`
Expected output JSON: files listed, `missing` per group printed; verified index count = 42 + responders; dropped candidates named. Compute writes projection: core ≈847k + hourly (new×24×30) + aggregates ≈ must stay <950k bucket-wide estimate — print and record in board RESULT (trim hourly set if over).

- [ ] **Step 3: Verify published files**

GET `indices.json` + one new index's `1y-1d` aggregate entry + one new `1y-60m/<SYM>.json` → 200, bars present. Float check in browser is Task 1 QA (pick a new index, all intervals).

- [ ] **Step 4: Workflows + commit**

Add hourly workflow YAML (parse-check with a YAML loader before commit); intraday concurrency guard. Commit code+workflows by path. Board note: GH runs new code only after owner-authorised push (Open call 6) — local seeding is the interim truth, stated in RESULT.

### Task 3: All-symbols directory + search/on-demand wiring

**Files:**
- Create: `agent/finance/build-all-symbols.mjs`, `.github/workflows/all-symbols-refresh.yml` (weekly `23 30 * * 0` style cron + dispatch)
- Create: `cloudflare/quotes-worker.mjs` (paste-ready; deploy gated on owner Workers-Edit token)
- Modify: `mu-plugins/saralhelp-markets-fundamentals.php` (search merge; overview+statements on-demand via Worker; directory-member gate; failure cooldown)
- Test: `tests/all-symbols.test.mjs` (builder mapping units)

**Interfaces:**
- Produces: R2 `media/site/data/symbols/{US,IN,GLOBAL}.json` rows `[yahooSym,name,exchange,currency,type?]` Yahoo-form always; `symbols/manifest.json` counts + failedSources.
- Consumes: SEC `company_tickers.json` (declared UA), NSE archive index CSVs (nifty500 + members lists + Next50/Midcap150/Smallcap250 if present), curated lists exported from `build-universe.mjs`.

- [ ] **Step 1: Failing unit test for mapping**

`tests/all-symbols.test.mjs`: SEC row `{ticker:'BRK/B'}` → stored `BRK-B`; NSE `RELIANCE` → `RELIANCE.NS`; SEC exchange default `US`, type `equity`.
Run: `node --test tests/all-symbols.test.mjs` → FAIL (module absent).

- [ ] **Step 2: Builder + test pass + local publish**

Implement adapters with per-source try/catch (failure logged into manifest `failedSources`, never fabricated). Floors: SEC ≥9,000, IN ≥500, GLOBAL ≥67 else exit non-zero. Publish chunks (≤~2 MB each; split further if needed) + manifest via `putR2Object`. Run test → PASS. Run builder locally → counts printed.

- [ ] **Step 3: Worker spec file**

`cloudflare/quotes-worker.mjs`: allowlist chart/quote paths, symbol regex `^[A-Z0-9^.\-=]{1,28}$`, Cache API `max-age=300`, pass-through non-200, UA+cors headers. `node --check` it. Deploy step = owner token (documented in file header + board note); until deployed mu-plugin returns honest unavailable for global on-demand (IN Screener path works today).

- [ ] **Step 4: Mu-plugin merge + on-demand**

Search: scheduled first (`shmfd_search_score`), directory chunks when hits < limit, transient 30 min/chunk, response shape `results[]` unchanged. Overview/statements: snapshot → Worker (chart-only, 10 s timeout via `shmfd_http`, 600 s failure cooldown) → null-skeleton statements (Screener for `.NS` existing code). `decorate_meta` labels on-demand honestly (never "nightly snapshot"). Gate: symbol must be scheduled or directory member before upstream call.
Deploy: `php -l`, scp/ssh file to `mu-plugins/` on MilesWeb (backup prior version on host), purge, curl-verify.

- [ ] **Step 5: Live verification**

Search `BRK-B` → directory hit opens (Worker deployed) or honest unavailable (not deployed) — either way never fabricated; search small SEC-only ticker → hit present; invalid symbol → no upstream call (check Worker/host log absence — assert via response error shape); existing 597 search/dashboard regression (affirming quotes unchanged); run `tests/stock-fundamentals.test.mjs` + `.ui.mjs`, record actual counts.

- [ ] **Step 6: Commit + board RESULT**

Commit builder/worker/plugin-source/tests/workflows by path; board RESULT with counts, live keys, Worker deploy state. Phase 2 (scheduled widening) only after counts reviewed.

## Self-review notes

- Spec coverage: directory (T3), search (T3), on-demand (T3), indices+manifest (T2), picker (T1), intervals fallback (T1.3/T2), limits (tiers in T2 + Global Constraints), SEO unchanged (no new URLs anywhere), rollback = revert files/refs (no migrations). Push authorisation remains an owner op (spec Open call 6), not a task.
- Every step names exact files/commands/expected output; no step carries a code body the tests already determine.
- Type consistency: `indices.json` fields match Task 1 consumption; `__fallback` tag defined in T1 Interfaces before T2 QA uses it.
