# Project State — Website (News / Finance / Local / Education)

> **Superseded scope (D-006, 2026-12-17):** This repo now follows `SaralHelp Master Blueprint v2 (AI Agent Edition).md` as the binding operating manual — brand **SaralHelp**, six pillars (News, Finance, Schemes, Education, Local, Travel), visual direction "quiet newsroom" (Blueprint §12), stack WordPress on MilesWeb + Cloudflare + GitHub Actions + jsDelivr + NVIDIA NIM. Everything below the "Infrastructure setup" section describes the **legacy** four-section preview and is kept only until the quiet-newsroom front page replaces it.

## Infrastructure setup (D-006, in progress 2026-12-17)

| Item | Status |
|---|---|
| Local tooling | `git 2.56.1`, `gh 2.106.1` installed via winget (`C:\Program Files\Git\cmd`, `C:\Program Files\GitHub CLI`); `node v26.15.0` at `C:\Program Files\nodejs` (not on PATH by default). Not on PATH in already-open shells — prepend those dirs. |
| Git repo | `main` @ `1146df0` (initial commit, 67 files: site preview, `agent/*`, `data/images/{catalogue,embeddings,requests 001-006}`, workflows, `.ai`), pushed to `origin https://github.com/sunilgarnayak/saralhelp.git` (verified `refs/heads/main` = 1146df0); local identity `sunilgarnayak <sunilgarnayak@users.noreply.github.com>`; GCM holds the github.com credential; `.env` / `inbox/` / `node_modules/` gitignored |
| Repo skeleton | `.gitignore`, `.env.example` (all Blueprint §10 + §13.10 names), `README.md` setup steps, Blueprint §1.1 directories created |
| GitHub | Public repo `sunilgarnayak/saralhelp` created + pushed (2026-12-17, `main` = `1146df0`). Actions secrets set by the Cloudflare/MilesWeb session: `NVIDIA_KEY_1..6`, `WP_BASE_URL`, `WP_USER`, `WP_APP_PASSWORD`, `R2_ACCOUNT_ID`, `R2_BUCKET`, `MASTERS_DIR`; CF/R2/media/API secrets still empty. `gh` CLI not authenticated (git push uses GCM) |
| Cloudflare | **Account `fde6eb27daa44e08130ffebf31bee13a` (Garnayak.sunil@gmail.com) cleaned (2026-12-17):** all 7 Workers, D1 `saralhelp-etl`, 2 Turnstile widgets, Worker subdomain, Pages project `saralhelp-news` (+165 deployments) deleted — API sweep shows 0 of everything. **Zones:** this account has **0 zones**, but `saralhelp.com` and `saralhelp.in` are delegated to `clara`/`luke.ns.cloudflare.com` and those NS answer authoritatively (A ? `45.199.139.30` DNS-only) ? both zones live in **another Cloudflare account/login** we don't have. No API token yet — cache rules, proxy, SSL mode all pending |
| MilesWeb WordPress | **Origin findings (2026-12-17):** `45.199.139.30` = `eclipse.herosite.pro`, LiteSpeed; `http://saralhelp.com/` and `/wp-json/` return **404** (no WP mapped at root yet); HTTPS serves a **self-signed cert** (`CN=eclipse`), so Cloudflare Full (strict) cannot work until a trusted/origin cert is installed. Need WP install + Editor Application Password |

## Image catalogue (Blueprint §13) — in progress 2026-12-17 (D-007, D-008, D-009, D-010)

| Piece | State |
|---|---|
| Pipeline code | `agent/config/image-taxonomy.yaml` (19 cats / 117 subjects parsed from §13.2), `agent/lib/{env,taxonomy,nvidia}.mjs` (NIM client: 6 rotating keys from `.env` `NVIDIA_KEY_1..6`, retries, `VL_MODEL`/`EMBED_MODEL`/`ULTRA_MODEL`), `agent/images/prompts.mjs` (§13.5 template), `agent/images/plan-batch.mjs` (ultra planner ? 10 gap subjects × 4, text-hygiene rules, request ids `p_{(N-1)*40+1}`..), `agent/images/catalogue.mjs` (gaps [round-robin next_batch]/stats/ingest/ingest-batch [parallel QA, `QA_CONCURRENCY`=4, serialised commits]/recheck), `agent/images/generate-nvidia.mjs` (D-008: NVIDIA `flux-3-image-klein` at 1280×720, 6 key workers, letterbox guard ×3, skips catalogue-accepted requests) |
| Plans | `data/images/requests/batch-001.json` .. `batch-006.json` (40 requests each, p_0001..p_0240) + `inbox/queue/batch-00N/p_XXXX.txt`; re-rolled prompts patched in temp scripts `%TEMP%\opencode\nv\patch-*.mjs` (not in repo); probe helpers `flux-batch-probe.mjs`, `qa-multi.mjs` (D-010) |
| Catalogue | **244 records / 244 vectors** (`data/images/catalogue.json`, `data/images/embeddings.json`, 6.01 MB), **all `flux-3-image-klein (NVIDIA)`**. **55 subjects at =4**; 6 with <4: economy-banking/bank-counter 1, law/courtroom-empty 1, law/legal-documents-pen 1, law/court-building-exterior-generic 1 (recovered raws from the other session), tech-cyber/data-centre-racks 3, energy-fuel/cng-station 3; 56 subjects at 0. `recheck` ? checked=244 missing_files=0 |
| Batches done (001–006, all 40/40 resolved) | 001: law/court-gavel, parliament-politics/ballot-box-voting-booth, schemes-welfare/ration-shop-grains, agriculture-mandi/mandi-vegetables, weather/monsoon-rain-street, education-jobs/exam-hall-empty-desks, economy-banking/rupee-notes-coins, bullion/gold-bars, energy-fuel/petrol-pump-generic, travel-rail-road/train-platform-generic. 002: law/scales-of-justice, civic-local/road-repair, markets/bull-bear-statues-generic, companies/factory-floor, weather/dark-clouds-field, horoscope-panchang/diya-flame. 003: bullion/gold-coins, civic-local/bus-stop, companies/boardroom-empty, economy-banking/atm-hand, education-jobs/coaching-notes-desk, entertainment/cinema-hall-seats-empty, horoscope-panchang/marigold-garland, agriculture-mandi/cotton-field, international/airport-runway-generic. 004: agriculture-mandi/fruit-market, bullion/jewellery-shop-counter-generic, civic-local/garbage-collection, companies/office-towers-skyline-generic, economy-banking/fd-passbook-desk, education-jobs/graduation-caps-generic, energy-fuel/ev-charging-generic, entertainment/concert-stage-empty, horoscope-panchang/moon-phases-flat, international/container-port-cranes. 005: agriculture-mandi/grain-sacks-market, bullion/silver-bars, civic-local/government-school-classroom, companies/startup-desk-laptops, economy-banking/loan-documents-keys, education-jobs/job-interview-room-empty, energy-fuel/fuel-nozzle-closeup, entertainment/film-reel-clapperboard, horoscope-panchang/rangoli-floor, international/diplomatic-table-flags-neutral. 006: agriculture-mandi/onion-pile, civic-local/municipal-office, companies/warehouse-logistics, economy-banking/rbi-style-bank-building-generic, education-jobs/library-shelves, energy-fuel/power-lines-evening, entertainment/ott-tv-remote, horoscope-panchang/temple-bells, international/globe-map-flat, law/law-books-shelf |
| Masters / media | Masters `D:\saralhelp-masters\<category>\<subject>\<utc-ts>-<id>.jpg` (never public); processed `D:\saralhelp-media\catalogue\<category>\<subject>\<id>--{hero.webp,thumb.webp,og.jpg}`; URLs `/media/catalogue/...` (relative until `MEDIA_BASE_URL` + R2/SFTP upload exist) |
| Rejects | `inbox/rejected/<file>-<ts>/reason.txt`; accepted inbox files archived in `inbox/done/` (flat, incl. stale Arena `p_000*.png` and recovered `raw-*`) |
| Open | Next batch = `catalogue.mjs gaps` ? `next_batch` (agriculture-mandi/paddy-field, civic-local/public-hospital-corridor, economy-banking/upi-phone-scan-hand, education-jobs/resume-pen-desk, energy-fuel/solar-panels-field, horoscope-panchang/zodiac-wheel-flat, international/world-map-trade-routes-flat, law/lawyer-desk-hands, markets/calculator-charts-desk, mutual-funds-insurance/health-insurance-stethoscope-papers). R2/SFTP upload + `MEDIA_BASE_URL`; `embeddings.json` 6 MB at 244 vectors (~25 KB/vector) — compact before ~500 records. |
| Merge recovery (done) | image-inventory session's 8 recovered raws (`D:\saralhelp-masters\recovered\`, manifest.json): 6 accepted, 2 rejected (mandi crates-empty-morning: hero >150 KB; train-platform platform-morning-empty: text flag). That session stopped image work. COORDINATION.md updated. |
| Lessons (D-009, D-010) | Flux content filters: "brick" ? use "stone", "hand-truck", and flaky filters on ordinary prompts; pillarboxed outputs ? 1280×720 + letterbox guard retry (classroom "tall window" prompts tend to frame); Indian scenes get wall posters/signage ? "bare walls", "unmarked", "blank face"; say "plain unmarked … no printing / no stamping / no labels / no writing"; passbook needs "bank passbook with a plain dark blue cover" else QA sees a notebook; flags are QA-flagged even when "neutral" ? diplomatic table uses **empty** brass flag stands; hero >150 KB hits fine textures (jute, coins, powders, fields, gravel) ? simplify surfaces; QA re-rolls are stochastic (same prompt can pass next time); **probe candidate prompts with `flux-batch-probe.mjs` + `qa-multi.mjs` (D-010) before patching**. **Never run `generate-nvidia` while `ingest-batch` is running** (pending check races file moves). |
| WordPress | DONE by Cloudflare/MilesWeb session (~03:45 IST): WP 7.2 at https://saralhelp.com (public_html, LiteSpeed, PHP 8.2.36, TLS OK), permalinks Post name, LiteSpeed Cache active, Editor `saralhelp-bot` + Application Password in `.env` (`WP_BASE_URL`, `WP_USER`, `WP_APP_PASSWORD`); REST Basic auth verified on posts/pages; `/wp-json/wp/v2/users*` is host WAF-403. DNS still A `45.199.139.30`; Cloudflare zone still not in logged-in CF account |

---

- **Last updated:** 2026-12-19
- **Status:** **Local preview rebuilt in Hallmark's Newsprint material inside Fluent 2 + liquid glass (D-030)** (`index.html`, `styles.css`); the WP site chrome/mastheads are unaffected. Production stack, real content/data (T-03), and the SaralHelp nameplate remain open.
- **Location:** `D:\project\website`
- **Stack:** Preview = static HTML/CSS, no dependencies, no JS, no build step. Production = WordPress per D-006.
- **Design direction:** D-030 (front-page preview): Fluent 2 + liquid glass chrome (canvas `#f8f8ff` / `#07121e`, glass capsule nav and footer bar, brand `#0b5c8a` / `#6aa9d1`, Segoe UI Variable) carrying the Hallmark **Newsprint** material (Zilla Slab 700 heads, Spectral body, justified copy, hairline and double rules, mono photograph with caption). Fonts load from Google Fonts.
- **Content/data:** No real content yet. Preview uses three illustrative sample stories and CC0 StockSnap placeholder photos (`assets/CREDITS.md`), labelled demo (`data-status="demo"`, page-level "Design preview · Sample stories, not real reporting", footer disclaimer) and is `noindex, nofollow`. Never publish as real content.

## What exists

| Path | Purpose |
|---|---|
| `AGENTS.md` | Project-specific instructions (extends global `~/.config/opencode/AGENTS.md`) |
| `PRODUCT.md` | Product truth record; explicit-brief assumptions labelled, demo placeholders and font/photo licences noted |
| `opencode.json` | Project OpenCode config: Playwright MCP server (headless Chrome via npx) |
| `index.html` | Front-page preview (D-030): dateline, nameplate, liquid-glass desk capsule, lead story beside a mono photo, "Also today" briefs, glass footer |
| `news-cards.html` | Five news-card directions for the post grid (D-031), Fluent 2 + liquid glass, light/dark toggle |
| `assets/logo/site-mark-*.png` | Site mark: keyed transparent PNGs (1024/512/180/64/32) used as logo and favicon (D-032) |
| `styles.css` | Hallmark stamp + Fluent 2 tokens (light/dark) + Newsprint material: Zilla Slab / Spectral type, hairlines and double rules, liquid-glass surfaces, responsive grids |
| `assets/news-bus.jpg`, `assets/finance-office.jpg`, `assets/local-bookshop.jpg` | 960×640 CC0 StockSnap placeholder photos (72–135KB each); replace with licensed editorial photography |
| `assets/CREDITS.md` | Photo titles/creators/source CDN + processing + font licence summary |
| `assets/fonts/source-serif-4-latin.woff2` + `LICENSE-SourceSerif4.md` | Self-hosted Source Serif 4 variable Latin subset (OFL 1.1), ~120KB |
| `.ai/ARCHITECTURE.md` | Stack, folder map, design tokens, SEO/perf notes |
| `.ai/DECISIONS.md` | Decision log: D-001 bootstrap, D-002 mandatory skills, D-003 preview direction, D-004 amendments, D-005 editorial redesign |
| `.ai/TASK_QUEUE.md` | Ordered work queue (T-02, T-11 done; T-01, T-03–T-10 open) |
| `.ai/handoffs/` | `HANDOFF_TEMPLATE.md`, bootstrap handoff, Fluent preview handoff, editorial redesign handoff |

## Preview layout (D-005; grid rules unchanged from D-004)

| Viewport | Grid | Verified card boxes (x, y, w, h) |
|---|---|---|
| =1024px | 3 equal cards in one row, 24px gap | 1024: 309px ×3; 1440/1920: 384px ×3; card top at y=287 @1440, row ends ˜836 (< 900 fold) |
| 768–1023px | 2 cards in first row + third card full-width, image-left / body-right | 768: 348px + 348px (520h), wide third 720×290; 900: 414px + 414px (564h), wide third 852×282; 1023: 475.5px + 475.5px, wide third 975px |
| <768px | single column, 16px gutters, 20px gap | 375: 343px wide; 320: 288px wide; no overflow |

Page head note (date + sample-content line): left-aligned at 768–1023px (flush when it wraps under the dek at ~768–880px; sits right on the dek row at =900px), right-aligned at =1024px.

## Verified (2026-12-17, final build incl. tablet note fix, Playwright MCP headless Chrome)

- **Screenshots reviewed** in `C:\Users\sunil\OneDrive\??????\Default Project\.playwright-mcp\`: `editorial-news-1440-light.png`, `-1024-light`, `-900-light`, `-768-light`, `-375-light`, `-320-light`, `-1440-dark`, `-1024-dark`, `-768-dark`, `-375-dark`, `-320-dark`, `-1440-focus-skip`, `-1440-focus-brand`. In-app browser tab `tab_b75adc57-e6f4-41f2-bf18-c4f33ca3bf37` shows the final build at `http://127.0.0.1:4173/`.
- **Overflow sweep:** `scrollWidth == viewport width` at 320/375/600/767/768/900/1023/1024/1440/1920; no element overflows viewport; no clipped text; grid resolves 1 col <768, 2+wide 768–1023, 3 equal =1024; all 3 images loaded (960×640 natural).
- **Fonts:** `document.fonts.status = loaded`, `Source Serif 4` check true; h1 36px @320/375 ? 40.9 @768 ? 46.5 @1024 ? 55.7 @1440 ? 56 @1920; card title 24px ? 26px =1024.
- **Contrast (computed, alpha-composited over effective backgrounds):** all 27 text elements pass AA. Light minimum **5.68:1** (footer disclaimer / sample label 6.19, desk tag 5.95, title 15.52, summary 10.05, ink masthead muted desks 10.71). Dark minimum **6.48:1** (sample label & card footer on `#292929`; desk tag 6.62, title 14.55, summary 10.01).
- **Axe-core 4.10.3** (injected in browser): **0 violations, 35 passes, 0 incomplete** at 1440×900 light and 375×812 dark (wcag2a/2aa/21a/21aa + best-practice).
- **Console/network (fresh load):** 0 console errors/warnings; 6 requests all 200 (`/`, `styles.css`, woff2 font, 3 JPEGs); favicon handled by inline `data:,`.
- **Keyboard:** Tab 1 ? centered skip link at top 16px, 2px black outline; Enter ? `#main-content`, focus on `MAIN`; fresh load 2× Tab ? brand link with 2px white outline (offset 4px) on ink. No traps.
- **Performance diagnostic (fresh local unthrottled Chrome, single run — not field data):** LCP ˜ 48ms (first card image, `fetchpriority="high"`), CLS 0, DOMContentLoaded ˜ 11ms, load ˜ 13ms, TTFB ˜ 2ms. Transfer ˜ 450KB total: HTML 5KB, CSS 11.3KB, font 119.8KB, images 72.3 + 135.3 + 106.3KB.
- **Impeccable detector:** `impeccable detect --json index.html styles.css` ? `[]`, exit 0.
- **Forced colors:** NOT re-verified by rendered screenshot in this session — `browser_emulate_media({ forcedColors: "active" })` flips `matchMedia('(forced-colors: active)')` to true but the screenshot/PNG pixels stay in normal light colours (masthead pixel `6,23,36`). No `forced-color-adjust: none`, no background-image text/UI, standard border/outline properties only; re-check in real Windows High Contrast / `emulate_media` on another Chrome build before claiming it.

## Review status

- The previous build received an independent read-only `ui-visual-designer` review (2 major + 8 minor, all addressed) — but the user judged that result ugly ("wireframe"), which triggered D-005.
- **D-005 has not yet had a fresh independent subagent design review**; QA above is the main agent's own Playwright verification. Next reviewer should judge aesthetic distinctiveness/first impression as well as regressions.

## Open items / risks

- Preview copy and photos are illustrative sample content; no real headlines, bylines, dates, brand name, logo, or licensed editorial images. Replace before any public use; the site name "Newsroom." and sample stories must not be indexed or presented as reporting.
- `generate_image` tool unavailable (OpenCode API balance empty) — photos are CC0 StockSnap finds via Openverse, not bespoke art direction.
- 768px tablet card photos are 348×232 while source images are 960×640; on 2× tablet screens above-the-fold images may look soft. Optional: export 1200×800 or srcset variants.
- The dateline note still wraps under the dek for roughly 768–880px (left-aligned there, deliberate); 900–1023px keeps it right on the dek row.
- Dark masthead `#061724` on `#141414` canvas is a low-contrast band (text contrast is fine, 10.7:1+); if it reads as lost on real displays, add a subtle bottom border or slightly lighter dark ink token (not changed without evidence).
- No production build, package install, Lighthouse run, or manual screen-reader pass.
- Production stack T-01 and content/data T-03 remain open.

## Agent tooling installed (2026-12-17)

- **Skill `gemini-watermark-remover`** (global `C:\Users\sunil\.config\opencode\skills\gemini-watermark-remover\`, from `GargantuaX/gemini-watermark-remover` v1.0.48, MIT): removes the visible Gemini sparkle watermark from local images; does not touch SynthID/invisible provenance. Backed by npm-global `@pilio/gemini-watermark-remover@1.0.48` + `sharp@0.34.5` (`%APPDATA%\npm\gwr.cmd`, user PATH). The skill was copied from the v1.0.48 tag because the `skills` CLI needs `git` (not installed); `scripts/run.mjs` carries a local patch so it also resolves the npm-global `bin/gwr.mjs` when `%APPDATA%\npm` is absent from the agent shell PATH — re-apply it if the skill is updated. Verified on upstream `docs/demo-before.webp` ? `demo-clean.webp` (48×48 watermark at 981,928 removed, `qualityStatus: clean`, corner crop visually clean).
- Usage: `node C:\Users\sunil\.config\opencode\skills\gemini-watermark-remover\scripts\run.mjs remove <input> --output <out>` (or `<input-dir> --out-dir <dir>`; `--json` gives verbose diagnostics; `--overwrite` replaces the input in place).

## Current live WP site (2026-12-18, D-011..D-024)

- **Logo/favicon (2026-12-20):** live is the logo-session implementation: `img.wm-mark` (R2 `media/site/logo-mark.v1.webp`) + text wordmark with the CSS gradient on `.wm i` (`liquid-glass.v50.css`), WP site icon 1148. This session's D-034/D-035 inline-SVG lockups were overwritten twice and are not live (history + `assets/logo` only). The same handoff is now APPLIED and verified live: footer 64px mark centred above one-line wordmark with the v50 gradient; header mark hidden =360px (320 headScroll 320). Patch kept at `.ai/patches/brand-footer-stack-and-header-narrow.css`. Repo `wp/saralhelp-liquid-glass-header|footer.html` mirror current live; styled snippet backups in `.ai/backups/`.
- **Live:** `https://saralhelp.com` — WP 7.2 on MilesWeb behind Cloudflare; blank section pages + legal pages (IDs 15–27) all 200; 18 categories (Economy 30 and Sports 29 added today); 0 published posts.
- **Site chrome:** Liquid Glass v9 header/footer/search spotlight (`media/site/liquid-glass.v9.css\|.js`, WPCode #29/#30/#31) with theme toggle (`html[data-theme]`, localStorage `sh-lg-headers-theme`) and no-GPU fallback (D-016).
- **News masthead (D-019..D-024):** V6 "Centered Editorial & Latest-News Arc Ribbon" live on `/news/` — `wp/news-masthead.css/.js` ? `media/site/news-masthead.v6.css/.js` on R2; markup in page 15 `wp:html` block. Live-verified 1440/1176/768/375, light and dark: three-line hero ("India News, Explained Simply" + a vivid category gradient + dek), 300/261 px news-only search (17 category suggestions incl Sports, `post_type=post`), 3-card carousel parked right (1 card on phones) with the focused category's illustration crossfading behind the veils (`media/site/news-art.<slug>.v2.webp`, WebP q90 68-91 KB), 262 px cards in a 290 px stage, slider under the front card. Loader calls every category with `orderby=date&order=desc`. The arc, art and slider hide while the site has 0 posts; each category's newest post appears automatically once published.
- **Deploy pattern for masthead edits:** edit `wp/news-masthead.*` ? run `%TEMP%\opencode\upload_news_masthead.mjs vN` ? bump the two URLs in `wp/saralhelp-news-masthead.html` ? run `%TEMP%\opencode\deploy_news_masthead.mjs` (REST POST page 15 + link check).
- **Layout spec (2026-12-18):** `.ai/DESIGN_SPEC.md` — masthead plate = **1200px outer / 1120px content**; the same 1200/1120 column is binding for every page, header and footer so the site is uniform. Applied to site chrome (D-026): capsule 1200 in both states, footer shell+container, `--sh-page-*` tokens, scoped WP neutralisers. **Deploy staged:** `liquid-glass.v10.*` on R2, repo styles snippet bumped — **WPCode #29 still serves v9 URLs** (needs wp-admin; REST unavailable to the editor account). Live unchanged until that one snippet is updated + purged.
- **Local masthead surface (2026-12-18):** standalone page `%TEMP%\opencode\news-preview\masthead.html` at `http://127.0.0.1:4174/masthead.html` — masthead only (no site header/nav/footer), demo API, Light/Dark toggle, local demo badge. This is where masthead iteration happens; do **not** deploy unless the user asks. `%TEMP%\opencode\build_masthead_preview.mjs` rebuilds it from `wp/saralhelp-news-masthead.html` after CSS/JS/HTML edits.
- **Finance masthead v1 (D-025, 2026-12-18, local only):** `wp/finance-masthead.css` + `wp/saralhelp-finance-masthead.html` reuse the News plate (1200/1120); static hero/search/5 tool cards/5 topic links, education-only disclaimer, no data/rates/schema. Local preview `http://127.0.0.1:4174/finance.html` (builder `%TEMP%\opencode\build_finance_preview.mjs`); verified no overflow 1440/768/375/320, dark ok, 0 console errors. Not deployed.

## How to run/test

- **Local preview (currently running):** Node static server on `http://127.0.0.1:4173/` (script `%TEMP%\website-preview-server.js`, started with `Start-Process -FilePath "C:\Program Files\nodejs\node.exe" -ArgumentList "$env:TEMP\website-preview-server.js" -WorkingDirectory "D:\project\website" -WindowStyle Hidden -PassThru`; stop with `Stop-Process -Id <PID> -Force`). Equivalent: `C:\Program Files\nodejs\npx.cmd -y http-server -p 4173` from `D:\project\website`, or open `index.html` directly.
- **QA:** Playwright MCP (`playwright`) + in-app browser (`browser` tab `tab_b75adc57-e6f4-41f2-bf18-c4f33ca3bf37`); axe-core 4.10.3 via jsDelivr in `browser_evaluate`.







## Remote WordPress access (2026-12-18)

- **SSH:** `ssh milesweb` (alias in `C:\Users\sunil\.ssh\config`, host `45.199.139.30`, port 22, user `saralhel1`, key `C:\Users\sunil\.ssh\milesweb_ed25519`). Public key installed via mPanel ? Developer Tools ? SSH Keys (`saralhelp-agent 2026-12-18`, SHA256:pxQUtLQXBR9w2n3HbzvgSjJVK6Hjn41m2XKNgMpZfeE).
- **WordPress:** root `/var/www/fe0e50e5-1f82-4aa1-a7d1-9efa1572010e/public_html`; WP-CLI `/usr/bin/wp`; WP 7.2, PHP 8.2.36. Active plugins: litespeed-cache, wp-cli-login-server, insert-headers-and-footers; theme ipsum.
- **Examples:** `ssh milesweb "wp --path=\$HOME/public_html core version"`; `ssh milesweb "wp --path=\$HOME/public_html plugin list --status=active"`; `sftp milesweb`.
- `.env` `SFTP_*` now populated; private key is local only.

## News feed sports band (D-037/D-038, 2026-12-19)

- **Live:** `news-feed.v24.css` + `news-feed.v20.js`; Top Stories ends with a full-width sports band (photo + Fluent glass panels), red liquid glass "More in sports", liquid-glass "Read the story". Photos at `media/site/sports/*.webp` (21 sports — cricket.webp 66 KB and tennis.webp added 2026-12-19 from owner-supplied images; sparkle removed, corners verified clean, R2 byte-verified all 21). `sportArt()` verified in Playwright: intercepted cricket/tennis leads load the correct photos (evidence `%TEMP%\opencode\sports\qa-band-{cricket,tennis}.png`); the current real lead (id 497) still scores football as designed. No code change was needed (`SPORT_WORDS` already mapped both).
- **Open:** Firefox/Safari `backdrop-filter` + low-end GPU paint cost (untested, carried over). A cricket story with no listed keyword (e.g. "900-run domestic season" — bare "run" is not in the cricket keyword list) still falls back to football.
- **Handoff:** `.ai/handoffs/2026-12-19-1834-news-sports-band-and-red-glass.md`.

## 2026-12-19 20:15 - /news/ feed
Live: `news-feed.v29.css` + `news-feed.v24.js`. Top Stories now = rail cards (two liquid-glass circles, no counter) -> 3D reel with dots + arrows -> pinboard -> sports photo band + 3 cards -> horoscope-panchang "almanac leaf" (12-rashi table + real astro stories). No save/share buttons, no n/10 counters, no purple left. Details: `.ai/handoffs/2026-12-19-2015-horoscope-section-and-scale-pass.md`, D-040 in `DECISIONS.md`.

## 2026-12-19 21:05 - /news/ feed
Live: `news-feed.v30.css` + `news-feed.v25.js`. Top Stories = hero (one lead card stretched to the reel) -> pinboard with a flush bottom edge -> sports band -> categories. Horoscope sits as a pin among the news cards: night plate, drawn sky, 12 glass discs on Tabler line icons, blurred hover popover, one real-rashifal CTA. Still no Sanskrit names, no date ranges, no generated forecasts. Details: `.ai/handoffs/2026-12-19-2105-masonry-flush-and-horoscope-plate.md`, D-041.

## 2026-12-19 22:15 - /news/ region scope
Live: `section-nav.v13.js` + `news-feed.v27.js` (+ unchanged `news-feed.v30.css`). India/International now decides the Top Stories cards, the chip list, every category view, deep links, reloads and Back/Forward; the choice is remembered per browser. Details: `.ai/handoffs/2026-12-19-2215-region-scope.md`, D-042.

## 2026-12-19 23:20 - sports band
Live: `news-feed.v32.css` + `news-feed.v29.js`. The sports band is a dark editorial plate (poster in a matte, serif story, cream CTA, ruled index) and its story/desk now follows the India/International switch. Details: D-043, `.ai/handoffs/2026-12-19-2320-sports-plate.md`.

## 2026-12-19 23:55 - sports band, final
Live: `news-feed.v33.css` + `news-feed.v30.js`. Rates: Nielsen 31/32, ui-ux-pro-max 13/14, Hallmark 0 FAIL/0 REFLEX, Awwwards-weighted 7.8/10. Details: D-044, `.ai/handoffs/2026-12-19-2355-sports-scored.md`.

## 2026-12-19 - sports desk, signature
Live: `news-feed.v34.css` + `news-feed.v31.js`. Poster previews the hovered story, 2px section rule, serif index numerals, one staggered reveal. Rates 8.3/10 Awwwards-weighted, 0 Hallmark FAIL. Details: D-045, `.ai/handoffs/2026-12-20-0030-sports-signature.md`.

## 2026-12-19 - horoscope card replaced (widget)
Live: `hw.v6.css` + `hw.v6.js` (linked from WPCode #29 after the feed assets) and a new mu-plugin `saralhelp-hw.php`. The horoscope card is Fluent 2: sign header (`Capricorn` / `Earth - ruled by Saturn - 19 Dec 2026`), 12 supplied 3D zodiac plates three across and four down with no labels and no plate behind them (keyed R2 `media/site/hw/zodiac/cut/*.webp`), the reading clamped to four lines with a Fluent link-style More, white surface in light / #292929 in dark from Fluent alias tokens, one fixed card height for every sign (740px, 690px at 320), one real dated reading per sign through `/wp-json/saralhelp/v1/horoscope?sign=<id>` (3-hour cached proxy - the upstream never sends CORS headers a browser accepts), and an honest "the source did not answer" instead of any invented forecast. The Today list, the natal chart and the tab strip were removed at the owner's request, so `hw.js` is 9.3 KB. `news-feed.js` untouched. Details: D-049, `.ai/handoffs/2026-12-19-1840-horoscope-widget.md`.

## 2026-12-20 - feed first paint measured
/news/ shows no cards for ~7-13s (REST listing is uncached: no-cache + DYNAMIC). Fix needs a 300s cache on /wp-json/wp/v2/posts + categories - tracked as T-NF-12 / D-046. Sports desk unchanged except a one-line crop hedge (news-feed.v35.css).

## 2026-12-20 - feed images live + CI unbroken
Live: `news-feed.v35.css` + `news-feed.v35.js`. Feed paint never waits on images: cards render from posts+categories, featured media resolves in bulk via `/media?include=` and swaps in (masonry cards via `data-shf-id`, rail cards via `__railRefresh`). Featured-image backfill: 119 (pass 1) + 82 (pass 2) = 201/260 WP posts carry Commons-credited photos; pass 3 retrying the rest. All three GitHub workflows had been failing YAML parse since KEY_7..13 were added (0-job failure runs; hourly CI dead) - fixed, pushed (dd68748 + c27cfe1), yaml-verified PARSES ok. WPCode bump scripts MUST call `(new WPCode_Snippet(29))->rebuild_cache()`. NVIDIA NIM chat still DEGRADED platform-side; generation resumes on recovery, hourly CI now unblocked.

## 2026-12-20 - card anatomy per owner spec + means pipeline (D-050)

Live: `news-feed.v37.css` + `news-feed.v38.js` + `news-rewrite.v2.js`. Cards: centred 2-line headline (clamp 2, `text-align:center`), 3-line summary, chip+date meta (fake read time deleted), desk-only footer (relative-time label deleted from cards; `timeLabel()` stays for the sports band, whose D-043-D-045 design is untouched). "What it means for you" renders natively in `news-feed.js` from `_sh_card` meta (REST `_fields` now includes `meta`; `_sh_card.dek` replaces the WP excerpt when present); `news-rewrite.v2.js` is UPSC-only. Per-category labels (D-051): money desks ? "What it means for your money", politics/schemes/civic ? "What it changes for you", education-jobs ? "What it means for your career", tech ? "What it means for your data", world ? "What it means for India", climate ? "Why it matters to you", travel-weather ? "What to watch out for", horoscope ? "For your day", opinion ? "The takeaway". Backfill: `agent/generate/means-backfill.mjs` + `agent/prompts/prompt-m-means.md` — 223/223 eligible posts written with valid data (3 points, 5-7 words, =42 hard cap; means =110), 40 sports/entertainment posts correctly empty; publish pipeline already writes `_sh_card` for new posts. NIM: ultra 550b DEGRADED (400) 2026-12-20; lightning-30b + super-vl carry the chain with the house pattern `chat_template_kwargs:{thinking:false}`; backfill concurrency 4 (6 throttled). All published posts are placeholder stubs - points come from the real lede only; rerun `--force` after real articles replace stubs. Verified live: 1440 light+dark, 768 light, 375 dark - labels match categories, all points one line, 0 overflow, 0 console errors, entertainment/sports views 0 means blocks.

## 2026-12-20 - news page replicated onto /local/ /finance/ /schemes/ /education/ (D-051)

Owner request: replicate the news page exactly on the four pillars. Done and live:
- Pages 16/17/18/19 carry page 15's exact news masthead wp:html block (backups: `.ai/backups/2026-12-20-section-replica/`).
- `section-nav.v14.js` on R2 + WPCode #29: the four paths share /news/'s India/International region config, so the identical category bar + full feed (v36) render on all five pages. Travel untouched.
- Verified live (Playwright): masthead outerHTML identical on all five, region switch + 11 chips + feed/reel/sports band/horoscope/widgets on every page, International switch works, dark tokens identical, 0 overflow 320/375/1440, 0 console errors. Screenshots `shots/replica-*.png`.
- Open owner decisions: (1) five duplicate URLs - recommend noindex on the four replicas or per-section differentiation; (2) old per-section mastheads (Earth, tool cards) restorable from backups. Details: `.ai/handoffs/2026-12-20-0030-section-replica.md`.
- 2026-12-20 ~01:10: Cross-session messaging operational: scripts/oc-send.ps1 (wraps bundled opencode-cli.exe; list/send). DEPLOY-PROTOCOL.md delivered directly to all 3 active sessions; feed-parallel + NVIDIA/content acked in COORDINATION.md, horoscope ack pending (was mid-deploy). Tool documented in DEPLOY-PROTOCOL.md.

- 2026-12-20 ~02:05: Live bar moved: hw.v10.css+hw.v9.js (horoscope glass panel + guide endpoint, 0885b16) and news-feed.v37.css+v38.js (means session D-051/D-052, uncommitted on disk - their claim). Integration verified: v38.js contains v37 union, 0 console errors, 9 rails, 5 reel imgs, band, 12 horo icons, no overflow. Protocol live bar updated.

## 2026-12-20 - /local/ identity live (D-052)
/local/ = news-page layout with Local identity: Earth photos (day=light, night=dark) as plate art, widgets row + dots hidden, hero "Help, close to home. / near you, right away.", search placeholder "Enter pincode or place". Assets `local-masthead.v6.css` + `local-earth-{day,night}.v1.webp` on R2 (page-level, no snippet change). Hero/search ids are `loc*` on purpose (news-masthead.js would overwrite news copy). /finance/ /schemes/ /education/ remain exact news replicas. Verified 1440/375 light+dark, 0 overflow, 0 console errors.
- 2026-12-20 ~02:45: news-feed.v39.js live (753fa34): india-civic rail skip, region-aware reel (reelRebuild on sh-region), reel only on /news/. REST-verified both regions; /local/ + /finance/ reel-free. means D-053 must rebase + take v40.js.

## 2026-12-20 - search vanish fixed at root (D-052d)
Search bar disappearance (owner hit it twice) fixed at BOTH layers: local-search.v3.js watchdog heals-first (crash-proof), and liquid-glass.v20.js (snippet #29) guards liftSearch/dropSearch sitewide so the bar can never be orphaned. Full-frame photo plate (v8 aspect-ratio) + search v3 verified on /local/ light+dark; /news/ + /finance/ regression-checked on v20. liquid-glass owner to fold guards into next bump.
## 2026-12-20 - Horoscope widget live entry (recovered from a stray root PROJECT_STATE.md fragment during takeover)

## 2026-12-20 - Horoscope widget (live)

Live: snippet #29 loads hw.v10.css + hw.v9.js; mu-plugin saralhelp-hw.php + saralhelp-hw-secret.php (13-key pool, chmod 600).
Endpoints: /wp-json/saralhelp/v1/horoscope?sign=leo (reading), &part=guide (guidance). Local copies: wp/hw.css, wp/hw.js, mu-plugins/saralhelp-hw.php. Commit 0885b16.
Icons: 12 WebP at <R2>/media/site/hw/zodiac/icons/<sign>.webp.
Verified 2026-12-20 on /news/ at 1440/768/375/320 in light+dark: icons whole, lens travels, modal glass panel, Escape restores focus, 0 console errors, 0 4xx. Not verified: real screen readers, Firefox/Safari, touch hardware, 200% zoom.


## 2026-12-20 takeover snapshot (glm-5.3-flash)
- Live bar (snippet 29, ~11:3x): liquid-glass v50.css/v21.js, section-nav v21/v14, masthead-widgets v14/v9, news-feed v43.css/v46.js, hw v13/v12, masthead-forecast v26/v25. Noindex mu-plugin + REST cache mu-plugin live. Heroes: clean --v2 for 1126/1129/1132 (WP media 1184/1188/1186); orphans 1185/1187 deleted.
- Infra facts: NVIDIA image endpoint returns identical ~3.7KB blank JPEGs on both keys (guarded); CF Workers AI needs CF_AI_TOKEN (Account->Workers AI Edit) + Zone Cache Rules Edit; opencode-go model hit monthly limit; LiteSpeed purge-all needs --url=https://saralhelp.com; WP attachment delete = wp post delete <id> --force; CF serves CDN-cached bytes on R2 key OVERWRITE (purge before re-fetching).
- Content: 14 real posts (celebrity 1152-1173 + briefs 1126/1129/1132); 260 stubs drafted; hourly CI repopulates real briefs when NVIDIA NIM recovers.

## 2026-12-20 - Post template D (Fluent Cards) unslopped + committed (d5dfa0a)
- D mock is final on disk and committed: `post-mocks.html` (built from `%TEMP%\opencode\pm\*.mjs`), Selawik woff2 x3, mock hero + related images, QA r4/r5/r6 D frames, D-063..D-065 in `.ai/DECISIONS.md`.
- Unslop (owner: "everything looks bluish", colours + icons are AI slop): warm paper/graphite ramp + one terracotta accent (light accent #9a3a22, dark #e8a182); zero decorative icons in D (card label icons, check bullets, UPSC icon tile/chevrons/boxed numbers/pills, TOC icon and glass all removed); remaining icons are functional only (FAQ chevrons, dialog close, chrome logo).
- Sticky rail fix: whole `.rail` is sticky + capped scrollport (`max-height: calc(100dvh - var(--shell-h,64px) - 32px); overflow-y:auto`), TOC static inside; no rail card slides under the TOC. Unthreads to `display:contents` at <=900px (a-c <=980px).
- Verified: qa-pm all @ ?v=19 - 0 overflow a-e at 1440/1024/768/375/320, 0 console errors, fonts loaded, 67 ids / 0 dup / 25 TOC links; rail stuck true top 69, overlaps [], railAll sticky overlaps=0; contrast-d all AA light+dark (lowest 5.22 / 5.24). Nothing deployed.
- Handed to the takeover session ("COMPLETE", ses_d7011d78bffeU5BaGGfFh3yn0L) with final tokens + sticky CSS; that session owns porting D into `wp/article-template.html` + live deploy. It was paused on an og:image mu-plugin fix meanwhile.
- Still pending: Master Directive newsroom writing/publishing system (not started this round).

## 2026-12-20 - D-066 article port DEPLOYED (takeover/COMPLETE session, glm-5.3-flash)
- Supersede chain honoured: D-065 warm-paper (d5dfa0a) replaced by owner's "MATCH THE THEME OF /news/" -> D-066 (448874d): Titan White canvas + radial washes, editorial glass cards, blue accent.
- Deployed live: media/site/article.v1.css (27,068 B) + rticle.v1.js (2,331 B) + onts/selawik-latin-{400,600,700}-normal.woff2 on R2 (all 200). New mu-plugin saralhelp-article-skin.php: body class sh-art-v2 (content-marker gated) + enqueue + ender_block strip of theme core/post-title, post-featured-image, post-date, post-terms on ported posts -> exactly 1 h1, no double hero. WPCode #29 untouched.
- Renderer: wp/article-template.html rewritten to D structure with new placeholders (POST_TITLE, HERO_HTML, DESK_BYLINE, UPDATED_HTML, TOC_HTML, RELATED_HTML, EXTRA_SECTIONS_HTML, CREDIT_HTML); publish.mjs builds them all + etchRelated (same-category, any-category fallback to >=3) + wpApi exported; new gent/publish/rerender-article.mjs re-renders published posts from their draft JSONs via REST (no republish).
- Re-rendered live posts 1126/1129/1132 (mudslide/luigi/ukraine): 37-41 KB content, 3 related cards each, TOC ids sha-take/sha-s2/sha-s3/sha-faq-h, hero in-article, desk byline "SaralHelp News Bureau". LiteSpeed + both CF zones purged.
- CI root-cause: chatJson's break-regex did not match the DEGRADED memo error text -> memo'd models burned the in-model retry x2 (400 DEGRADED, function id 948fe171). Fixed in i.mjs (DEGRADED now skips same-model retry). Batch 60->20 + dead-model removal already on main via 09f1af5 (AI newsroom lane). Verification run 50551656236 dispatched on 213d335.
- Commit 213d335 (port + rerender + ai.mjs hardening). QA matrix 1440/1024/768/375/320 x light/dark = background subagent ses_d6f73c681ffeQpvAcL25n2NJvt; FINAL board entry lands after it reports. AI newsroom holds news-visuals v5 flip until this FINAL.
- Rollback: delete wp-content/mu-plugins/saralhelp-article-skin.php on milesweb (old styling returns; post_content keeps new markup but is styled by v4 news-visuals + custom_css).

## 2026-12-20 ~16:00 IST - Waste brief posts removed, publish gate added
- Root cause: card_only loop in `agent/generate/run.mjs` wrote `The brief` drafts, and `agent/publish/publish.mjs` published them unchecked; 56 raw wire posts were bypass-inserted. Only 10 full-template posts remained among 117 published.
- Fixed `run.mjs` to only draft `full_article` clusters (no card_only posts / overflow downgrade) and `publish.mjs` to skip card_only + failed `validateArticle`.
- Live: 107 waste posts set to draft (0 failures), 10 full-template posts kept; LiteSpeed + Cloudflare purged; dropped URLs 404, kept 200, REST count 10. Details in D-073.
- Not done: full-article generator quarantine/validator strictness (word-count / UPSC bit edge failures) left as follow-up; no new content fabricated.
## 2026-12-21 - /travel/ chip menu live (D-075)
Live: section-nav.v16.js (WPCode #29) + page 20 content v3 + travel-masthead.v2.js. Travel menu = Train / Flight / Bus / Find Routes / Destinations anchor chips (news-catbar component, red-pill hover) scrolling to 5 matching guide stubs; search catalog matches. News feed intentionally does not mount on /travel/ anymore (no category chip -> empty-state box gone). Verified: 1440/768/375/320 zero overflow, light+dark screenshots shots/travel-menu-*.png, 0 console errors, /news/ regression clean on v16. Commit: see git log D-075.

## 2026-12-21 - /travel/ catbar centred like news (D-076)
travel-masthead.v5.css (page-20-scoped): mirrors the news :has(.sh-region) centre rules (track centred, capsule full 1200, chip pad 0 9px) + scroll-margin for #train/#flight/#bus/#find-routes/#destinations. Verified centred (400/400 gutters) light+dark, Train click lands 132px below top, 0 overflow 1440/375/320, 0 console errors. Host WAF now 444s bare 'Mozilla/5.0' UA - use full Chrome UA in checks.

## 2026-12-21 - /travel/ rail tools console live (D-077)
Owner plan: our glass search UI under Train, results open in a new tab on providers (between=RailMitra, live+PNR=erail.in). Zero backend/AI/keys - no mu-plugin, no proxy. Files: page 20 content (console markup), wp/travel-rail.js -> R2 travel-rail.v2.js, wp/travel-masthead.css -> R2 v6.css. Spike found TrainTrack dead + erail data.aspx locked - deep links are the only zero-hosting path. Verified: tabs+pill, validation errors, correct provider URLs, axe 0, 0 console errors, 0 overflow 320-1440, light+dark. Commit: see git log D-077.

## 2026-12-21 - rail console popup window (D-078)
travel-rail.v3.js: results open in a 620x780 centered popup window (named trvResults, reused, noopener) instead of a new tab. In-page iframe modal impossible - providers send X-Frame-Options: SAMEORIGIN. Phones open a tab (platform). Verified via Playwright call capture. Commit: see git log D-078.

## 2026-12-21 - /travel/ premium rail dashboard (D-079)
Train section = one glass dashboard: station-name autocomplete (9,892 stations, R2 stations.v1.json, exact-code ranking), 3 tabs, popup-window results (between=RailMitra, live+PNR=erail). Flight/Bus/Find Routes/Destinations stubs removed - all menu chips anchor #train. Files: page 20, wp/travel-rail.js (v7 on R2), wp/travel-masthead.css (v7 on R2), wp/section-nav.js (v17 on R2 + snippet). Verified axe 0, 0 console errors, 0 overflow, light+dark. Commit: see git log D-079.

## 2026-12-21 - D-074 live: strict pipeline + Atmospheric Editorial Glass post template
- Live: R2 `article.v12.css` + `article.v6.js`; mu-plugin `saralhelp-article-skin.php` refs css v12 / js v6. Pipeline commit `2aa8b7a`: validator enforces structured `diagram` spec (bans model `svg_diagram_html`), deterministic `renderDiagram` + legacy SVG text-only migration, strict eligibility (full_article + importance >= 60 + >= 900 chars cluster material), card quarantine (no fallback card), provider deadlines, workflow timeouts, unit tests `agent/validate/validate.test.mjs` (7/7 pass).
- Verified live: hero box equals `/news/` masthead plate at 1440/1024/900/768/375/320; single 1080 column; paired TOC/Takeaways equal; desktop compact pills + dropdowns (down/up restore, Esc, outside click); mobile <=900 Contents pill + left drawer (dialog, focus return, scrim, scroll lock, 48px); 0 overflow, 0 console errors, dark OK. Dry-run publish skips invalid drafts before network and renders valid ones with no leftover placeholders.
- Not run live: no new posts published/re-rendered in this pass (local drafts are old-format/draft-only); CI pipeline path (GitHub Actions) not executed here because `gh` is unauthenticated and NIM image/chat endpoints were degraded - the gate is unit-tested and dry-run only.
- Rollback: mu-plugin refs -> article.v11.css + article.v5.js (still on R2); pipeline -> `6788108`.
## 2026-12-21 - /travel/ rail results IN-PAGE (D-080)
mu-plugin saralhelp-rail.php (server-side erail proxy + cache + throttle): between=6h, live=60s. Frontend v8 renders results inside the glass dashboard; popup deep links = automatic fallback; PNR = popup only (no free server source). Verified live data in-page (14 trains BBS-NDLS; 12841 live card), axe 0, 0 console errors. Commit: see git log D-080.

## 2026-12-21 - rail results sheet + fresh search (D-081)
Results moved out of the form (was floating right as a flex item) into their own tinted sheet below: timetable ledger rows, times right tabular, Runs daily labels. Tab re-click = fresh search (fields cleared, focus, results hidden). travel-rail.v9.js + travel-masthead.v9.css live. Commit: see git log D-081.

## 2026-12-21 - rail console polish 2 (D-082)
Glass swap arrow (52px layered glass + Fluent swap glyph), tabs centred (verified gutters), source line accurate (in-page results + PNR popup). travel-masthead.v10.css live. PNR in-page impossible free today (erail/RailMitra probes documented in D-082) - stays popup. Commit: see git log D-082.

## 2026-12-21 - journey date + Uiverse button (D-083)
Between stations: journey date field (default today, min today) filters results by the running-days bitmask - day order VERIFIED Mon-first against erail live pages (12815 1011010 = M,W,T,S). Zero matches -> honest message + Show all trains. Uiverse heavy-warthog-57 sweep-fill button adapted to glass tokens (credit comment kept), applied to all 3 submit buttons, light/dark colours. travel-rail.v11.js + travel-masthead.v11.css live. Commit: see git log D-083.

## 2026-12-21 - live route timeline (D-084)
Live status renders a vertical rail timeline (Arrival|Station|Departure, dots + rail line, done/target states, delay+PF chips) from the proxy's ordered route extraction (erail ls-route lis). mu-plugin + travel-rail.v12.js + travel-masthead.v13.css live. Commit: see git log D-084.

## 2026-12-21 - live status premium redesign (D-085)
Live tab: status hero (delay chip, next-stop chip, animated progress bar, departed line), timeline with moving train marker (pulse), popup link removed; between ledger = flight-style columns with duration on a hairline rail. mu-plugin departed regex handles multi-word stations. travel-rail.v15.js + travel-masthead.v14.css live. Commit: see git log D-085.

## 2026-12-21 - /travel/ helpline widgets (D-086)
Owner-supplied IR Helpline widget (Rail Madad 139 + IVRS, IRCTC 14646/1323, Safety 1512/1098; glass cards, rolling pills, copy toast, mobile carousel) placed in the travel plate; dark-theme overrides added. Old weather/fuel widgets suppressed on /travel/ via a .shw-row guard div (masthead-widgets.js bails). travel-helpline.v1.css/.js on R2 + page 20 markup. Commit: see git log D-086.

## 2026-12-21 - rail dashboard = owner's Fluent 2 Live Train Status design (D-087)
Visual system: trvg- classes on travel-masthead.v15.css (command-deck forms, skeleton shimmer, telemetry + bento + animated rail/radar marker, beacon timeline w/ filter/locate/accordion, between cards w/ Track Live). Renderers in travel-rail.v17.js consume the real proxy (route lis); empty live data falls back to popup. Verified light+dark, 0 console errors, 0 overflow. Commit: see git log D-087.

## 2026-12-22 - article page v15 glass polish live (D-093)
R2 article.v15.css + mu-plugin cssV 15 (JS article.v7.js unchanged). Cards/toc/takeaways/related/upsc now use the glass surface gradient + blur(26px) saturate(1.85) + layered elevation in light and dark; page wash owned by site canvas. Verified live at 1440 light+dark: hero 1120x548 @x160, TOC+takeaways paired 532x322 @x180/x728, 0 overflow, 0 console errors. Rollback: mu-plugin cssV -> 14.

## 2026-12-21 - rail console premium glass pass (D-094)
travel-masthead.v17.css = v16 glass pass (capsule tabs, glass pills/dropdown/cards, red/green glowing nodes, Apple bento) + focus-ring fix (.sh-lg input:focus-visible outranked the console reset; killed with !important reset, focus shown by wrapper underline). Page 20 ref v17, js still travel-rail.v17.js.
++ b/.ai/PROJECT_STATE.md

## 2026-12-22 - /travel/ hero photo live (D-097)
/travel/ plate art = owner-supplied aerial island + aircraft photo (R2 media/site/travel-art.v2.webp, Gemini sparkle watermark removed + ghost-patched). Travel-only light veils replace the news plate's heavy gradients (owner: "gradient is destroying the image"); dark-theme halo via drop-shadow (text-shadow bleeds through background-clip:text). Live: travel-masthead.v23.css, page-20 link v23, commit aad0e56. Verified 1440/375 light+dark, 0 console errors, 0 overflow. Details in .ai/handoffs + COORDINATION.

## 2026-12-22 - Between Stations seat availability chips live (D-098)
/travel/ rail console Between Stations cards now show per-class seat-availability chips (green "3A 122" pills, 0 = red, classes with no data stay silent). Source: erail getTrains.aspx already carries a per-class 11-day availability matrix per train - proxy parses it (mu-plugin saralhelp-rail.php, between cache 2h), frontend maps the picked journey date onto the matrix (travel-rail.v19.js + travel-masthead.v24.css, page-20 links). Verified live BBS->NDLS: 12801 "1A 14 | 2A 32 | 3A 122 | 3E 34", date offset exact, 0 console errors. Commit 78714d5.

## 2026-12-22 - /travel/ Rail Tools console live (D-098)
Live on /travel/ below the train dashboard: 7 zero-API rail tools (refund calculator, booking+Tatkal dates with .ics, berth finder with bay drawing, chart time, 139 SMS builder, WL/quota decoder, TDR eligibility) + official services dock. R2 travel-tools.v1.js + travel-masthead.v25.css (v25 = live v24 bytes + trvt block + QA fix); page 20 carries #rail-tools. All rule values source-verified 2026-12-21 (chart rule corrected to 20:00-prev-day/10h; refund 48/12/4h in force). 37/37 node tests; rendered QA 1440-320 light+dark, axe 0; live verified. Commits c03196b..076dbde. Rollback: page-20 revert + drop 2 R2 refs. Details: D-098 in DECISIONS.md, task reports in .superpowers/sdd/2026-12-21-rail-tools/.

## 2026-12-22 - PNR in-page + coach position live (D-099)
/travel/ PNR Status now renders in-page (no popup): mu-plugin saralhelp-rail.php runs a minimal PHP WebSocket client to erail's SignalR peer hub (~1-2s, IR-sourced, 90s cache, honest errors with popup fallback). Coach position: Live Status shows the engine-first rake strip on the right of the telemetry card; PNR shows the coach strip below the result with the passenger's coach highlighted. travel-rail.v20.js + travel-masthead.v28.css, page-20 links. Commit d240794. Real-PNR success path needs an owner-provided valid PNR for a final visual confirm.

## 2026-12-22 - coach visualizer + shorter schedule (D-100)
/travel/ live status: the coach position is now a horizontal train visualizer (owner's LHB visualizer adapted) spanning the full column between the telemetry and route-schedule plates - dark track bed, type-coloured coach boxes, red WAP-7 engine with headlights, tap a coach for details. PNR: the same train renders horizontally below the result with the passenger's coach pulsing teal. Schedule plate capped at 540px (scrolls inside); the two bloated explainer lines removed. travel-rail.v21.js + travel-masthead.v30.css, page-20 refs. Commit 7b5a223.

## 2026-12-22 - train entrance animation + real shapes (D-101)
The /travel/ coach-position train now looks and moves like a train: sculpted red WAP-7 nose engine with cab/glowing headlights, windowed coaches on bogies rolling on twin rails over a sleeper bed, and the whole train slides in on render (Replay arrival button; reduced-motion safe). Fixed a CSS brace break from the previous splice that had unstyled the page below the train bar. travel-rail.v22.js + travel-masthead.v32.css. Commit c41edd7.

## 2026-12-22 - /travel/ rail tools PREMIUM restyle live (D-098b)
Owner: "premium, Fluent, liquid glass, more visuals, less text, more interactive". Live: travel-tools.v1.css (new page-level asset, loads after travel-masthead) + travel-tools.v4.js + rebuilt #rail-tools section. Icon tile picker (Fluent-family stroke icons), seeded stages: refund figure hero, 3 Tatkal date tiles, berth bay cross-section (aisle + stacks), rail timeline with glowing nodes, SMS message bubble, WL chip decoder + ordinal confirmation ladder, TDR verdict cards (green/red). One disclaimer per panel (footer), fine print in details. v3 is an ORPHAN on R2 (same-URL slip, corrected); v4 is the live JS. Mobile-tap bug (focus scrollIntoView vs pointer) found and fixed live. Verified 1440/375 light+dark live: 0 errors, 0 overflow, taps work. Commit 1869331 pushed.

## 2026-12-22 - console refinement pass (D-102)
/travel/ rail console polished per owner review: human glass notices replace raw red error dumps (no erail/PopUp mentions), live + PNR get the same big centred search pill with the button docked inside, quick-route chips centred, between-card times aligned on a 3-column grid, seat chips de-slopped (dot + hairline). erail removed from all user-visible text. travel-rail.v24.js + travel-masthead.v38.css. Commit 10dbb02.

## 2026-12-22 - mobile console pass + helpline slide row locked (D-103)
/travel/ mobile: "Train"/"Rail tools" headings + "Rules checked" line removed; breathing room between search and quick chips; all mobile controls centred; Track Live = full-width 44px pill; chips get comfortable touch. Helpline widget = iOS-style slide row on all <961px widths (peek card, snap-stop, dots) - stacking overrides removed from travel-hero.css (owner decision, ACKed by the travel-design session, commit b7082ac) and the carousel polished in travel-helpline.v2.css. travel-masthead.v39.css. Commit fbb33a0.

## 2026-12-22 - departures board live (D-104, master directive phase 1)
Between Stations results = dark station-departures board (LED-amber times, amber number plates, seat LEDs, ghost Track Live) in both themes; aurora rainbow borders removed from live/pnr beams (de-slop). travel-rail.v25.js + travel-masthead.v40.css. Commit 777d2e1. Directive phases 2+ (hero refinement, PNR/Live board styling, deeper mobile IA) tracked in COORDINATION.

## 2026-12-22 - Find Routes journey planner live on /travel/ (D-105)
`#find-routes` added before `#train` on page 20 (Find Routes chip -> `#find-routes`). Deterministic Fastest / Most economical / Balanced cards from live OSRM road route + erail train times/fares; flights open as a prefilled Skyscanner deep link and are not ranked. Plan stage animates the real route on a self-hosted Leaflet 1.9.4 + OSM map (train = labelled schematic arc) with a full step itinerary and Before-you-go list. Live assets `find-routes.v4.css`/`.js`, mu-plugin `saralhelp-routes.php` (`/saralhelp/v1/routes/road`, `/routes/fare`). Verified 1440/768/375/320 light+dark, keyboard flow, reduced motion, axe 0 violations in `#find-routes`; commit be7eee0 + follow-up.

## 2026-12-22 - Find Routes now runs on MapLibre + OpenFreeMap + Photon + OSRM (D-106)
`#find-routes` upgraded to MapLibre GL JS 5.9.0 (self-hosted `maplibre.v1.js`/`.css`) with OpenFreeMap `positron`/`dark` vector tiles, Photon address search + reverse geolocation through new same-origin proxies (`/routes/place`, `/routes/reverse`), and OSRM `steps=true` turn-by-turn for road plans (max 120 steps, truncation flag). Leaflet 1.9.4 is retired from the section (assets remain on R2 but unused). Live assets `find-routes.v7.css`/`.js`, page 20 refs bumped, mu-plugin `saralhelp-routes.php` updated. Verified live: search MG Road Pune -> Bhubaneswar, map renders with route + markers, turn list opens (76 turns), train plan renders schematic arc, no console errors, no overflow 1440/375/320, theme switch keeps map. Commit pending.
Polish: turn-by-turn roundabout/end-of-road instructions reworded; live JS `find-routes.v8.js` (page 20 refs bumped). CSS stays v7.
Polish v9: MapLibre fullscreen control added on the plan map. Live assets `find-routes.v9.js` (page 20 ref bumped) + `find-routes.v7.css`. Commit aa2ca93.
v10 polish: turn list no longer repeats the road name already in the instruction. Live JS `find-routes.v10.js` (page 20 ref bumped). Commit f4df0ff.

## 2026-12-22 - animated Indian Railways coach-position visualizer LIVE (D-106)
/travel/ Live Status + PNR coach position now render the owner's animated station visualizer (reference HTML ported exactly: WAP-7 loco / LHB red-blue-grey / Vande Bharat nose sprites, LED guidance boards, right-to-left arrival deceleration, gangway couplers, station stage with catenary/platform/tactile line, YOUR COACH badge, find-my-coach search + quick pills, drag-to-scroll/swipe, details drawer with 23.5 m-per-coach walking distance). All styles scoped in .rail-coach-visualizer (NEW travel-coachviz.v1.css; theme follows html[data-theme]). Engine = window.railCoachViz.render(host,cfg) called from travel-rail.v28.js rakeStrip() (flat strip kept only as load fallback); code normalizer maps ENG/EOG/SL/3A/2A/1A/3E/PC/CC/EC/2S/GEN/VP -> sprite + class facts; Vande Bharat detection = name or C/E codes (first/last units = aerodynamic noses). No-coach-composition trains show a quiet in-page note. ROOT-CAUSE FIX: mu-plugin saralhelp-rail.php rake regex updated - erail now writes <div id='X' class='X'>, the old pattern matched 0 rows so every rake came back empty. Owner directive: nothing on the rail console auto-opens erail/RailMitra popups any more (openResults/popupFallback removed; failures stay in-page notices + manual confirm links). Live: media/site/travel-coachviz.v1.css|js + travel-rail.v28.js (page-20 refs), mu-plugin regex fix. Verified live 12615 (23 coaches) + 12841 (24) at 1440/375/320 light+dark: 0 console errors, 0 overflow, select/search/pills/replay all work; harness fixtures in .ai/qa/coachviz/. NOT verified: real valid PNR success path, axe run, Firefox/Safari.

## 2026-12-22 - Find Routes now includes every India Post office (D-107)
`routes-places.v3.json` adds 153,609 post offices (India Post / data.gov.in, GODL-India) on top of cities + stations, stored as compact `[officeName, pincode, lat, lon]` rows plus a `pins` map. Live assets `find-routes.v11.js` (page 20 ref bumped) + `find-routes.v7.css`. Verified live: `Kukuda B.O` (Sundargarh) -> Bhubaneswar returns road + train + real map; `Kothimir B.O` appears as the top suggestion with district + PIN. Commit b8ac550.
v12 polish: typing a PIN code now matches post offices. Live JS `find-routes.v12.js`. Commit 1b44648.

## 2026-12-22 - /travel/ light canvas = footer tone (D-108, travel-masthead.v42.css)
Owner picked the footer glass islands' composited tone for the page background. Live: media/site/travel-masthead.v42.css (sha256-verified; built from LIVE v40 bytes + one light-only html[data-theme="light"] body.page-id-20 { background-color:#FCFCFF !important } block) + page-20 URL swap v40->v42 (REST). LiteSpeed purged via ssh wp eval-file ls-purge (CDP purge script needs headless Chrome on 9222 - not running); CF purge_all 200. Dark keeps #07121E; all other pages keep #F8F8FF. Verified live: computed body bg light rgb(252,252,255) / dark rgb(7,18,30) settled, 0 console errors, screenshots at 1440 in the shared tab. v41 is RESERVED for the master-directive pass 2 block still sitting undeployed in wp/travel-masthead.css (working copy lines ~1383-1423); the v42 build deliberately excludes it, and the committed working copy keeps it for its owner.

## 2026-12-22 - site-wide light canvas #FCFCFF (liquid-glass.v51.css)
Owner extended D-108 to all pages. Live: media/site/liquid-glass.v51.css (R2 sha256-verified; = v50 bytes with the v20 canvas block recoloured #F8F8FF->#FCFCFF) + snippet #29 post 29 content swapped (v50css ref -> v51css, js ref liquid-glass.v22.js untouched) + WPCode_Snippet(29)->rebuild_cache(). WP-CLI note: wp_update_post on this snippet CPT FAILS ('Content, title, and excerpt are empty', even with wp_slash) - use \->update + clean_post_cache + rebuild_cache (method now proven). LiteSpeed + CF purged. Verified: /, /news/, /travel/ serve v51 (v50 gone), computed body bg light rgb(252,252,255) / dark rgb(7,18,30), 0 console errors each, screenshot at 1440. Repo wp/liquid-glass.css = live v51 bytes; wp/saralhelp-liquid-glass-styles.html is a STALE v12 mirror (left alone).

## 2026-12-22 - header nav centred (liquid-glass.v52.css)
Owner: main menu sat slightly left in the header capsule. Cause: flex space-between with unequal side columns (brand 122 vs actions 334) put the nav 103px off the capsule centreline at 1936px. Fix: >=1151px only, .v1-left/.v1-actions = lex: 1 1 0 (+ actions right-aligned) so the nav lands on the true centreline (verified: delta 103px -> 3px, the 3px is the capsule's asymmetric padding). Live: media/site/liquid-glass.v52.css + snippet #29 swap + rebuild_cache + purges. Below 1151px unchanged by design (tight widths keep the packed layout). Commit this line ships with.

## 2026-12-22 - Passenger tools rebuilt as the enquiry desk (D-108)
Owner: 'reinvent and redesign the Passenger tools section - best looking, international standard'. Live: travel-tools.v8.css + travel-tools.v6.js (page-20 refs) + restructured #rail-tools markup. The loose pill row + flat form is now an enquiry desk: a left tool rail (TOOLS kicker + 7 items with icon tiles, names, one-line descriptions, accent bar + tint on the active tool) and a two-column workbench - inputs in a 300px form column, answers painted on a recessed instrument-stage canvas (s2 plate, hairline, min-height). Stage upgrades: refund = big figure + refund/deduction split bar with legend; Tatkal dates = 3 ticket tiles; berth = bay cross-section hero; chart = 3-node rail; 139 SMS = phone mockup with To-139 header + message bubble; WL = code card + priority ladder; TDR = verdict plate. Official services dock spans full width below the desk (stray mojibake arrow pseudo-element from the old embedded trvt block suppressed). <=1079px the rail becomes a wrapping chip row and the bench stacks. All ids/logic/ARIA preserved (tabs stay role=tablist; 38/38 node tests). Verified live 1440 light+dark all 7 panels + 375 mobile: 0 console errors, 0 overflow. During deploy: 3 protocol slips owned and fixed immediately (same-URL v5.js re-upload corrected to v6.js; a bad sed bumped the JS ref onto the css file - fixed to v6.js; stage/dock nesting repaired via two follow-up page patches). Commits follow; rollback = page-20 refs -> travel-tools.v2.css + v4.js (both still on R2) + revert markup from .ai backups (page20-backup-desk.html).

## 2026-12-22 - /travel/ bus results: the D-109 result anatomy is live (Bus), Train already the reference
Live: `travel-bus.v4.css` + `travel-bus.v9.js` + page-20 `#bus` markup (commit 6d536d5, pushed). Search results are now one grouped card under a summary band (route, `date Â· N buses`, right-aligned `from â‚¹N per seat`); rows are `dep â€”â€”durationâ€”â€” arr(+1)` | operator + squared tags + rating | fare + Seats; "Show more" is a dashed row in the card. Duration and `+1` are computed from the two clock times, tags are AbhiBus's own words with the coach make kept whole. Verified live: only `#bus` visible, 0 overflow at 1440/375/320, 0 page errors, axe WCAG A/AA on `#bus` 0 violations light+dark.
Gap that remains (NOT started, needs its own claim): `#flight` and `#find-routes` still use the old slab - plain `<h2>` + long lede, a 1px border around the whole section, pill buttons instead of the console tab strip, and no grouped result card. They are the next pass. `#train` was already the reference design (dark departures board with real availability chips) and needs no change.
Not mine, still broken on live: the "Destinations" chip in the travel chip bar points at `#train`, and "Official services" links render mojibake (`Ã¢â€ â€”`).

## 2026-12-22 - tools desk polish (owner round 2): header + TOOLS label removed
Owner: remove the circled 'Passenger tools' heading + subtitle and the 'TOOLS' label; make everything top-notch, no AI-like text, better colours. Live: travel-tools.v9.css + restructured markup. The visible heading is gone (sr-only h2 kept so the aria-labelled region survives); TOOLS kicker removed; every stage canvas now carries a plain caption (Refund estimate / Booking windows / Bay layout / Chart schedule / Message to 139 / What the code means / Claim verdict); legacy dashed panel divider reset; dock pills 40px; rail/bench padding rebalanced. Verified 1440 light+dark + 375: 0 console errors, 0 overflow, captions 7/7. Rollback: refs -> travel-tools.v8.css + restore markup from a fresh page20 fetch (backups: %TEMP% page20-backup-desk.html + git history).

## 2026-12-22 - news pages + post template canvas = MSN white (liquid-glass.v53.css)
Owner picked MSN's article background (measured live on msn.com consumption feed: pure white rgb(255,255,255)) for the news page + post template. Live: media/site/liquid-glass.v53.css (appended light-only block: body.page-id-15..19 + body.sh-art-v2 -> #FFFFFF !important) + snippet #29 v52->v53 + rebuild_cache + LiteSpeed/CF purges. Site-wide canvas stays #FCFCFF; dark stays #07121E. Verified: /news/ (page-id-15) light = white, live post /west-bengal-chinakuri-mine-rescue/ (sh-art-v2) light = white + dark navy, /travel/ + home stay #FCFCFF, 0 console errors, 1440 screenshot. Pages 16-19 covered by the same rule (identical body class pattern; page 15 verified rendered).

## 2026-12-22 - tools desk organisation pass (owner round 3)
Owner: make the tools more user-friendly, well-organised, beautiful, no AI slop. Live: travel-tools.v11.css + page-20 markup (sms-actions wrapper). Form is now a compact 2-column field grid (Class/Status + Fare/Hours side by side; fieldsets + SMS actions span full rows; <=640px single column) - the runaway field height and dead column are gone (form 262px = stage 262px, stretch-aligned). Inputs 44px/radius 10, dock 40px pills, stage height matches the form. SMS panel: Ask-139 pills, full-width PNR input, Send+Copy side by side, phone mockup on the canvas. Verified live 1440 light+dark + 375: 0 console errors, 0 overflow. Rollback: refs -> travel-tools.v10.css.

## 2026-12-22 - /travel/ flight desk rebuilt as a finder (train/bus design system)
Owner: "same setup as the train and bus finder, delete whatever is under the Flight tab, use the design system of train and bus". Live: media/site/travel-flights.v5.css + travel-flights.v6.js + page-20 #flight markup/refs. Old status/airports/route/rights/baggage/layover/jet-lag panels deleted. The desk is one console: shared .trvg-form row (From/To airport combobox on real OpenFlights data, swap, date, submit), quick-route chips, Passengers/Cabin, then a ledger of a summary band (codes, date, pax, cabin, great-circle km, clock difference, estimated nonstop time) and three booking-site rows (Google Flights, Kayak, Cleartrip) that are verified deep links. No fare is quoted because no wrappable flight source exists (probes in COORDINATION.md). Bridge vars --trvr-* are now declared on #flight (desk-row used to read them off the removed .flt-console). Verified: ?fltTest=1 passes, axe A/AA 0 violations light+dark at 1440 and 375, 0 overflow 1440/768/375/320, one-chip-one-desk intact, 0 console errors.

## 2026-12-22 - /travel/ #rail-tools rebuilt as a search-first timetable desk (v20)
Owner: "looks pathetic, complete overhaul" + carry the coach visualizer in. Live: media/site/travel-tools.v20.css + travel-tools.v7.js + replaced page-20 #rail-tools markup. Left icon rail + bench deleted: tab strip on a hairline (amber underline) -> plain prompt line -> one input row -> full-width answer board with a right-hand "Rules & sources" aside (>=900px) -> services dock. Berth bay drawn as a coach cutaway, chart timeline as a rail with stops; phones switch the timeline upright. Palette D-109 (single signal-amber accent). Legacy trvt/trv-go rules neutralised. Verified: 1440 light+dark, 768, 375, 320 - 0 console errors, 0 overflow; keyboard tabs; axe 0 violations (7 tabs x 2 themes); 38 logic tests green. Rollback: refs -> travel-tools.v11.css + v6.js, markup from page20-backup-railtools-v11.html.

## 2026-12-22 - /travel/ rail tools round 2: centred capsule tab bar (v24)
Owner: "make these centered, must look like [Between Stations bar], integrate the official-services chips here only". Live: travel-tools.v24.css. Tabs are now one centred capsule with a filled teal active pill (same tokens as the station console above), plain muted labels otherwise; services chips are a centred line inside the desk under the answer board. Icons drop below 560px so the strip stays three short rows. Verified 1440/768/375/320 (0 overflow, axe clean both themes, 0 console errors). Rollback: ref -> travel-tools.v20.css.

## 2026-12-22 - /travel/ #find-routes flight leg: live fare, indicative fallback, estimate last
Owner: "here it should show the available flights with time and data, make proper arrangements" (+ Travelpayouts as Tier-2). Live: mu-plugins/saralhelp-flights.php (new `/flights/lookup` route), media/site/find-routes.v19.js + find-routes.v14.css, travel-flights.v7.js (prefill), page-20 copy. The Flight tile is no longer a Skyscanner link: the client computes great-circle km from the dataset airports, and GET /wp-json/saralhelp/v1/flights/lookup?from&to&date&pax&km answers the cheapest fare the server can prove - Tier 1 Google Flights SSR (live, with depart/arrive/duration/stops/price x pax), Tier 2 Travelpayouts aviasales/v3/prices_for_dates (badge "Indicative fare", token server-side only), Tier 3 great-circle estimate + a pre-filled View Flights button (/travel/?fltFrom..&fltTo..&fltDate..&fltPax..#flight, read by travel-flights.v7.js). Under 400 km nothing is looked up. 20-min transient per origin-dest-date-pax (2 min when only an estimate came back). Verified live: DEL->BOM 2 pax = IndiGo 5:00 AM -> 7:25 AM 145 min nonstop Rs 13,102 total (Google Flights); BLR->DEL = Air India Express 1 stop Rs 10,562 each; BOM->PNQ 124 km = estimate only + View Flights -> desk pre-filled (DEL/BOM, 2 adults, 28 Dec) ; overnight nextDay renders `+1`; bad token returns null in 228 ms and falls through; bad route/date 400; token never in the response. Not verified: Tier 2 with a real token (no account exists yet - define TRAVELPAYOUTS_API_TOKEN in wp-config). Rollback: page-20 ref -> find-routes.v16.js + v13.css, remove the lookup route, git revert.

## 2026-12-22 - /travel/ official services proxied via /go/ (gateway)
Owner asked for the four service links to be "proxied and used here". Live: new mu-plugin saralhelp-go.php -> /go/syscan|railmadad|ecatering|retiring-room return 302 to the official IRCTC/Indian Railways URLs (noindex, no-store, allowlist only, 404 otherwise; robots.txt Disallow /go/). Page-20 hrefs (dock + masthead RailMadad icon) now use /go/. Verified: curl 302s with correct Location, unknown slug 404, real click through to both RailMadad and eCatering, 0 direct external hrefs left on the page. A true content proxy was ruled out with the owner (IRCTC login walls + X-Frame-Options + impersonation risk).

## 2026-12-22 - /travel/ #flight desk shows the live board (v6 css + v8 js)
The desk no longer stops at three booking links: it fetches /wp-json/saralhelp/v1/flights for the route+date and lists every flight Google Flights returns (dep -> arr, +1, airline, stops, duration, fare per adult, "fare not shown" where none was quoted), with the cheapest in the summary band. Errors degrade to the estimate + links. Verified 1440/375 with 9 rows for BBI->BOM 23 Dec. Rollback: page-20 refs -> travel-flights.v5.css + v7.js (markup keeps the two extra hooks harmlessly).

## 2026-12-22 - /travel/ #flight desk turns into a departure board (v13 css + v9 js)
Owner asked to remove the three booking-site rows and make the desk look "premium like top sites". The booking rows (SITES, siteRow(), [data-shf-rows], .sfl-fine) are deleted from CSS/HTML/JS; the desk now shows only the live Google Flights board. Restyle: one opaque surface, Inter variable latin (self-hosted, R2 media/site/fonts/inter-latin-var.woff2) with tabular figures, ticket header (route + date note | cheapest fare + CHEAPEST, PER ADULT), board head (count | source, checked time, "fares per adult"), column legend, hairline rows with the cheapest flagged, three skeleton rows while loading, "Fare board unavailable" on failure. Verified live BBI->BOM 23 Dec: 9 rows, cheapest Rs 13,625, 0 overflow at 1440/768/375/320, dark mode parity, contrast AA measured in both themes (lowest 4.89:1 on the head source line), screenshots .ai/qa/flight-premium-*.png. Rollback: page-20 refs -> travel-flights.v6.css + v8.js.
## 2026-12-22 - /travel/ #flight rows carry airline designator tiles (v14 css + v10 js)
Owner asked for airline logos; IndiGo/Air India/SpiceJet logo files are non-free (en-wiki fair use; India has no fair-use doctrine), so rows show the IATA designator in a 26x18 tile (6E, AI, IX, QP, SG, UK, 9I, I5) and codeshares get one tile per carrier - the name text is unchanged. Unknown carriers get no tile. Verified live BBI->BOM 23 Dec: 10 tiles over 9 rows (IX+AI on the codeshare), 0 overflow at 1440/375/320, dark parity, tile contrast 9.52:1 light / 10.33:1 dark, screenshots .ai/qa/flight-marks-*.png. Rollback: page-20 refs -> travel-flights.v13.css + v9.js.