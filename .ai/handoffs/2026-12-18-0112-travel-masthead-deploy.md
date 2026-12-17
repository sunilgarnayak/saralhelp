# Handoff: Travel masthead + page shell — deployed to live

- **Date/time:** 2026-12-18 01:12 (+05:30)
- **Session:** OpenCode main agent (Travel section owner), GLM-5.3-Flash
- **Scope:** `/travel/` (WordPress page 20) only. `wp/news-masthead.*`, other sessions' files and the live header/footer chrome were not modified.

## 1. Objective

User: "Deploy the Travel masthead to the live site NOW and commit." Build (earlier in session) and deploy the News masthead plate system onto `/travel/`: 1200px outer / 1120px content column (`.ai/DESIGN_SPEC.md`), hero/search/card pattern where it fits, shell stubs on `.sh-page-shell`/`.sh-page-container`.

## 2. Deployed state (verified)

| Item | Result |
|---|---|
| R2 asset | `https://saralhelp.com/media/site/travel-masthead.v1.css` → **200** `text/css; charset=utf-8` (4,339 B; uploaded 4,344 B via `agent/lib/r2.mjs putR2Object`) |
| WP page 20 | REST POST **200**, slug `travel`, `https://saralhelp.com/travel/`; saved raw content contains `travel-masthead.v1.css` and the H1 (prevLen 0 — page was blank) |
| Cloudflare | `purge_everything` → 200 success (zone `382dfcca…`) |
| Live HTML | 200, 106,560 B; contains `sh-travel-masthead`, H1 `India Travel, Explained Simply`, news-masthead.v6.css + travel-masthead.v1.css |
| Live 1440×900 | plate **1200px** (x=120), plate content **1118px**, shell container **1200px** / content **1120px**, stubs x=160 — plate and shell edges aligned; `scrollWidth == 1440` (no overflow); 3 guide cards; search submit arrow visible (`display:flex`); **0 console errors** |
| Live 375 | no overflow (`scrollWidth == 375`); plate **299px**, container content **263px**; cards 1-col (261px); **1 visible h1** |
| h1 audit | 2 h1 nodes in DOM: WP page title "Travel" (`vis: false`, hidden by the shared `body:has(.sh-masthead)` rule) + masthead hero h1 (visible) — identical on live `/news/` |
| Screenshots | `%TEMP%\opencode\travel-preview\shots\travel-live-1440-light.png`, `travel-live-375-light.png` (headless Chrome via Playwright MCP) |
| Asset links | `/category/travel-weather/`, `/local/`, `/news/`, `/travel/` all 200 after deploy |

## 3. Files changed (repo)

- `wp/travel-masthead.css` — new: scoped overrides after `news-masthead.v6.css` (rail-teal accent `#1F5F63` / dark `#7FB8BB` per categories.yaml `travel-weather`; hero teal gradient; guide cards; carried DESIGN_SPEC §3 shell tokens/classes until liquid-glass v10 lands — Education precedent; `.sr-clear` always visible because no arc JS runs here).
- `wp/saralhelp-travel-masthead.html` — new: page-20 `wp:html` content — masthead (hero, static search form, 3 guide cards → `#rail-guide` / `#road-costs` / `#trip-checklist`, 3 topic links, confirm-with-operator disclaimer) + shell stub sections.
- `.ai/handoffs/2026-12-18-0112-travel-masthead-deploy.md` — this file.
- Not committed (shared, other sessions' edits inside): `.ai/DECISIONS.md` (contains **D-027** Travel v1 + deploy note), `.ai/PROJECT_STATE.md`, `.ai/TASK_QUEUE.md`, `wp/liquid-glass.css`.

Deploy scripts (temp, not in repo): `%TEMP%\opencode\upload_travel_masthead.mjs`, `deploy_travel_masthead.mjs`; local preview `%TEMP%\opencode\travel-preview\` (server port 4175).

## 4. Content honesty

Static only: no fares, timings, distances, tolls, PNR lookups or schema — no sourced Travel data exists (T-03 open). Blueprint §2.6 scope (rail PNR/quota/Tatkal guide, road distance + fuel/toll estimator, trip/heritage checklists, seasonal advisories) is represented by the three guide cards/stubs only. Disclaimer: figures must carry official source + date; confirm with the operator before booking.

## 5. Known deviations / shared work (reported, not made)

- **Live chrome is still `liquid-glass.v9`**: the theme-margin/scrollbar neutralisers and `--sh-page-*` tokens ship with the D-026 session's **v10 deploy**. Until then, live phones lose ~76px (theme margins): `/travel/` plate measures 299px @375 vs 347px local — **identical to live `/news/`** (261px content @375, D-019). Desktop 1440 is unaffected (1200/1118 verified live).
- Header capsule remains 1080/980 vs the 1200 column (D-026 layout session owns the fix).
- `/favicon.ico` 404 site-wide (pre-existing).
- `/travel/` has no meta description and is indexable while its guides are stubs — same SEO follow-up logged for `/news/` and `/education/`.
- `impeccable detect` warning `border-accent-on-rounded` = the incumbent D-022 3px top-rule card device (shared with News/Finance/Education) — kept deliberately.

## 6. Next actions

1. Deploy `liquid-glass.v10` (D-026 session / user approval) → phones gain the 28px gutters; re-verify `/travel/` @375 (expect plate 347 / content 309, matching local).
2. Build the three Travel guides with sourced data (rail guide first; booking-window facts need IRCTC/Railway sources per Blueprint §6.11).
3. `SEO`: add meta description + set `noindex` on `/travel/` while guides are stubs, or replace with real content first.
4. Local preview server (port 4175) can be stopped: `Get-NetTCPConnection -LocalPort 4175 | Select -Expand OwningProcess | % { Stop-Process -Id $_ -Force }`.

Env var names only (values in `D:\project\website\.env`, never printed): `WP_BASE_URL`, `WP_USER`, `WP_APP_PASSWORD`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY`, `R2_SECRET_KEY`, `R2_BUCKET`, `CF_API_TOKEN`, `CF_ZONE_ID`.
