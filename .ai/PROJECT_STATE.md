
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
## 2026-12-22 - /travel/ #find-routes is now a door-to-door orchestrator (v20/v21 js + v15 css)
#find-routes no longer ranks one mode at a time: it asks the three desks own sources (rail /rail/between + /routes/fare, /flights/lookup, AbhiBus MCP search_buses, OSRM first/last mile) and builds four plan types - Rail + first/last mile, Bus + first/last mile, Cab -> Flight -> Cab, Wholly by car with a night halt past 10 h - then ranks them seats-first and renders one card per plan with per-leg handoff buttons (View all trains / View all buses / View flights, all prefilled) and a map that draws one line per leg (solid OSRM road, dashed rail/bus chord, arc flight). Hubs come from the existing routes-places.v3.json only. Live: media/site/find-routes.v21.js + find-routes.v15.css, page-20 refs bumped, LiteSpeed + CF purged. Verified live Pune -> Mumbai (rail/bus/road) and Pune -> Bhubaneswar (rail/flight/road): 0 console errors, all three handoffs land with inputs prefilled, map light+dark draws solid cab legs + dashed flight arc, night halt reads Raipur 21.208, 81.222, 0 overflow at 320/375/768/1440, badge contrast AA both themes, 16/16 self-checks (.ai/qa/find-routes-orchestrator.test.mjs). Commits fcf01a9 + 9ab2772. Decision: D-114. NOT verified: a date where rail returns confirmed seats (the confirmed-seat badge path), AbhiBus failure copy seen live, Firefox/Safari.

## 2026-12-22 - /travel/ #flight rows show real airline logos (v15 css + v12 js)
Owner supplied the airlines' own logo files, which supersedes D-113's no-artwork stance: IndiGo, Air India, Air India Express, Akasa Air and SpiceJet now render as 22px logo tiles in the board rows, from 64px PNGs re-encoded and hosted on R2 (media/site/airlines/, 1.1-6.0 KB each). Codeshares get one tile per carrier; Vistara/Alliance Air/AirAsia India fall back to the IATA tile; unknown carriers get nothing. IndiaOne Air not wired (their file is a photo). Verified live DEL->BOM 27 Dec: 40 rows, 40 marks, none broken, 0 overflow at 1440/375/320, dark parity, screenshots .ai/qa/flight-logos-*.png. Rollback: page-20 refs -> travel-flights.v14.css + v11.js.
## 2026-12-22 ~19:30 - Travel desks all on one skin
- /travel/ Find Routes desk re-skinned to the Train/Flight/Bus dress code: live `find-routes.v16.css` (CSS-only, JS untouched).
- /travel/ Flight quick-route chips fixed (were bare text): live `travel-flights.v16.css`.
- Verified live at 1440 / 375 / 320 / dark: 0 horizontal overflow, 40 flight rows with logos intact, Find Routes returns 4 ranked plans for DEL->BOM. Screenshots in `.ai/qa/fr-live-*.png` and `.ai/qa/flight-final-1440.png`.
- Open, not fixed: the Find Routes desk can render a `Something went wrong while finding routes.` panel even when a plan succeeds (a rail/flight leg fails while the road leg still renders). Pre-existing, needs a JS session.
## 2026-12-22 - /finance/ masthead restored + finance menu live
Masthead + widgets row restored on page 17; below it only the finance menu (`finance-menu.v1.css/js`): Overview (no sub-pills) + Banking / Markets / Mutual Funds / Tax / Project Reports, each with 4 compact sub-pills in its view header. Section-nav v29 suppresses the news category bar on /finance/ only. Details in COORDINATION.md.

## 2026-12-22 - /schemes/ Government Schemes portal menu live (D-116, Phase 2)
Live on /schemes/ (page 18): the masthead block kept byte-identical + new schemes-menu.v1.css/.v1.js on R2 (page-18 block appended). 5 tabs (Scheme Finder default / Central Schemes / State Schemes / By Beneficiary / Apply & Track) x 4 sub-pills, hash routing #tab/sub, deep links, keyboard nav. section-nav v30 (snippet #29) suppresses the news catbar on /schemes/ (feed self-suppresses; arc removed by feed's own cleanup - same pattern as /finance/). Verified live: 0 overflow 1440-320, 0 console errors, light+dark parity, Back/Forward + Arrow/Home/End + deep-link #apply-track/status-dbt all correct; /news/ /travel/ regression clean; /finance/ + /local/ show pre-existing states (finance menu markup currently absent from page 17 - NOT from v30, flagged in COORDINATION). Placeholder panels honest, no fabricated scheme data. Files: wp/schemes-menu.{html,css,js}, wp/section-nav.js (v30), wp/saralhelp-schemes-masthead.html (mirror), backup .ai/backups/2026-12-22-schemes-menu/page18-before.html. Rollback per D-116. NEXT: Phase 3 (JSON data + Scheme Finder wizard), Phase 4 (views + /finance cross-links to #project-reports/pmegp|mudra-dpr).

## 2026-12-22 ~20:40 - Find Routes results + map pass (live)
- find-routes.v17.css + find-routes.v23.js: rail/bus arcs instead of ruler lines, labelled From/To pins, Positron light base map, nearby filters docked under the map, conditional legend, 4 ranked cards in one row at 1440, fitBounds padding tightened, and the search catch now logs and never wipes rendered plans.
- Verified live: 4 plans one row at 1440, pins "From - Delhi" / "To - Mumbai", road plan draws OSRM geometry (1,330.1 km), 0 horizontal overflow at 1440/768/375/320, dark map and chips strip checked.
- Note: a clean https://saralhelp.com/travel/ still needs a LiteSpeed purge after page-20 ref changes - Cloudflare alone left browsers on the old JS. Both purges now run on every deploy of this desk.
## 2026-12-22 - Schemes portal Phase 1 (datasets + Aurora design system) committed (106f16b)
- Datasets (repo data/schemes/ = R2 media/data/schemes/*.v1.json): central-schemes (36 flagship, full schema incl. benefitValueAnnual, helpline where officially published), state-schemes (36, Odisha pinned first with SUBHADRA/CM-KISAN/Samrudha Krushak/GJAY/Kanya Bibaha 60k/Krushi Vidya Nidhi/Janajati Jeevika/Shree Anna; all 4 regions), official-portals (12 .gov.in). Deep links verified against finance-menu: /finance/#project-reports/pmegp-dpr and mudra-dpr (Vishwakarma -> mudra-dpr per owner brief).
- Design system: wp/aurora-schemes.css -> R2 aurora-schemes.v1.css (.sx namespace, owner's Light/Dark token values, prism strip, match ring, snap carousels, blur drawer, DBT flow, stacker bar, timeline, checklist, portal rows, sx-rise 320ms cubic-bezier(0.16,1,0.3,1), reduced-motion guard). wp/gov-badge.js -> R2 gov-badge.v1.js (GovBadge.html/mount: Google s2 favicon + initials-squircle fallback, no AI images).
- URL verification: all 84 officialUrls checked (56 direct 200/403, 28 TLS-blocked but DNS-resolved -> all domains exist; NIC sites commonly block non-browser TLS). JSON validated: parse OK, schema complete, counts match headers (36/36/12).
- NOTE: R2 route only serves media/* keys - data JSONs must live under media/data/... (first upload to data/... returned 404; re-uploaded).
- Page 18 NOT touched this phase; masthead + pill bar + sub-pills untouched. NEXT: Phase 2 = Studio 1 (Scheme Finder: Quick Match wizard + Benefit Stacker, By Ministry carousel, Subsidy & Loans estimator + DPR deep links, New Launches) wired into sm-panel content; will need page-18 block update (schemes-menu block links + panel markup) and possibly a schemes-menu.js touch only if sub-pill content routing needs hooks (default: separate schemes-studio.js listening to hashchange).

## 2026-12-22 - Aurora Banking Phases 2-5 live
/finance/ Banking sub-pills now mount four dashboards below the menu (Loans & EMI, FD & RD Rates, Credit Cards, Bank Directory) with engines (EMI/deposit), Chart.js charts, 3D cards, optimizers, drawers/modals, live IFSC lookup and CSV/PDF export. Assets: aurora-banking.v2.css + 10 JS modules v1-v4 + data JSONs on R2. Axe 0 violations all views; 0 overflow 1440/375; dark OK. See COORDINATION.md.

## 2026-12-22 - Schemes portal Phase 2 (Scheme Finder studio) live (a5e1992)
- LIVE ASSETS: schemes-menu.v2.js (adds sm:navigate dispatch, no logic change), schemes-studio.v6.js, aurora-schemes.v2.css (+ a.sx-btn no-underline), gov-badge.v2.js (monogram-first squircle, silent favicon upgrade only for 33 verified self-hosted domains on R2 media/data/favicons/<domain>.png; FAVICON_ALLOW list baked in - extend after uploading a new icon). Page 18 loads all 4 (v2 css + 3 js) - verified no stale refs.
- Studio mounts strictly inside .sm-panel; renders on sm:navigate/hashchange; wizard state persists across tab switches. Views: quick-match (5-field wizard, prism: matched count / annual cash / max loan access; rings only shown once a category pill is picked - otherwise all 75% noise), by-ministry (24-ministry snap carousel + per-ministry grids), subsidy-loans (PMEGP estimator: published margin-money 15/25/25/35% + own 10/5% - verified maths; DPR deep links to /finance/#project-reports/pmegp-dpr), new-launches (20 schemes: carousel + timeline).
- Quality gate: 0 console errors; no overflow 1440/768/375/320; wizard 2->1 col; drawer fits 375 (focus moves in, Esc closes, focus trap); dark tokens verified; estimator maths verified (10L rural general = 25%/10%; 25L urban special = 25%/5%); deep-link #scheme-finder/subsidy-loans renders estimator; /news/ + /travel/ regression clean. Screenshots in .ai/review/schemes-*.png.
- Bugs found+fixed during gate: pager cards missing handler wiring; drawer close btn wiped by openDrawer innerHTML; zero-relevance schemes shown (now filtered); all-75% rings hidden until pills picked.
- NEXT: Phase 3 = Central Schemes + State/Odisha studios (dataset-driven grids in same file, version bump studio v6->v7), then Phase 4 = By Beneficiary + Apply & Track. Owner pre-approved full build ("take full control").

## 2026-12-22 - Schemes portal COMPLETE (Phases 2-4) (8604829)
- ALL FOUR STUDIOS LIVE on /schemes/ (page 18): Scheme Finder (quick-match wizard w/ prism + rings, by-ministry carousel, PMEGP estimator w/ DPR links, new-launches), Central Schemes (4 themed collections: 5+8+11+12=36, Women/Youth/Social folded by id), State Schemes (odisha 8 pinned + north-central 10 + west-south 13 + east-northeast 5, stat strips), By Beneficiary (women-child 35, students-youth 14, farmers-workers 18, seniors-scst-obc 20), Apply & Track (6-item doc checklist w/ progress, interactive 4-step DBT chain + PFMS/UMANG + fraud warning, 12 official portal rows w/ GovBadge, CSC & offline help w/ verified locator.csccloud.in + published helpdesk 011 4975 4975).
- Live asset set: schemes-menu.v1.css + aurora-schemes.v3.css + schemes-menu.v2.js + gov-badge.v2.js + schemes-studio.v8.js. FAVICON_ALLOW in gov-badge.js covers 33 self-hosted icons (R2 media/data/favicons/). Wizard/checklist state stays in-session only.
- Gate evidence: 0 console errors across full 20-view sweep; no overflow at 1440/768/375/320; drawer fits 375 w/ focus trap; estimator maths match published PMEGP norms; deep-links render correct views; /news/ + /travel/ regression clean; dark mode verified. Screenshots .ai/review/schemes-*.png.
- Phase 4 quality gate notes: DBT step text was inline -> fixed via aurora v3 (display:block on .sx-dbt-name/.sx-dbt-desc). by-beneficiary 'women-child' matches 35/72 schemes (broad token set) - by design, note included in view.
- REMAINING (not blocking): 23 domains have no self-hosted favicon (monogram shows; add icons opportunistically by uploading media/data/favicons/<domain>.png + adding to FAVICON_ALLOW). /finance/ page 17 pre-existing anomaly (plain news replica) NOT caused by this work - separate session should investigate.

## 2026-12-22 ~21:55 - Find Routes: map camera fixed + premium plan layout (live)
- Live: find-routes.v29.css + find-routes.v35.js (page 20 refs bumped, LiteSpeed + CF purged).
- ROOT CAUSE found: MapLibre clamps fitBounds to the map's maxBounds and ours was India-only (68..98 / 6..38), so every search kept the default all-India camera and the route ran off the top edge. maxBounds widened to 62..103 / 2..42 (D-117), fit deferred one frame after map.resize(), refit on map resize.
- fitBounds padding derived from the canvas size; route casing white on light / near-black on dark; road 5px #0B5FFF, rail 4px dashed #0F766E; endpoint labels are two-line FROM/TO callout cards above/below the pin.
- OSM attribution collapsed to the (i) chip (it covered the destination callout); >=1080px the plan is map + right-hand itinerary column; ALL MODES now 2-up; results meta line balanced; road sub-line no longer repeats the per-person fare at 1 traveller.
- Verified live (Delhi -> Mumbai, 4 plans): route framed at 1440/768/375/320, 0 horizontal overflow on all four, 0 console errors, dark theme checked. Screenshots .ai/qa/fr15-*.png .. fr20-*.png.
- Rollback: page-20 refs -> find-routes.v19.css + find-routes.v23.js.
## 2026-12-22 - Guide pop-up redesigned as Fluent 2 centered dialog (3c8f6e9)
- Owner feedback: drawer was "pathetic". Two real defects found: (1) design tokens never applied - .sx-drawer is appended to document.body, outside .sx scope, so var(--sx-card/--sx-line/--sx-ink) were undefined (translucent ghost dialog; existed since Phase 2); (2) closed backdrop kept covering the page (opacity:0 but no visibility gate) swallowing every click until reload.
- Fix: tokens scoped to .sx + .sx-drawer-backdrop + .sx-drawer (+ dark variants); opaque dialog surface token --sx-dialog (#FFF light / #17202E dark); Fluent 2 dialog per skill: centered inset-0 margin-auto card min(560px, 100vw-32px), max-height 680/100dvh-48, borderRadiusLarge 8px, shadow28 (0 32px 64px rgba(0,0,0,.24) + 0 2px 21px rgba(0,0,0,.18); heavier dark), scrim rgba(9,13,22,.42) with backdrop-filter blur(14px) saturate(130%), decelerate cubic-bezier(.1,.9,.2,1) 200/280ms fade+rise+scale(.98), visibility+pointer-events gated when closed, prefers-reduced-motion kills transitions, Fluent subtle close button (transparent, 4px radius, hover fill), thin scrollbar, aria-labelledby=sx-drawer-title, title bumped to 20px.
- Verified live (0 console errors): centered exactly at 1440 + 375; scrim blur computed; bg rgb(255,255,255)/rgb(23,32,46); Esc + close + backdrop click; focus trap + focus-visible ring; real-mouse click re-opens after close (old bug gone); body scroll restored; fits 375 (351x780); screenshots .ai/review/schemes-dialog-fluent-{1440,dark,375}.png.
- Live asset set after this change: schemes-menu.v1.css + aurora-schemes.v5.css + schemes-menu.v2.js + gov-badge.v2.js + schemes-studio.v9.js (page 18 bumped accordingly).

## 2026-12-22 - Finance studios all five live + periodic refresh
Credit Cards now uses real product artwork for 49 real cards across 25 issuers (search + NBFC/PSB co-brand coverage); Markets/Mutual Funds/Tax/Project Reports dashboards all live below their sub-pills; live Yahoo/AMFI snapshot and NVIDIA NIM daily brief refresh every 30 min via .github/workflows/finance-refresh.yml. Axe 0 violations all subviews, 0 overflow 1440/375/320.

## 2026-12-22 - Master-spec feature wave on /schemes/ (8adbb38)
- Owner supplied Downloads/saralhelp-schemes-master-prompt.md ("execute", full autonomy). Implemented every phase item that adds new value INSIDE the verified vanilla/WordPress architecture; did NOT rewrite to React/Next (would discard live verified site), did NOT build GitHub-Actions LLM cron / Cloudflare Worker / jsDelivr (owner updates data by hand; LLM-written scheme data = fabrication risk). Spec features largely duplicate the already-built Phases 1-4 (wizard, ministry carousel, PMEGP estimator, timeline, beneficiary hubs, DBT flow, portals, CSC).
- NEW, live and verified: command palette (Ctrl/Cmd+K + floating Search FAB bottom-right; searches 72 schemes + 12 portals; Saved pinned first; arrows/Enter/Esc; opens scheme drawer or portal in new tab), compare (x/3: card buttons + floating glass bar + 3-col glass modal, highest annual figure outlined; drawer-modals layered z: cmp 88/89 below drawer 90/91, palette 94/95, toast 96), persistent bookmarks (localStorage sx-bookmarks, star buttons on cards + drawer, toast feedback), persistent document checklist (sx-checklist) with 1-click jsPDF export (self-hosted media/site/jspdf.umd.min.v1.js, lazy script tag on click; PDF = checklist + saved schemes + official URLs + footer disclaimer; print fallback toast), benefit-mix donut (3 honest buckets: annual cash DBT / loan-subsidy / covers-one-time-services) under the Quick Match prism, 3D flagship fan carousel in New Launches (5 biggest launches by headline value; pivot below card so rotation arcs sideways; centre card opens guide; arrow flips; replaced the redundant featured carousel; full 20-scheme timeline kept), FAQPage JSON-LD (5 Q&As; answers ARE dataset benefitHeadline lines + official URLs - nothing authored).
- Bug found in build: palette keydown was registered inside ensurePalette (chicken-and-egg) so Ctrl+K was dead until FAB click; moved to registerPaletteKeys() at IIFE boot.
- Gate: full 20-view sweep OK, tool rows on all card grids, 0 console errors, no overflow 1440/375/320, PDF download verified in Playwright (saralhelp-schemes-checklist.pdf), bookmark+checklist persistence verified across reloads, dark tokens apply to all new surfaces (token scope extended to .sx-toast/.sx-cmp-bar/.sx-kbd-fab). Screenshots .ai/review/schemes-{palette,fan,cmp}-*.png.
- Version chain this session: studio v9->v10->v11(palette key fix)->v12(fan pivot); aurora v5->v6->v7(fan pivot). NOTE: live aurora v7 file's internal header comment still says v6 (one-line cosmetic mismatch, harmless; next bump fixes).

## 2026-12-22 - Guides tab + update automation (4cedf45)
- Owner asked for: full update automation, more features/tools, and a new Guides tab explaining schemes visually.
- GUIDES (6th tab, owner-requested so nav-freeze superseded): buildGuideDbt (5-node animated DBT chain with cycling active/done states + PFMS/UIDAI cards + real PM-KISAN example), buildGuideLoans (scheme picker + slider draws govt/bank/own split bar; PMEGP area+category pills; MUDRA/Surya/Vishwakarma modes; published-rules card), buildGuideGates (6 eligibility gates as pills; each panel derives REAL thresholds from the dataset at runtime - state counts, age bands, income caps), buildGuideJourney (all-72-scheme picker; badge, benefit prism, eligibility chips, numbered apply steps with staggered animation, doc chips, helpline, portal CTA). Every figure = dataset line or published rule; nothing authored.
- BUGS FOUND+FIXED: (1) menu v2 TABS array lacked guides -> tab click fell back to scheme-finder and sub-pills had no handlers; menu v3 adds 'guides'. (2) my page-18 insertion consumed apply-track closing </section> (anchor replaced, not extended) -> guides nested inside hidden apply-track view; fixed by re-inserting the missing tag; verified 6 sibling views, 8/8 balanced sections. (3) CSS content:"\\2192" double-escape rendered literal \2192 in flow arrows; fixed to single escape in aurora v9.
- VERSION CHAIN: menu v2->v3, studio v12->v13->v14 (guides dispatch in route()), aurora v7->v8->v9. Live set now: schemes-menu.v3.js + aurora-schemes.v9.css + schemes-menu.v2.css + gov-badge.v2.js + schemes-studio.v14.js + jspdf.umd.min.v1.js.
- AUTOMATION: proposal-only weekly pipeline (see COORDINATION). Owner TODO: add NVIDIA_APIKEY secret in GitHub repo settings; first Monday run (or manual workflow_dispatch) produces the first data-review PR.
- NOT built (named): React rewrite, per-scheme video/audio guides, comparative ministry bar graphs - pending owner signal.

- 2026-12-22 auto-rates: autonomous EXTRACTIVE loan-rate pipeline live (commit 4f9bc22). NIM extracts only verbatim-present figures from RBI + 4 lender pages, validators enforce clamps/corridor/delta guards; R2 banks-master.v1.json feeds finance-model.v2 applyRates; dash-loans.v5 tags auto-verified rows + market-min scheme cards. Cron: update-loan-rates.yml weekly Mon 03:00 UTC. Live-verified (7.50% home from, stance Neutral, 0 overflow).

- 2026-12-22 FD/RD studio v2 (commit 81e087f): Banking #2 master spec executed as gap-fill. Live: deposit-engine.v2.js (194A 50k/1L + postTax + ladder), dash-fd.v2.js (slab pills, laddering 3/5, FAQ+JSON-LD verbatim, compare PDF), page-17 refs bumped, banks-master.v1.json now carries auto-verified SBI FD rates (6.50/6.65/6.05) via new deterministic parseDepositRates in the weekly pipeline. Playwright QA 25/25 pass (/schema verbatim match, interactions, overflow 320-1440, console clean). Deviations vs spec: DICGC kept at real Rs 5L; spec 194A numbers corrected to Budget-2025 values; no React port.
- 2026-12-22 Cards studio v5 (this session): Banking #3 master spec gap-fill on 49-card studio. All 5 studios now FAQ+JSON-LD equipped (loans, fd, cards have both; cards adds CreditCard ItemList). Fee math across studios now consistent: FD/TDS post-tax slabs, cards GST+waivers. No card-fee cron (extractive-only guardrail) - card fees renormalized only by future data-file edits. QA 28/28 pass.
- 2026-12-22 Bank directory v2 (this session): Banking #4 master-spec gap-fill. Directory now FAQ+JSON-LD equipped like loans/fd/cards; state filter + drawer handoffs (IFSC prefix, cards cross-link from real issuer data, PDF dossier). Leadership/metrics/business-mix enrichment permanently deferred unless a verified extractive source appears - do not fabricate. QA 27/27 pass.

## 2026-12-22 - Civic Ledger redesign of /schemes/ (aurora v10 + schemes-menu v2) - DONE
- Owner directive: full page redesign (look/function/animation/components/fonts/arrangement), references Umang/DigiLocker/Apple/Zomato/MSN. Direction recorded in .ai/DECISIONS.md (D-schemes-redesign): flat data-first 'Civic Ledger' - paper canvas, hairline borders, saffron interactive accent, serif benefit figures, no glows/glass/gradients/pills.
- Implementation: CSS-only (wp/aurora-schemes.css v9->v10 rewrite, wp/schemes-menu.css v1->v2 token retune of sub-pills only; capsule bar untouched - site-wide language). All class names + JS inline var names preserved -> schemes-studio.js stays v14, zero JS changes, zero data/schema changes.
- Deploy: R2 v10/v2 (immutable keys), page-18 REST URL swap (byte-guard: content identical outside the 2 URLs, masthead v12 kept), LiteSpeed purge_all + CF purge (3 URLs). Verified live: refs v10+v2 only, computed styles confirm (transparent benefit, saffron filters 6px, 10px cards, no backdrop blur), guides + palette functional, 375 overflow 0, only pre-existing open-meteo 503 console error.
- Screenshots: .ai/review/redesign-01..10*.png (preview sweep), live-v10-desktop/mobile.png. Scratch preview keys on R2: preview-schemes-v10.css, preview-schemes-menu-v2.css (unreferenced, disposable).
- 2026-12-22 Tax studio v4 (this session): Tax #1 master-spec gap-fill. Surcharge+MR and age slabs now in the shared rules-v2-engine; GST tool shows post-Sept-2025 slabs. Tax data corrections must ship as new versioned R2 keys (tax-fy-2026-27.v2.json pattern) - RULES_URL lives in dash-tax.js v4. Doc-vault PDF/CSV parsing permanently deferred unless a robust path exists - manual entry only. QA 29/29 pass.
- 2026-12-22 Tax studio v6 (same session): Tax #2 form-16 workbench complete on the v4 engine (surcharge/MR/age slabs shared by all subs). dash-tax.js now v6; JS duplicate-declaration hazard noted - when replacing a named function inside the IIFE, delete the old definition in the same edit. Rules corrections still go through versioned R2 keys.
## 2026-12-22 Tax #3 gst-tools session (commit 3f3015b, live dash-tax.v8.js)
- #tax/gst-tools sub rebuilt: 10-tool GST 2.0 suite behind internal tool pills (calc+GSTIN mod-36 validator, A4 invoice builder + jsPDF, 43-code curated HSN/SAC finder, composition comparator, e-way/e-invoice checker, Rule 88A set-off incl. CGST/SGST->IGST cross, GSTR-2B JSON vs CSV books reconciler (browser-only), late fee + sec 50, 17(5)+Rule 42, RCM matrix + FY26-27 .ics calendar). SoftwareApplication+FAQPage JSON-LD.
- v7 intermediate had invoice header/POS fields not re-rendering preview (caught by QA) -> fixed, shipped as v8 per same-URL rule. Backup page17-gst-v8-bump-backup.html.
- QA 70/70 (Playwright 1440/768/375/320 light+dark, console clean). Deviations: 43 curated HSN codes not 120+, no Dataset JSON-LD, Chart.js not ECharts, no NVIDIA cron.
- Next: await EXECUTE (likely Tax #4 Salary & Gains) - dash-tax v8 is current, take v9.

- 2026-12-22 /travel/ masthead redesigned ("First light on the line"): new CSS lane travel-masthead-hero.v3.css + art travel-horizon.v1.webp + rewritten page-20 masthead block (source wp/travel-masthead.hero.html). Live and QA'd at 1440/768/375/320 light + 1440 dark: 0 overflow, 0 console errors, search lift/suggestions, tel: links, IVRS toast, carousel dots all verified.
## 2026-12-22 Tax #4 salary-gains session (commit 04b4612, live dash-tax.v11.js)
- #tax/salary-gains rebuilt from 3-block stub to 8-tool suite behind internal tool pills (CTC decoder + PDF, offer comparator, Rule 279 8-city HRA optimizer, gratuity 20L/leave 25L exit pay, 112A harvester, property grandfathering 12.5% vs 20% with CII table + sec 54/54EC, ESOP/RSU 2-stage, asset tax matrix + SVG timeline). WebApplication+FAQPage JSON-LD.
- Statutory facts verified: Rule 279 (Income-tax Rules 2026) 8-city 50% HRA from FY 2026-27; CII 384 Notif 85/2026; sec 112 grandfathering pre-23-Jul-2024; 111A 20% / 112A 12.5% above 1.25L; 54 10Cr / 54EC 50L caps; ESOP 2-stage, listed 12m / unlisted 24m.
- Version chain v9 (offer-id dispatch mismatch) -> v10 (NPS card uncaught TypeError: ctcSplit read CTC fields absent on exit screen; replaced interactive NPS card with static note, model lives in CTC tool) -> v11 (final). Lesson repeated: QA on live before recording result; pageerror capture added to QA harness.
- QA 61/61 (Playwright 1440/768/375/320 light+dark, overflow 0, console + pageerror clean, income-tax/form-16 regressions pass). Backups page17-sg-v9/v10/v11-bump-backup.html.
- Next: await EXECUTE. dash-tax v11 is current - take v12.

## 2026-12-22 — Project Reports #1 PMEGP DPR shipped (commit 6e9ce9e)
- dash-dpr.js v3?v6 live (page-17 refs = dash-dpr.v6.js). pmegp-dpr sub is now a 6-tool workbench: Snapshot (verdict + MoF bar + cost donut), Presets (27 full presets, sector pills + search), DPR builder (machinery table, ceiling/Nayak/land validations), 5-yr projections (P&L + DSCR + BEP + stress chart), Schedules (Nayak 25% WC, amortization w/ 6-mo moratorium + subsidy-in-TDR, WDV 15/10/10), Eligibility (rules + negative list + persisted checklist). 8-page jsPDF DPR; localStorage draft + checklist.
- QA: qa-dpr-v4.mjs 47/47 ALL PASS, 1440/768/375/320, light+dark, 0 console/page errors, tax.v11 regression clean.
- Facts verified via websearch: 50L/20L ceilings, 15/25 (+10 special) subsidy, own 10/5%, 3-yr TDR (interest on net loan), EDP 10/5 days, VIII-pass >10L mfg / >5L svc, land not admissible, dep rates 15/10/10, Nayak 25% = 5% margin + 20% CC.
- Next: next dash-dpr version = v7. Mudra/MSME subs unchanged (old 1-card generator). Next spec awaiting EXECUTE.

## 2026-12-22 - One-stop Apply & Track wave (studio v15 + apply-track.v1.json) - DONE
- Owner brief: make /schemes/ the one-stop for all govt schemes; integrate every Apply & Track site so users rarely leave. Reality check: no .gov.in portal allows iframing (verified 15 hosts) and auth lives on official domains -> delivered as task-first deep links into the exact official application/status pages + what-you-need chips.
- New: data/schemes/apply-track.v1.json (13 apply + 8 track entries, every URL verified live 2026-12-22; PM-KISAN/PFMS bot-walled -> homepages from owner-verified dataset). wp/schemes-studio.js v15: buildApplyOnline + buildTrackStatus, DATA.applytrack 4-fetch loader. wp/schemes-menu.html + page-18: 6 apply-track subtabs (apply-online default). No menu.js/CSS changes.
- Deployed + purged (LS litespeed-purge all + CF) + verified live (13/8 rows, hash deep-link, dark, 375 overflow 0). Commit 7592af8.
- Known limits: udyam deep registration path is dead upstream (homepage shipped); chip requirements are definitionally-true generics, not scraped form specs; dead links will age - re-verify dataset quarterly.

## 2026-12-22 - Project Reports #2 Mudra DPR shipped (commit 1208b93)
- dash-dpr.js v6->v7 live (page-17 refs = dash-dpr.v7.js). mudra-dpr sub is now a 7-tool PMMY workbench: Presets (25 micro-business, category pills + search), Builder (tier pills w/ cap enforcement, machinery table, term-loan vs CC split, MoF w/ balance check), Daily cash-flow (break-even + waterfall + focus-preserving live updates), Projections (DSCR gauge + 5-yr table), Card-vs-Term optimiser, Banks (10 indicative rate rows + eligibility/CGFMU checker), Docs (6-page jsPDF DPR + 1-page summary + persisted checklist).
- QA: qa-mudra.mjs 49/49 ALL PASS, 1440/768/375/320 light+dark, 0 console/page errors, pmegp-dpr + tax.v11 regressions clean.
- Facts verified: 50k/5L/10L/20L caps, Tarun Plus = repaid prior Tarun, CGFMU to 31.03.2031, Shishu nil fee. Unverified corpus/100%-financing claims removed. Bank rates indicative only (2 compiled 2026 tables).
- Next: next dash-dpr version = v8. MSME-others + templates-checklists subs still old 1-card generator. Next spec awaiting EXECUTE.

## 2026-12-22 - Project Reports #3 MSME/others DPR shipped
- dash-dpr v10 live on page 17 (media/site/dash-dpr.v10.js; v8/v9 superseded). MSME & Others sub (#project-reports/msme-others) rebuilt from the 1-card legacy generator into a 7-tool workbench: preset gallery (20 full itemised projects, 5 scheme tracks: General MSME TL+CC / Stand-Up India / PM Vishwakarma / PM-FME / Odisha MKUY-CMEGP) + category pills + search, DPR builder (entity/Udyam, fixed-capital schedule, editable P&M rows, WC margin, MoF stacked bar + D:E badge + scheme-fit alerts: SUI band 10L-1Cr + greenfield-only, VK TL cap 3L, medium-tier CGTMSE not-covered, equity <10%), 5-7yr CMA projections (revenue/EBITDA/PAT chart, DSCR/CR/TOL-TNW per-year table, IRR bisection, BEP, payback), CGTMSE calculator (lender caps 10Cr/2Cr/50L, coverage 75/80/85/90 + 5pp credit-deficient, AGF slabs 0.37-1.20% w.e.f. 01.04.2025 + 10% concession, risk-split bar), Vishwakarma estimator (18 trades, T1 1L/18mo + T2 2L/30mo @5% vs 12% market EMI saving) + PM-FME estimator (35% cap 10L, own 10%), MPBF Nayak (25% turnover) vs Tandon II (75% of gap), docs tool (11-item checklist persisted, 6 official portals, 10-page jsPDF CMA/DPR incl. CGTMSE terms page). JSON-LD WebApplication + LoanOrCredit + FAQPage (5 verified FAQs). Legacy msme generator branch removed from renderSub path.
- Verified facts (searched 22 Dec 2026): CGTMSE ceiling 10Cr banks (circular 250/2024-25, w.e.f. 01.04.2025) - spec's 5Cr was outdated; SFB/RRB/SFC/co-op 2Cr, MFI 50L; medium not covered; >50L needs internal rating; coverage/fee slabs + 10% concession as coded. Stand-Up India 10L-1Cr greenfield SC/ST/women, extended 31.03.2031. Vishwakarma T1/T2 5% + 15k toolkit + 500/day, 18 trades, one-per-family, 5-yr prior-scheme rule. PM-FME 35% cap 10L own >=10% (machinery + technical civil only). MKUY 40/50% excl. land cap 1Cr; CMEGP 15/25 general 25/35 special, own 10/5.
- QA qa-msme.mjs (temp): 53/53 PASS, 0 console errors, 0 page errors; 1440/768/375/320 overflow clean; dark theme charts redraw; pmegp/mudra/tax regressions clean. Rupee-exact assertions on CNC preset (TPC 13.2Cr, TL 9.06Cr, CC 1.5Cr), CGTMSE 50L->37.5L@0.550%=27500, SFB cap 2Cr, PM-FME 20L->7L subsidy. Two page errors found in first QA run (v9): change-handler full renderMsTool() rebuild raced the browser's blur removal (NotFoundError) and orphaned Chart.js canvas (ownerDocument null) - fixed v10 with targeted updateMs2Out/3Out/4Out; re-QA clean.
- Commits: wp/dash-dpr.js + .ai records. Deploy protocol followed: COORDINATION claim -> bump guard edited v9->v10 + backup name -> R2 put with sha256 verify -> LiteSpeed purge -> CF purge -> served-HTML verify (v10 present, v9 gone, all sibling refs intact).
- Next free dash-dpr version: v11. Next: await next EXECUTE.

## 2026-12-22 travel redesign (latest)
- Live: masthead lane media/site/travel-masthead-hero.v4.css (first-light split, real CC BY-SA photo) and
  desk lane media/site/travel-desk-premium.v5.css (paper desk for train, rail-tools, flight, bus, find-routes;
  printed departures board; live-status schedule with hairline chips and quiet station dots).
- Both linked on page 20; both caches purged after each bump. Verified live at 1440 and 375, light theme,
  overflow 0, departures board and live status exercised with a real NDLS-AGC search.
- Not yet verified live: 768, 320, dark theme, PNR state (no real PNR available - do not invent one).
- Remaining: .ai/TRAVEL-REDESIGN-PLAN.md (coach visualisation, PNR panel, flight/bus result ledgers,
  floating chip dock in the contended travel-desk-row.v1.css, find-routes internals).

## 2026-12-22 - Mutual Funds studio #1 fund-compare SHIPPED as dash-mf.v7
- Master spec: mutual-funds-studio-1-fund-compare-master-prompt.md. Live on /finance/#mutual-funds/fund-compare (page 17). 41/41 QA (qa-mfc.mjs), 0 console/page errors.
- wp/dash-mf.js v5->v7: fund-compare sub = 4-slot compare dock (AMFI autocomplete over daily R2 index, Ctrl+K, Direct-Growth filter, plan/option shown), 5 curated preset trios (no ranking language), 5-mode Chart.js terminal (Rs1L lumpsum base-100, Rs10k/mo SIP backtest with bisection XIRR, underwater drawdown, 3Y rolling min/median/max windows, risk-return scatter), timeframe pills 1Y/MAX, quant matrix (1Y/3Y/5Y CAGR, SIP XIRR, sigma, maxDD, Sharpe/Sortino vs RBI repo 6.00%, winner badges, 6-tier indicative Riskometer SVG gauge), Direct-vs-Regular 1% trail drag widget (default Rs15k/mo x 15y = ~9.0% erosion, FY 2026-27 tax note), jsPDF tearsheet, JSON-LD WebApplication+FinancialProduct+FAQPage(5 Q&A), localStorage sh-mf-slots-v5.
- New R2: media/site/data/mf-history.v1.json (43 flagship Direct-Growth schemes, full NAV history; api.mfapi.in has no CORS + broken search so history is bundled server-side; client splices daily amfi-nav.json).
- Verified facts: FY 2026-27 equity MF tax STCG 20% <=12m, LTCG 12.5% > Rs1.25L/yr (+4% cess), debt at slab; RBI repo 6.00% (4 Dec 2026 MPC). Riskometer here = volatility-derived indicative; official one is set by the AMC (labelled).
- Deviations: Chart.js not ECharts, no React/framer-motion/lucide, no jspdf-autotable, bisection not Newton-Raphson XIRR, no NVIDIA cron, no CF Worker proxy, curated 43-fund history bundle (named in UI), mobile matrix keeps horizontal-scroll table.
- Files touched: wp/dash-mf.js (v7), .ai/records. Deployed refs verified: dpr.v10, tax.v11, cards.v5, loans.v5, fd.v2, directory.v2, markets.v5 intact.
- Next free versions: dash-mf v8; mf-history v2. Next spec awaits.

## 2026-12-23 - Mutual Funds studio #2 sip-xirr SHIPPED as dash-mf.v9
- Master spec: mutual-funds-studio-2-sip-xirr-master-prompt.md. Live on /finance/#mutual-funds/sip-xirr. QA 34/34 (qa-sx.mjs) + fund-compare regression 40/41 (stale old-calculator probe only). 0 console/page errors.
- 7 tools: SIP & Step-Up Studio (? sliders + chips, real-value toggle, stacked corpus chart, yearly table, PDF plan), Goal Planner (reverse SIP + lumpsum alternative + milestone ladder), SWP Simulator (perpetual detection, runway banner, monthly step-up), XIRR workbench (dated rows, add/delete, Newton-Raphson + bisection fallback, persisted), Cost of Delay, Tax Harvester (Rs1.25L LTCG bucket gauge, equity/debt/hybrid, FY 2026-27 with 4% cess on all three), Direct-vs-Regular TER drag.
- Shared-file changes: finance-menu.js v3-key re-upload (query-tolerant pickSub; Aurora's content preserved), banking-dashboard.js v5-key overwrite disclosed + live fix banking-dashboard.v7.js (query-tolerant parseRoute). Both 1-line; diffs = HEAD + 1 line.
- Verified facts carried: FY 2026-27 equity MF STCG 20% <=12m, LTCG 12.5% > Rs1.25L/yr (+4% cess), debt/non-equity slab (+4% cess); Rs16,250/yr harvest saving (12.5% x 1.25L x 1.04).
- Deviations (standing): vanilla Chart.js not ECharts, no React/framer-motion/lucide, plain jsPDF layout, sidebar-free tabs, sliders over form grids, 100y SWP horizon not lifetime-forever, goal inputs not persisted (XIRR rows are).
- Next free: dash-mf v10, banking-dashboard v8, finance-menu v4.

## 2026-12-23 - Finance-wide PDF/popover uniformity SHIPPED (waves 1-3)
- User directive: uniform pop windows + professional detailed PDFs across ALL finance studios. Done: finance-core v4 adds SHCore PDF chrome (pdfOpen/pdfSection/pdfTable/pdfLine/pdfFoot: teal brand header, filled header rows, zebra striping, page-break redraw, Page n-of-m footers) + optional foot strip on drawerShell/modalShell. closeOverlay content-clear (v3) verified across all studios.
- Studios rebuilt: dash-mf v13 (all 3 PDFs), dash-fd v3 + dash-cards v6 + dash-loans v6 (compare/schedule PDFs), dash-tax v12 (comp/prefiling/CTC on toolkit; receipts+invoice keep formal layout + pdfFoot; rmoney() for PDF text - rupee glyph not WinAnsi; receipts use true numWords), dash-dpr v11 (PMEGP/Mudra DPR brand cover - previously BLANK page 1; MSME/one-pager band; template+quick-draft kit; pdfFoot on all 6).
- Live pages all bumped on page 17 with guard scripts: core.v4, mf.v13, fd.v3, cards.v6, loans.v6, tax.v12, dpr.v11 (siblings verified intact each bump). CF purged.
- QA: 11/11 PDF downloads verified with brand header + footers, no garbling, 0 page/console errors; qa-sx 34/34, qa-tc 32/32, qa-amc 25/25, qa-mfc 40/41 (known stale mfCalcOut probe); cards modal/drawer open+Escape+clear PASS, fd modal PASS, overflow checks PASS in suites.
- Commits: 0b066b3 (studios 3+4), 86a45bb (wave 1+2), d6b4587 (wave 3).
- Notes: tax/dpr inline <details> disclosures intentionally stay inline (not pop windows); #prPdf quick-draft is legacy/unreachable (rebuilt for parity); receipts/invoice carry footer-only chrome by design (third-party documents).
- Next free: finance-core v5, dash-mf v14, fd v4, cards v7, loans v7, tax v13, dpr v12, banking-dashboard v8, mf-history v2, finance-menu v4.
2026-12-23 | FIXED user-reported pop-window bugs on /finance: (1) aurora-banking.css .ab-reveal fill-mode:both made .ab-view the fixed-position containing block (drawer/modal anchored to 3000px studio view - blank drawer on mobile, nav over overlay); core v5 injects animation-fill-mode:none shim + overlay z-index. (2) dash-directory openBank() lacked drawerShell (no close button/scroll); v3 uses shell + foot strip. Deployed core.v5 + directory.v3, page-17 bumped, purged, verified live (Playwright 1440/375 + qa-dir 26/26). Commit 01b073c.
2026-12-23 | Centered-modal redesign of bank-directory dossier + credit-card detail (owner request: centered, no blanks, colourful visuals). core v6 (hydrate modal host), directory v4 (2-col modal: fact tiles + rate-snapshot bars), cards v8 (2-col modal: donut + reward bars + fee tiles, art capped 380px). Page-17 bumped x2, purged, verified live incl. PDF download from modal; qa-dir 26/26, qa-cc ALL PASS (probes updated to modal selectors). Commit da1efba.

## 2026-12-23 Wave 3 â€” /local/ black-hole hero (DONE, live)
- Owner request: apply the 21st.dev @yura blackhole-hero-section style to the /local/ hero/masthead. Component source needed a 21st API key (absent in .env) -> implemented the same technique natively: vanilla WebGL ray-marched black hole (wp/local-blackhole.js, served as local-blackhole.v1.js) + dark hero skin (wp/local-blackhole.css, served as local-blackhole.v3.css after two live-found glass conflicts).
- Live: page-16 refs local-blackhole.v3.css + local-blackhole.v1.js; hero plate #05070c with lensed black hole right-of-center on desktop, hole-low/copy-high on mobile; static single-frame render (re-render on resize only), reduced-motion safe, .bh-fallback gradient when WebGL absent.
- Verified: zero console/page errors, overflow 0 at 1440/768/375/320, search dropdown contrast 17.33:1 in the reparented open state, sibling assets (news-masthead.v10.js, v9 css, search JS, arcStage, topics nav) intact. Backups + screenshots in .ai/backups/2026-12-23-local-blackhole/ and .ai/review/bh-*.png.
- Version chain: local-blackhole css next free = v4 (v1/v2 burnt by edge-cache + glass-lift fixes), js next free = v2. Preview scratch keys on R2: preview-local-bh.css/.js (unreferenced, disposable).
- Note: /local/ pre-existing missing-feed anomaly not ours, unchanged.

## 2026-12-23 Wave 3b â€” /local/ black-hole hero v2 (DONE, live)
- Owner pasted the full BlackHoleHeroSection source and asked 'does it look like this?' -> verbatim GLSL port (wp/local-blackhole.js -> local-blackhole.v2.js, 26.3KB): 5-pass pipeline (ray-marched scene with Kepler-sheared animated gas + doppler beaming, temporal accumulation blend, bloom bright+blur, ACES composite), roll -20 diagonal disc, animated at reference defaults (spin 0.06), pauses off-screen/hidden, reduced-motion = settled still frame.
- Now matches the reference image: diagonal amber disc, sharp layered photon ring, bloom glow. Copy stays top-centred SaralHelp layout (search + teal accent) â€” deliberate brand deviation from the demo's left-aligned copy.
- Page-16 refs: local-blackhole.v2.js + local-blackhole.v3.css. Live-verified zero errors, overflow 0. Version chain: js next free v3, css next free v4 (v1 js, v1/v2 css burnt).
2026-12-23 | Loans-emi Quick-pick rail replaced by SHLoopem physics carousel (reusable wp/loopem-carousel.js, live loopem-carousel.v5.js; v1-v4 burnt by pointer-capture click bug + syntax re-upload) + dash-loans.v7.js. 5 clay PNGs -> R2 loan-*.v1.jpg; Personal Loan = hand-drawn SVG (owner: no NVIDIA). Full-bleed coverflow, autoplay, drag/keyboard; pick -> applyScheme verified live; wave2 loans PDF PASS. Page-17 bumped, purged. Commit 3d44793.

## 2026-12-23 Wave 3c â€” /local/ hero full-bleed + left display type (DONE, live)\n- Owner refs -> full-bleed plate (section side padding zeroed too), Segoe UI Variable Display hero type (no webfont), desktop copy LEFT (flex align-self fix for the dek), hole right focus 0.78 scrim left. Mobile unchanged (centred, hole below).\n- Live refs: local-blackhole.v4.js + v7.css. Verified live: aligned copy (x=113), overflow 0 at 375/320, 0 errors, glass dark open-state intact. Next free: v5 js / v8 css. Watch: R2 ghost-cache (re-put + purge + byte check).
2026-12-23 | Carousel polish: loopem v6 (bottom bar + heading row removed, cards 340px), dash-loans v8 (Personal Loan = owner suitcase image loan-personal.v1.jpg; SVG retired). Verified live 1440/768/375 + pick test. Commit 87b0bab. Next free: loopem v7, loans v9.
2026-12-23 | KCC/Crop Loan added: finance-model.v3 (kcc scheme + LOAN_BASE column), dash-loans.v9 (7-card carousel, loan-kcc.v1.jpg tractor art). Verified live + committed 4b8ee4f. Pending: owner grid reference image for tools/visualisation section (attachment lost).

## 2026-12-23 Wave 3d â€” /local/ hero v8 restyle (DONE, live)\n- Monochrome white display type (news-masthead.css gradient-clip + text-fill-color was the reason color overrides failed), dek 18px/.8 alpha, neutral opaque beam (conic ::before hidden, single ring, in-flow icon), 34rem beam, spacing restored. Live refs v4.js + v8.css; next free v5 js / v9 css. Zero errors, aligned x=113, both themes verified.
2026-12-23 | Loans bento grid (dash-loans v12): full-width band under carousel - ring gauge (interest share), EMI/payable tiles, scheme hero with clay art, tool chips, statement tile; gradient charts. Verified live + committed 0b855b2. Next free: loans v13, loopem v7, model v4.

## 2026-12-23 Wave 3e â€” /local/ hero v9 (DONE, live)
- Search beam = find-routes aurora capsule (animated conic ring, 2px transparent border, dual-layer bg). Theme palettes via html-level --loc-* vars (light: white field/dark ink; dark: #0C1A28 field/white ink). Line-2 'near you, right away.' = animated gradient text, per-theme palette. Dek rewritten: 'Government services, schemes and everyday essentials near you â€” search by PIN code or place.' Live refs v4.js + v9.css; next free v5 js / v10 css. Reduced-motion kills animations.
2026-12-23 | Loans bento strip merge (dash-loans v13): entire workbench inside one full-bleed bento (10 tiles), ids unchanged, verified live incl. KCC re-theme + PDF. Commit 3fa5ef6. Next free: loans v14, loopem v7, model v4.

### 2026-12-23 - Post-template FAQ: liquid-glass accordion
- Owner asked for the 21st.dev Nimbus UI liquid glass accordion as the FAQ in the post template.
- Live: media/site/article.v20.css (nimbus grammar ported to vanilla CSS in wp/article-skin.css), mu-plugin cssV 20.
- Markup, publish pipeline and schema untouched; no JS added; reduced motion respected.
- news-visuals.v5.css blanket !important on .sh-faq-item is why the lane re-asserts three transitions with !important.
2026-12-23 | Loans premium pass (dash-loans v15): 8-tile bento, donut/total tiles cut, animated balance line with Y0 seed, pill tool tabs, density pass. Verified live + committed 6bdb8a4. Next free: loans v16, loopem v7, model v4.
2026-12-23 | KCC corrected to cash-credit model (dash-loans v17, finance-model v4): no EMI, interest per year on drawn amount, yearly renewal row, tools/monthly disabled with subvention note. Verified live + committed 1ab2f0e. Next free: loans v18, loopem v7, model v5.
2026-12-23 | Loans accent theming (dash-loans v19): bento-wide --ln-accent (bullets, chart, pills, ring, hero), label restyle, hero art fills. Verified live + committed 508d3f4. Next free: loans v20, loopem v7, model v5.

### 2026-12-23 - Post template: full-bleed hero, content set on the page
- Hero spans the full viewport width at every breakpoint (heights clamp 240-440px below 1024, 548px above).
- Content panels are gone: prose, TOC, takeaways, FAQ, related cards and UPSC bits sit on the page with hairlines and grid gaps doing the structure.
- Live: media/site/article.v23.css, mu-plugin cssV 23. Only the dark "What this means" block and the floating pills still carry a surface.
- clip-margin gotcha: overflow-clip-margin needs overflow: clip on both axes in Chrome or the 1120 column clips the full-bleed band.
2026-12-23 | Loans tile tints + hover (dash-loans v20): per-tile accent color-mix backgrounds, 250ms hover lift, reduced-motion guard. Verified live + committed e4f5154. Next free: loans v21, loopem v7, model v5.

### 2026-12-23 - Post template: glass panels restored, masthead centred
- Hero stays full-bleed. TOC, Key takeaways, FAQ, related cards, UPSC widget, the ink "What this means" block and the fact table are glass cards again.
- Headline block (crumbs, chip, H1, byline, short answer) is centred; body stays left-aligned.
- Live: media/site/article.v24.css, mu-plugin cssV 24. Next free version: v25.
2026-12-23 | Aurora frame + ticker/note removal + menu scroll drift (dash-loans v21, banking-dashboard v8, finance-menu v4): 7-tile bento, views-only shell, drifting pill rows. Verified live + committed c2057c1. Next free: loans v22, dash v9, menu v5, loopem v7, model v5.
2026-12-23 | 21st.dev KPI pass (dash-loans v22): chips, 30px tabular values, right-aligned schedule, hairlines, ring caption, hero stat. Verified live + committed bd0c3f3. Next free: loans v23, dash v9, menu v5, loopem v7, model v5.

### 2026-12-23 - Latest-news band is edge to edge; bot author card hidden
- "Latest news" + "All news" head row removed from the article strip; the aurora band now spans the full viewport width at every breakpoint.
- The template bot author card under the story is hidden on article posts.
- Live: latest-reveal.v3.css (mu-plugin ref), article.v25.css (cssV 25). Next free: latest-reveal v4, article v26.
2026-12-23 | KPI-card anatomy (dash-loans v24): icon badges on all labels, gradient ring, zebra rows, themed bars; label-id moved to inner span (textContent bug). Verified live + committed 58ad198. Next free: loans v25, dash v9, menu v5, loopem v7, model v5.
2026-12-23 | Icons + studio header removed (dash-loans v26): plain labels, no header block, carousel is entry. Verified live + committed e25ef70. Next free: loans v27, dash v9, menu v5, loopem v7, model v5.
2026-12-23 | Bento entrance animation (dash-loans v27): staggered scroll-in tile reveal, one-shot IO, cleanup restores fast hover. Verified live + committed 0a5b03c. Next free: loans v28, dash v9, menu v5, loopem v7, model v5.

### 2026-12-23 - Article hero sits behind the floating header; newsroom band fused
- The hero photo starts at the very top of the page; header pill, desk row and Top Stories row paint over it. Pull is measured stack + pad + wrap vars, verified 0 at twelve widths.
- Below 1024 the hero is chrome + 200px of photo so the image is still visible on phones.
- The more-from-the-newsroom aurora dissolves into the page at both edges (stage gradient + aurora mask) instead of a hard edge.
- Live: article.v30.css (cssV 30), latest-reveal.v5.css. Next free: article v31, latest-reveal v6.
2026-12-23 | Bank Directory showcase carousel (dash-directory v5): Team-Carousel 3D stack, white cards, logo top 33%, arrows/keys/swipe, centre opens dossier. Verified live 1440+375 + committed b82af28. Next free: dir v6, loans v28, dash v9, menu v5, loopem v7, model v5.

### 2026-12-23 - One template for news, opinion and editorial
- New news, opinion and editorial all render through wp/article-template.html via renderArticleHtml (agent/editorial/run.mjs now maps the daily opinion into that shape instead of writing old markup).
- Card contract: takeaways card, FAQ card and rail Sources card render only when their data exists; extra sections can carry a table.
- Live: article.v32.css (cssV 32). Next free: article v33. Tests: node --test agent/validate/validate.test.mjs (9 pass).
2026-12-23 | Directory carousel solid cards + bigger logos + wvl 13 (dash-directory v9): 460x300 opaque cards, 96px logos, side dossier pop, leader slot. Logos 74 + leaders subagents running. Commit 33ae36c. Next free: dir v10, loans v28, dash v9, menu v5, loopem v7, model v5.
2026-12-23 | Directory filters above showcase (dash-directory v10): filter bar drives carousel+dossier+explorer. dash-cards bumped to v9 by concurrent edit. Commit d8b0e68. Next free: dir v11, loans v28, dash v9, menu v5, loopem v7, model v5.
2026-12-23 | Full 87/87 logos self-hosted + live (dash-directory v11): R2 media/site/logos/, natural-aspect 96px. Verified live + commit 47ab7a1. Leaders photos subagent running. Next free: dir v12, loans v28, dash v9, menu v5, loopem v7, model v5.
2026-12-23 | Directory polish (dash-directory v12): pure-white cards, aurora band + glass dossier, height match, centred 72px logo. Verified live + commit 966e160. Leaders photo subagent still running. Next free: dir v13, loans v28, dash v9, menu v5, loopem v7, model v5.

### 2026-12-23 - Loans dashboard background
- The loans bento (#bankingDash .ln-bento, live in dash-loans.v29.js) no longer paints a dark slab: an aurora field behind the tiles dissolves into the page at the band top and bottom (--ln-fade), so the section has no hard edge. Tiles, grid and behaviour unchanged.
- Next free key after this pass: media/site/dash-loans.v30.js.
2026-12-23 | Directory aurora full-bleed + elegant dossier + 34 MD/CEO portraits live (dash-directory v17): dossierPop, BANK_LEADERS map, R2 leaders/. Verified live + commit 9554d40. Next free: dir v18. Leaders missing for 53 ids (RRBs/NBFCs).
2026-12-23 | Institution explorer removed (dash-directory v18): showcase carousel is the only browse UI, filters+pillars feed it. Verified live + commit 1085130. Next free: dir v19, loans v29, dash v9, menu v5, loopem v7, model v5.

### 2026-12-23 - Post-template FAQ: glass shell with category tabs + search
- Owner supplied an FAQ component; the post template now renders it per post: sidebar category tabs (All + post-specific cats), title + search, +/- accordion, glass shell (article.v33.css + article.v8.js, mu-plugin cssV 33/js v8).
- All 10 live posts migrated to the new FAQ markup via REST with categories (FAQ questions/answers unchanged, FAQPage JSON-LD unchanged); backups .ai/backups/2026-12-23-faq/. Next free: article v34, js v9.

### 2026-12-24 - Loans dashboard background (final)
- Owner chose the blueprint-dot plate. #bankingDash .ln-bento paints nothing; a masked ::before carries a #E6EEF9 dotted plate that fades to nothing at the band top and bottom. EMI and interest-share tiles are centred both axes, the hero rate and note are centred. Live in dash-loans.v31.js.
- Next free key: media/site/dash-loans.v32.js.
2026-12-23 | Showcase enlarged + airy dossier + 72px MD/CEO photo + masked aurora + glass FAQ (dash-directory v21). Verified live + commit 032746c. Next free: dir v22.
2026-12-24 | Directory FAQ centred/cleaned + mouse-drag carousel (dash-directory v22). Verified live + commit 01528a1. Next free: dir v23.

### 2026-12-24 - Post-template FAQ follow-up: centred tabs, no Categories heading
- Category tabs now sit in the middle of the sidebar (both axes on desktop) and the visible "Categories" heading is gone (aria-label kept). Live: article.v34.css, mu-plugin cssV 34; all 10 posts migrated via REST. Next free: article v35.
2026-12-24 | Card polish (dash-directory v23): radius 14px, logos centred, text lowered. Verified live + commit 9ff1130. Next free: dir v24.
2026-12-24 | Equal-width aligned card stack + cropped BoB logo (dash-directory v24); all 87 logos audited via contact sheets. Verified live + commit e20bf69. Next free: dir v25.

### 2026-12-24 - UPSC BITS dialog restyled on Fluent 2
- The UPSC BITS pop-up is now a Fluent 2 dialog (640px, 12px radius, neutral surface + soft layered elevation, header with icon close, scrollable body, 44px MCQ options with green/red status fills, 2-col Mains guide, 200ms motion). Live: article.v35.css (mu-plugin cssV 35); JS v8 unchanged. Next free: article v36.
2026-12-24 | Premium glass filter toolbar (dash-directory v25): glass capsule, ink segmented tabs, hairline dividers. Verified live + commit a4e67ac. Next free: dir v26.
2026-12-24 | Loans rate comparator refresh bugfix (dash-loans v34): applyScheme -> renderBanks + bankPage reset. Verified live + commit d16f32d. Next free: loans v35.
2026-12-24 | Loans rate sync (dash-loans v35): input init from scheme rate, hero live st.rate. Verified live + commit aa42b78. Next free: loans v36.
2026-12-24 | FD fan deck bigger cards + side faces + R2 logos live (dash-fd v22, commit 81dd1f3). Directory pillar chart v29 live from companion session. Next free: fd v23.
2026-12-24 | Smart FD laddering rebuilt on owner reference (dash-fd v25, built on companion v24, commit be7c04c). Verified live 1440+375. Next free: fd v26.
2026-12-24 | FD ladder restyled private-bank statement (dash-fd v32, commit 8c1c839; verified live 1440/375 light+dark). Next free: fd v33.
2026-12-24 | FD calculator rebuilt on owner reference in private-bank style (dash-fd v41, commit 0413c3d; verified live 1440 light+dark + 375). Next free: fd v42.

2026-12-24 | FD calculator Vault & Ledger pass DEPLOYED live as dash-fd.v43.js (uncommitted: wp/dash-fd.js owned by fan-deck session; header removal preserved). Verified 1440 light+dark + 375. Next free: fd v44.

2026-12-24 | FD calculator + ladder Fluent 2 pass SHIPPED live dash-fd.v45.js (commit 95e7a3e, pushed). Verified 1440 light+dark + 375. Next free: fd v46.

## 2026-12-24 - Agent skills installed globally (~/.config/opencode/skills, outside the repo)
Installed on the owner's request, by github repo -> folder names:
- saifyxpro/ui-ux-design-pro-skill -> ui-ux-design-pro (+ .upstream licence notes)
- dhananjaym182/ai-ui-design-skills -> image-logo-icons, saas-product-ui-system, saas-ui-ux-designer-skill-typography-flex, saas-ui-ux-designer-with-flex, ui-ux-design-system
- MariusYvard/NullToHero -> nth-audit, nth-cms, nth-seo, nth-siteasy (+ nth-tools shared tools; 15 nth* agents in ~/.config/opencode/agents)
- AgriciDaniel/claude-seo -> cseo-seo-* (30) + cseo-tools (+ 20 cseo-seo-* agents); Python launcher NOT runnable (no Python on machine)
- every-app/open-seo -> openseo-* (12); needs OpenSEO app/MCP account for live data
- Ryze-AI-Adgent/open-seo-mcp-claude-skills -> ryze-* (8); needs Ryze hosted MCP for live data, accepts exports
- coreyhaines31/marketingskills -> mk-* (52; local directory-submissions untouched)
- miqdadbadjuber/anti-slop -> antislop, antislop-code, antislop-copywriting, antislop-human, antislop-layoutmobile, antislop-pixel, antislop-ui
- manavmishra/ZeroSlop -> zero-slop; conorbronsdon/avoid-ai-writing -> avoid-ai-writing; ehmo/slopkit -> slopbeth, slopgent
- superdesigndev/superdesign-prompts -> superdesign-prompts (140 prompt specs + systems/page-types + prompts.json/csv, previews skipped; own SKILL.md)
- Dragoon0x/stackmd -> stackmd CLI (node_modules bundled; patched to find local Chrome; smoke test on /local/ wrote STACK.md exit 0)
Each installed folder has SOURCE.md (repo URL + path) + the repo LICENSE. Clones kept in %TEMP%/opencode/skill-install/repos. Validation: 190 skill folders with SKILL.md, all new ones pass name==folder + description checks.


### 2026-12-24 later - installed-skills limits fixed
- uv + Python 3.13.18 at %USERPROFILE%\.local\bin (python.cmd / python3.cmd / py.cmd shims; Windows Store python alias disabled). claude-seo setup completed: cseo-tools\.venv + ms-playwright Chromium; `claude-seo.cmd doctor --json` -> ready true, browser_ready true. claude-seo.cmd and claude-seo.ps1 shims added (the bash launcher cannot run on Windows); cseo-seo-* SKILL.md + nth-* SKILL.md paths rewritten to literal install paths; nth-tools smoke test (web-guide.mjs) exit 0. Smoke: crawl_site.py + keyword_discover.py + page_checks.py on saralhelp.com, exit 0.
- Bun 1.5.0 at %USERPROFILE%\.bun\bin (User PATH); `bun install` done in ui-ux-design-pro\cli; CLI search test exit 0.
- openseo-* (12) and ryze-* (8) skills got an "OpenCode local mode" section mapping MCP tool calls to the zero-credential cseo-tools scripts; paid MCP accounts still not connected (honest limits noted inside each skill).
- stackmd uses the user's installed Chrome via the launch patch; independent of the Puppeteer cache.


## 2026-12-24 - Daylight Silkscreen heroes: Local shipped (1/6)
- Hero PNGs in Downloads (LOCAL/FINANCE/EDUCATION/TRAVEL/NEWS/SCHEME) had the Gemini sparkle; cleaned and converted to WebP 1600x900 + 960x540 in assets/hero/ (commit 5698360). Local live: silkscreen-local.v1.css/.js + media/site/hero/local-orbital-horizon.v1.webp + self-hosted fonts; page 16 refs updated. Next: Finance (GO-gated, one hero per turn).


## 2026-12-24 - Local hero v2 (full-bleed + directory)
- Local hero rebuilt on owner feedback: full-bleed collage with hover scale, liquid-glass copy slab, animated gradient accent, Conic Aurora Ring search, and a PIN/place directory panel (#locInfo) using real India Post data (wp/local-directory.v1.json, R2 media/site/data/local-directory.v1.json). Live keys: silkscreen-local.v4.css + v4.js. MLA/MP/municipal contacts are not in the open dataset - panel links official portals instead. Commit 2415c21. Other 5 heroes still pending their turns.


- 2026-12-24 Local hero v3 (commit 3659417): copy head on paper canvas + full 16:9 collage below (never cropped, no box over art), hover lift, directory panel unchanged. Live silkscreen-local.v6.css + v4.js.


- 2026-12-24 Local hero final layout (commit 0c81693, silkscreen-local.v10.css + v4.js): image full-bleed from viewport top behind floating header capsule, copy on light paper scrim with text halo, mobile copy top-aligned; directory panel unchanged.


- 2026-12-24 Daylight Silkscreen heroes shipped on News, Finance, Schemes, Education, Travel (commit 4b309f1): shared wp/silkscreen-heroes.css + .js live as silkscreen-heroes.v3.css + v2.js; owner collage WebPs + 8 fonts on R2 under media/site/hero/. Local unchanged (silkscreen-local.v11.css + v4.js).


- 2026-12-25 Local interactive map + civic directory live below /local/ hero (commit 3ef81ec): wp/local-map.css/.js -> R2 local-map.v5.css + v2.js; self-hosted MapLibre lazy-loaded, OpenFreeMap + Esri basemaps, Overpass live POIs, Photon/Nominatim search; section moved directly after hero above catnav/feed.


- 2026-12-25 Local map layout fix (commit daec589): local-map.v6.css, section margin-top 0 (no dark gap), map frame full-bleed 100vw, overlays aligned to 1200 grid.


- 2026-12-25 Local map Earth globe + cinematic fly-to + hero sync live (local-map.v7.css/v4.js, silkscreen-local.v12.css/v5.js, local-directory.v2.json); MLA card removed from hero directory panel; heading centered.


- 2026-12-25 Local widgets live above map (wp/local-widgets.v1.css + v2.js; R2): weather/AQI from Open-Meteo, fuel prices from new mu-plugin saralhelp-local-prices.php (/wp-json/local/v1/prices?city=) cached 6h per city; updates on hero/map search via shmap:place. Files: wp/local-widgets.css/.js, wp/local-prices.php, silkscreen-local.v6.js, local-map.v5.js.


- 2026-12-25 Local map brand + search update: local-map.v8.css + v6.js; attribution control off, SaralHelp logo chip bottom-right, credits line under map; map search uses aurora ring pill like hero. Commit above.


- 2026-12-25 Local MLA/MP profiles live below map (commit above): data/reps/out on R2 media/site/data/reps (4,223 records: 486 LS 2024 MPs + 3,737 MLAs); local-reps.v2.css/js; tools/reps scrape/build scripts. Gaps: ~8-12% seats omitted by MyNeta winners tables, MLC/RS not covered, attendance/fund/contact/mother-name not in affidavits.


- 2026-12-25 Local widgets: fuel rates now state-based via /wp-json/local/v1/prices?state= (reference city per state); widget cards compacted to ~244px desktop. Live local-widgets.v3.css/v3.js, local-map.v7.js.


- 2026-12-25 Reps v3 live: pins.json (19,427 pins -> AC/PC -> MLA/MP ids), 542 MPs with MPLADS + 511+ official sansad contacts, MLA/MP auto-show on PIN. Gaps: MLA contacts/funds, MLC/RS, 134 untagged pins.



- 2026-12-25 Markets: Live Indices now runs our own market/company stories (#mkMarketNews carousel, mk-market-news.v3.js/v1.css, page 17; reads cats 15 stock-market + 16 company-news) and a searchable stock desk UNDER THE HEAT MAP (#mkStockDesk, mk-stock-desk.v1.css + v3.js; page 17 + wp/finance-dashboards.html). Desk: search of 567 published equities, 8 ranges, SMA/EMA/BB/volume/RSI, drawing rail with per-symbol localStorage, full screen, 5-min poll; ratio strip under the chart (P/E, fwd P/E, EV/EBITDA, P/B, ROE, mcap) - NO options chain, because the Groww-backed option-chain endpoint only serves nifty/nifty-bank. Old 'Daily brief' removed. Verified live 1440 light/dark, 1024, 768, 375, 320: 0 overflow, 0 page errors. Pipeline: India market feeds ingested, pinMarketDesk, 450-650 word market contract, material floor now scales with the contract, MAX_CLUSTER_AGE_H=48 guard (root cause of the never-publishing hourly job). Cats 15/16 still need real published stories (only a company-news draft existed).

## 2026-12-26 - Small-screen audit fix batch (this session)
- Shipped: page 20 stray `>` removed; theme hidden-index.php pattern now renders post-excerpt on the blog-index homepage (server-only edit, backup /tmp/hidden-index.php.bak.*); travel-desk-premium v19 (Find Routes <=980 rows fixed); aurora-schemes v12 (Ctrl K fab hidden <=720). finance-masthead.css hygiene fix not deployed (file unreferenced live).
- Verified: 0 overflow / 0 page errors / 0 stray-gt on /, /travel/, /schemes/, /finance/ at 1440/768/375/320 + travel 768 dark; screenshots %TEMP%/opencode/fix-shots/.
- Open question for owner: finance dashboard blue accents (dfq focus rings, mk-*) vs locked --fin-accent green - other sessions shipped blue deliberately today.
- Next free: travel-desk-premium v20, aurora-schemes v13.
- Pending owner: GitHub push (publishers run local-seeded data until then).

## 2026-12-26 - Sitewide visual overhaul live (overhaul.v13.css)
- Single merged stylesheet `wp/overhaul.css` (351 KB) deployed as `media/site/overhaul.v13.css`; WPCode snippet #29 bumped to v13; CF + LiteSpeed purged.
- One typeface sitewide (Source Serif 4), per-page palettes light+dark, search results/empty search, schemes/local, travel desks, finance dashboards restyled (CSS only).
- Details + unverified items: `.ai/DECISIONS.md` (v13 entry) and `.ai/handoffs/2026-12-26-2110-overhaul-v13.md`. QA log: `%TEMP%\opencode\overhaul-check-v13.log`.
- Known unrelated issue: single article pages return HTTP 500 from the origin.

## 2026-12-27 - Apple-style overhaul live (overhaul.v20.css)
- Spotlight search, bento finance/local/travel/schemes dashboards, Apple loader, single-h1 and touch-target conformance; screenshots in `qa/before-after/` (pre-overhaul vs v19) and temp QA folders.
- Known open: article pages still HTTP 500 at origin; some map states need live PIN lookups.

## 2026-12-28 - Landing #about: Apple-style desks gallery (local only)
- #about rebuilt as Apple "Get to know" feature-card gallery: left-aligned 48px SF Pro Display statement (theme ink), six tall rounded cards (372x612 desktop, 28px radius, light + one dark card), bottom-pinned photo, 36px + disc, horizontal scroll track with arrow-key support. No pagination, no credits line, no "The desks" row, no shrink animation. Caption fixed to "Six desks, one typeface.".
- Verified: %TEMP%\opencode\landing-about-apple.mjs ALL PASS; %TEMP%\opencode\landing-gate.mjs 0 axe violations. Details: .ai/handoffs/2026-12-28-0050-landing-about-apple-gallery.md.
- Pending owner: swap CC BY-SA placeholder desk photos for owned images (credits line now hidden).

## 2026-12-28 - Landing #news: latest-news spotlight panel (local only)
- #news rebuilt as a rounded light panel (copy column | active story hero image | 01/02/03 list + two dark mini cards + prev/next + dots) on the --paper-2 sheet; shows the three latest stories, story 0 (latest) active by default with its hero image.
- Auto-update: live wp/v2/posts (per_page=3, orderby=date desc) + media on load, polled every 5 min while the tab is visible and on return to a stale tab; snapshot markup + #sh-fallback keep no-JS/offline working; unchanged feed skips re-render; failed feed keeps last good content.
- Old pinned dark full-bleed slides (html.pin .sec-news 320vh, .nslide*, .ndots, setNewsIdx, scroll mapping) removed; ledger pin + hero drift untouched.
- Verified: %TEMP%\opencode\landing-news-spotlight.mjs ALL PASS; %TEMP%\opencode\landing-gate.mjs 0 axe violations, 0 page errors. Details: .ai/handoffs/2026-12-28-0120-landing-news-spotlight.md.
- Open for owner: confirm replacing the old dark slides (rather than keeping both); Desktop/phone widths checked at 1440/1024/768/375/320 only.

## 2026-12-28 01:32 - Landing #about gallery v3: whole rounded tiles, arrow nav, six desks, new photos (local only)
- #about is now six rounded pastel tiles in the Apple India colours (News sky, Education pink, Schemes mint, Finance lavender, Local periwinkle, Travel lime; deeper band behind a 4:3 photo; white 36px chevron disc; dark ink text in both themes). Local and Travel appear for the first time.
- The track no longer bleeds: cards fit whole in the viewport (--n 4 @>=1280, 3 @>=1024, 2 @>=640, 1 below) and every snap/arrow stop shows whole cards only â€” the cut flat corner is gone. Prev (outlined) and next (ink) 44px round arrows sit at bottom-left / bottom-right under the cards and page one card at a time; they are hidden without JS. Headline (centred, SEO copy) untouched.
- Photos: all six replaced with CC-licensed Wikimedia Commons photos (960x720 + 480x360 webp) because the NVIDIA FLUX-3 endpoint returned CONTENT_FILTERED for every prompt; a 12px credit line under the arrows satisfies CC BY/BY-SA and should be removed only together with the photos.
- Verified: %TEMP%\opencode\landing-about-v3.mjs ALL PASS (131 checks, 0 fail); %TEMP%\opencode\landing-gate.mjs GATE DONE, axe 0 violations, 0 page errors. Details: .ai/handoffs/2026-12-28-0132-landing-about-v3.md.
- Open for owner: visible photo credit line (licence condition for the current stock photos); photos can be swapped for owned images later by replacing the 12 desk-*.webp files and deleting `.about-credit`.


## 2026-12-28 01:40 - Landing: "Today's numbers" (#ledger) section removed (local only)
- Owner ask: remove the 01 â€” Today's numbers section completely. Deleted from landing/index.html the whole #ledger section (Markets panel, 01/02/03 steps, PIN-code form + chips, Fuel and Gold & silver panels, heading) and repointed the skip link to #main; remaining eyebrows/comments renumbered to 01 â€” Latest news, 02 â€” The desks, 03 â€” Why it reads differently, 04 â€” Start here.
- landing/landing.css: ledger block deleted (kept .d-title/.d-title--xl for desks/why); landing/landing.js: deleted ledger row/foot helpers, fuel/gold panel rendering, the whole PIN lookup (incl. api.postalpincode.in) and the pinned ledger step logic; kept the hero card live loaders (finance-live.json -> NIFTY/BANK NIFTY; Central Delhi + New Delhi fuel, Delhi bullion -> hero price cards) and the hero drift (html.pin / --hp). #sh-fallback JSON unchanged.
- Verified: node --check; landing-rm-ledger-qa.mjs ALL PASS 32/0; landing-gate-rm.mjs GATE DONE, axe 0 violations, 0 page errors (only pre-existing 3 desk-link tap-width notes). Details: .ai/handoffs/2026-12-28-0140-landing-remove-todays-numbers.md.
- Note: another session's concurrent claim (01:38, hero keyword line: .hero-head/.hero-line/.hcard data-line/#heroLineTxt) was not touched; those files' hero-line parts were left as found.

## 2026-12-28 01:46 - Landing #news spotlight: bigger panel + liquid-glass buttons and 01/02/03 (local only)
- Owner ask: make the news spotlight section bigger and use the "Open SaralHelp" liquid-glass button material, including the 1 / 2 / 3 story numbers.
- landing/landing.css (only the "01 Â· latest news spotlight" block): `.sec-news .swrap` max-width 1640px (rest of page stays 1500px); panel radius 34px, padding clamp(22px,2.8vw,48px); lead title clamp(2.1rem,3.4vw,3.5rem) (48.96px at 1440); hero min-height 660px (>=1100) / 380px (>=760); columns 1fr / 1.55fr / 1fr; facts, thumbs (52px), mini cards (min-height 196px, title 1.3125rem, 42px disc), round arrows 48px; 01/02/03 are 52px discs.
- Glass layer scoped to `.sec-news`: `.lg`, `.n-nums button`, `.n-round` reuse the topbar CTA `.pill-cta` recipe (tinted translucent body, backdrop-filter blur(18px) saturate(180%), lensed 1px gradient rim, top-left specular + accent-blue glow, lift on hover). Light = white tint / ink text; dark = rgba(22,26,38,.62) / #F5F5F7. Variants: `.lg--read` (stronger blue glow), `.lg--soft` + idle numbers + `.n-round--line` (quieter glass), active number `aria-current=true` = brighter lensed glass (#0058B0 light, blue-tinted dark) and weight 600. `@supports` solid fallback and forced-colors ButtonFace fallback included.
- landing/index.html: `#nLeadRead` -> `pill lg lg--read n-read`, `.n-all` -> `pill lg lg--soft n-all`. landing/landing.js unchanged (data-story hooks, aria-current, 5-min refresh, snapshot fallback untouched).
- Verified: node --check exit 0; landing-news-glass-qa.mjs ALL PASS 71/0 (computed glass props light+dark, story switching, focus-visible, hover, overflowX 0, tap >=44px at 1280/1100/1024/768/390/320, reduced motion); landing-gate-rm.mjs GATE DONE, axe 0 violations all runs, 0 page errors; screenshots reviewed. Details: .ai/handoffs/2026-12-28-0146-landing-news-glass.md.


## 2026-12-28 02:10 - Landing hero Education card back: "Courses for your career" streams (local only)
- Owner ask: Education card back should show courses for your career (reference image did not arrive; matched the live /education/ course catalogue).
- landing/index.html: Education `.hface--back` only -> title Education, kicker "Courses for your career", `.hc-courses` with 4 catalogue stream rows: Engineering 14, Computing 3, Management 10, Medical 7 (counts from live data/pathways.json, 65 programmes).
- landing/landing.css: new `.hc-sub` / `.hc-courses` / `.hc-crow` / `.hc-cdot` / `.hc-cname` / `.hc-cnum` block after `.hc-line` (lines 448-466); dots use the catalogue's dark-theme stream accents; kicker scales with `--ch`; phone sizes in the existing `<=599` / `<=359` blocks. No JS, no other cards, no hero line / #about / #news / CTA changes.
- Verified: edu-back-qa.mjs 64/0 (1920, 1440, 1366, 1280, 1024, 768, 390, 320; inside face padding, one-row kicker, counts, dot colours), hero-line-qa.mjs 94/0, landing-hero-qa.mjs PASS, landing-gate-rm.mjs GATE DONE axe 0 violations 0 page errors, landing-fit.mjs exit 0 overflowX 0, node --check exit 0. Handoff: .ai/handoffs/2026-12-28-0210-landing-education-card-back.md.


## 2026-12-28 02:25 - Landing buttons: solid pills replace liquid glass (topbar CTA, #news, hero pause; local only)
- Owner ask: "WE SHOULD USE THIS KIND OF BUTTONS NOT LIQUID GLASS ... ON DARK BACKGROUND THE LIGHT COLOURED ONE AND ON LIGHT COLOUR BACKGROUND THE DARK COLOURED ONE LIKE THIS." Reference = the closing section pair ("Open SaralHelp ->" white pill + "Read today's news" dark outline pill on black).
- landing/landing.css: liquid-glass `--g-*` vars, `::before/::after` rims, backdrop-filter and `@supports not` fallbacks deleted from `.topbar .pill-cta` and the `.sec-news` button block (53771 -> 46496 B). Topbar CTA: paper fill + ink label by default, ink fill + paper label under `.topbar[data-bar="light"]`. `.hero-pause`: 44px solid paper circle, ink icon. `#news`: tone vars `--n-fill-bg/--n-fill-fg/--n-fill-disc/--n-ghost-fg/--n-ghost-line/--n-ghost-hover` on `.sec-news` (ink fill + paper tint disc in Paper; paper fill + ink tint disc in Ink); `.sec-news .n-btn` (filled), `.n-btn--ghost`, `.n-nums button` (ghost idle, filled active via `[aria-current="true"]`), `.n-round` (ghost); only transform transitions; forced-colors ButtonFace; `.pill-ghost` border alpha .4.
- landing/index.html: lines 372-373 only - `#nLeadRead` class `pill n-btn n-read`, `.n-all` class `pill n-btn n-btn--ghost n-all`. landing/landing.js: two comments only (tone sampler unchanged, 27696 B).
- Backdrop-filter left only on `.mode` toggle and `.n-tag` photo caption (not buttons).
- Verified: landing-buttons-qa.mjs ALL PASS 175/0 (also copied over stale landing-news-glass-qa.mjs); landing-gate-rm.mjs GATE DONE 11 axe runs 0 violations; landing-fit.mjs exit 0 overflowX 0; landing-hero-qa.mjs PASS; hero-line-qa.mjs 94/0; edu-back-qa.mjs 64/0; node --check 0. Screenshots %TEMP%\opencode\landing-buttons\*.png. Handoff .ai/handoffs/2026-12-28-0225-landing-buttons-solid-pills.md.


## 2026-12-28 18:44 - Landing #desks + #why: six desks, 3-column layout (text left | list middle | title right), SEO copy (local only)
- Owner ask: "THESE TWO SECTIONS SHOULD BE SEO OPTIMSED PROERPLY AD WE HAVE 6 DESKS, ACCORDINGLY WRITE THE THINGS. PLAIN WORDS SHOULD BE SHOWN ON RIGHT AN DTHOSE TEXT BLOCK ON LEFT SIDE, SIX DESKS SHOULD BE IN MIDDLE O , SIMILARLY PLAIN WORDS SHOULD BE IN MIDDLE..."
- landing/index.html: #desks "Six desks_" - intro text block (.desks-intro) left, six rows middle (01 News, 02 Finance, 03 Local, 04 Travel, 05 Education, 06 Schemes; h3.desk-name; keyword lines from the hero cards), title right. #why - .why-intro (eyebrow + .why-big naming all six) left, three principles middle (copy names all six desks / share market levels, gold rates, fuel prices, train fares), "Plain words_" title right. Meta description, og:description, JSON-LD description and sr-only h1 now say "Live news, finance, local services, travel, education and government schemes - six desks in one calm place, checked against the source and dated." Closing nav: aria-label "The six desks" + Finance link added.
- landing/landing.css: only "02 Â· six desks" + "03 Â· why" block - grid 1 col; >=1100 cols .62fr/1.3fr/1.03fr, areas "intro list title", title sticky top 92px right-aligned; below 1100 stacked title -> intro -> list; .dot--news/finance/local/travel/education/schemes = about-gallery tile bands. landing/landing.js untouched.
- Verified: node --check 0; landing-desks-qa.mjs 142/0; landing-gate-rm.mjs GATE DONE 11 axe runs 0 violations; screenshots %TEMP%\opencode\landing-desks\*.png; logs landing-desks-qa.log, landing-gate-desks.log. Handoff: .ai/handoffs/2026-12-28-1844-landing-desks-why.md.


## 2026-12-28 18:43 - Landing #news section background = --paper (local only)
- Owner: "why the background is grey, make it like other sections" (screenshot of #news spotlight). landing/landing.css: .sec-news background ar(--paper-2) -> ar(--paper) + comment updated; panel .nspot keeps its hairline border. Verified computed bg equal to #desks light/dark, overflowX 0, screenshots 1440/390 light+dark reviewed. #why still on --paper-2, untouched.


## 2026-12-28 18:49 - Landing #about headline rewritten (local only)
- Owner wanted the #about line to hit harder. #aboutTitle is now "News today. Petrol and gold rates. Train running status. Exam results. Government schemes. You ask. We check the source, date the answer, and say it in plain words." Same five search phrases kept intact; the tail now has a voice. Rendered 3 lines at 1440, 8 at 390, overflowX 0, no errors; screenshots %TEMP%\opencode\landing-desks\*-about-h.png.


## 2026-12-28 19:05 - Landing #about: six AI hero-object images live in the cards (local only)
- Owner sent six Gemini PNGs (2304Ã—1728): "compress, alt text rename and use". New files: landing/img/desk-{news,education,schemes,finance,local,travel}-hero.webp (960Ã—720, 32-97 KB) + -hero-480.webp (480Ã—360, 8-22 KB) - 407 KB total. Each is a top-left 2128Ã—1596 (4:3) crop of the source, which removes the Gemini corner watermark on all six, Lanczos-resized and WebP-encoded (q80/q78). Old desk-*.webp Wikimedia photos left on disk (still used by #desks stage/thumbs).
- landing/index.html #about: six imgs -> img/desk-<desk>-hero.webp + srcset 480w/960w, new descriptive alt text; .about-credit line removed; comment rewritten. landing/landing.css about block: --tile sampled from each image's top backdrop (news #B8D4EC, education #E8BDBF, schemes #A5D2B1, finance #C9BFE4, local #B5D4EE, travel #DADC7B), .acard-media frame (padding/band/radius) removed with a 24px tile->transparent ::after blend strip, --tile-band and .about-credit rules deleted. landing.js untouched.
- Verified: about-hero-qa.mjs pass=455 fail=0 (1440/1024/768/390/320; images load, alt, tile == backdrop, flush 4:3, no overlay/overflow errors, axe #about 0 violations each, hover zoom, paging, dark theme tiles pastel); screenshots %TEMP%\opencode\desk-heroes\shots\*.png reviewed (Paper 1440 pages 1/2/3, Ink 1440, 768, 390, 320). Not re-run: landing-gate-rm.mjs (full-page gate) and HERO/DESKS QA - #about-only change, landing.js untouched, axe #about run inside about-hero-qa. Handoff: .ai/handoffs/2026-12-28-1905-landing-about-desk-hero-images.md. Open note for #desks/#why session: old desk-*.webp photos still show in #desks without a visible credit now that .about-credit is gone.


## 2026-12-28 19:21 - Brand logo: new glossy ribbon mark implemented on landing (local) and live site
- New mark extracted from owner's 2048px source (grey bg + Gemini sparkle removed): assets/brand/logo-*.webp (10 sizes) + logo-contact-sheet.png rewritten; logo-64.webp still absent (was absent before).
- Landing :8765: landing/img/saralhelp-mark.webp (topbar mark 30px, footer credit 28px), img/favicon-32.png, img/apple-touch-icon.png; landing/index.html 3 lines + icon links; mark-ribbons.svg removed.
- Live: R2 media/site/logo-mark.v2.webp + logo.v2.webp; snippets 30/31 posts + option + rebuild_cache to v2; WP site_icon 2680; state/site-assets.json publisher_logo_url v2 + 10 posts' static JSON-LD logo.v1 -> v2; LiteSpeed + Cloudflare purge all.
- Checked: served HTML on 7 pages (v2 x3, 0 v1, new icon urls); Playwright live header/footer/drawer (naturalWidth 512, 0 errors), /news/ /finance/ /travel/ /education/ /schemes/ /local/; local 1440/390 dark+light (overflowX 0, 3 logo files 200, 0 bad responses).
- Known pre-existing: article pages on live return HTTP 500 "critical error" (not caused by this change; article JSON-LD updated in DB only); header mark hidden <=360px by existing snippet 31 rule; landing still local only, not deployed.

## 2026-12-28 19:46 - Landing: scroll-choreographed logo animation (local only)
- Owner asked for the animation from Downloads/SaralHelp â€” Scroll-Choreographed Logo.html. landing/index.html: topbar .top-mark anchor replaced by a fixed `<a class="float-logo" href="#top" aria-label="SaralHelp - back to top">` right after .topbar (img/saralhelp-mark.webp unchanged; .float-glow + .float-spin wrappers). landing/landing.css: .top-mark rules replaced by .float-logo/.float-glow/.float-spin, kineticBurst (1.35s) + kineticBurstLoop (3.2s) keyframes, glow, focus ring, reduced-motion block; .float-logo phone home added at <=899. landing/landing.js: one new IIFE at the end - active section via elementFromPoint at viewport centre, home top-centre (40px y12 / 44px y8 <=899), burst-once on every section change (calm in hero), #open at >=768px docks right-middle beside .close-title (168px >=1024 / 140px), glow .75, burst-loop, tracks the title; phones stay home; reduced motion static; no-JS static CSS fallback.
- Verified: node --check exit 0; logo-anim-qa.mjs pass=338 fail=0 across 1920/1440/1280/1024/768/390/320 + reduced-motion + no-JS (geometry, burst names/durations, glide, dock tracking, zero overlap in #open at activation/mid/bottom, focus ring, CTA tone, overflowX 0, 0 errors); landing-fit.mjs overflowX 0; landing-gate-rm.mjs GATE DONE 11 axe runs 0 violations 0 errors. Screenshots %TEMP%\opencode\logo-anim\shots\*.png. Handoff .ai/handoffs/2026-12-28-1946-landing-logo-scroll-animation.md. Notes: .top-mark gone (temp script probe-fixed.mjs stale); #desks/#why 19:21 pinned-scene session was still editing landing.css/landing.js - re-check .float-logo + the landing.js IIFE survive if they write again.


## 2026-12-28 20:52 - Landing logo animation v2: per-section gutter dock (local only)
- Owner asked for the demo choreography on the real sections with size/placement adjusted per section. landing/landing.js trailing IIFE (from comment ~line 769 to end) replaced: hero home calm; paper sections dock at the bottom of the free side gutter of their content column (about right 168px then left 120px as the news panel arrives; news left 120px; desks home because its scene is full-bleed; why left 168px), docked = glow + kineticBurstLoop; candidate must clear the content column by 4px and pass a 5x5 content hit-test; dock re-checked while scrolling (re-pick other corner or glide home); data-tone light/dark softens glow on light paper (.5 vs .75); #open keeps beside-title dock/tracking; home for sections without a gutter and all viewports <1900. landing/landing.css: one added rule `.float-logo.is-enlarged[data-tone="light"] .float-glow { opacity: .5; }` + comment. landing/index.html: .float-logo comment only.
- Verified on the 20:48 build: node --check 0; logo-anim-qa2.mjs pass=1333 fail=0 (11 contexts 1920/1900 light+dark/1600/1440 dark+light/1280/1024/768/390/320, per-section DOM-derived dock expectation, independent hit-test, resize, focus ring, CTA tone, reduced motion, no-JS); landing-fit overflowX 0; landing-gate-rm GATE DONE 0 page errors (1 axe violation is the #desks session's .dk-open aria-label). Screenshots %TEMP%\opencode\logo-anim\shots-qa2 (27). Handoff .ai/handoffs/2026-12-28-2052-landing-logo-gutter-dock.md. Note: #desks/#why session still saving files (latest 20:48) - re-check the .float-logo anchor/CSS/IIFE if they write again.


## 2026-12-28 21:15 - Live header menu: Nimbus "Waterline" liquid-glass nav is live
- Source: Nimbus UI - Liquid Navbar "Waterline" (Guglielmo Giannattasio, MIT, 21st.dev/@gughigug/components/liquid-glass-navbar), ported to vanilla JS/CSS (no React/Tailwind/TS added).
- Files: wp/liquid-glass.css (v56 block + old v1-nav/lens/glow removed), wp/liquid-glass.js (mkNvItems + initNvNav port), wp/saralhelp-liquid-glass-header.html (snippet 31: nv-capsule + nv-glass/nv-water/nv-drop + nv-nav), wp/saralhelp-liquid-glass-styles.html (snippet 29: liquid-glass.v56.css + v23.js).
- Live: R2 liquid-glass.v56.css + v23.js uploaded; snippets 29 & 31 posts + option updated + rebuild_cache; LiteSpeed + Cloudflare purge_everything; served HTML/CSS/JS verified; rendered /news/, /, /finance/ light+dark 1440 + /news/ 390: 0 errors, no overflow; click News->Travel works.
- Behaviour: water drop on active desk, gooey split on desk click (360 ms then navigate), ripple on press, hover meniscus, per-desk icon scene (News pop, Local drop, Finance spin, Schemes glow, Education wave, Travel plane), CSS fallback when WebGL/GPU off, reduced-motion instant, keyboard arrows move focus, drawer unchanged <=900.
- Breakpoints: More hidden <=1080, Sign in hidden <=1000, compact items <=1150, tighter <=930, mobile <=900 drawer (320-900 zero overflow checked).
- Pre-existing untouched: article pages HTTP 500; ViewTransition pageerror on page-to-page clicks (present on baseline); landing preview not changed.

## 2026-12-28 21:16 - Landing #desks rebuilt: statement headline + black pinned stage with ink-blot carousel (local only)
- Brief: owner's four pasted images (apple.com/iphone setup) + 21st.dev Ink Blot Carousel for the wide card. Files: landing/index.html (only #desks), landing/landing.css (only the "02 six desks" block), landing/landing.js (only the initScrollScenes IIFE; #why scene untouched).
- Structure: h2#desksTitle.about-h on paper -> .desks-dark black stage (600svh track, sticky 100svh scene) -> shared .dk-ink ink-blot carousel card (feTurbulence + feDisplacementMap mask, 1800ms) -> segmented pill (6 desk buttons, active yellow on #48484A) -> caption (h3.dk-lead yellow + keyword line grey + "Open the desk" link) -> 5-card row. Fallback stacks the six slides with their own wide links, 44px Open links and a sideways-peeking card strip.
- Behaviour: scroll steps switch desks; the blot reveals the next desk photo (tap origin when tapping the card); tap/swipe/ArrowLeft/Right/pill buttons; 6s autoplay with bottom progress line, hover/focus/off-screen/tab-hidden pause, pause button; stops at the last desk.
- Verified: landing-desks-v3-qa.mjs 301/0; landing-gate-rm.mjs GATE DONE 0 violations / 0 errors; node --check 0; screenshots %TEMP%\opencode\landing-ink\ + %TEMP%\opencode\landing-desks-new\. Handoff .ai/handoffs/2026-12-28-2116-landing-desks-ink-carousel.md.
- Open: #why pinned scene awaiting owner approval; placeholder photos to be replaced; float-logo dock owner should re-run logo-anim-qa2.mjs (#desks no longer full-bleed at >=1900; 1920 sanity check ok).


## 2026-12-28 22:44 - Landing #desks v4: full-screen wallpaper + giant wordmark + hairline text + varied cards (local only)
- Supersedes the 21:16 card version on the pinned stage: .dk-ink is now the full-viewport wallpaper (ink-blot carousel on top of the scrim), the wide card is gone, the statement stack (silver desk wordmark in hero type, 1px hairline, weight-300 line, yellow Open the desk link) sits in its place, the pill + 44px pause circle sit above a bottom-anchored row of five cards at five different heights (76/100/62/90/70%) that rise in with an Apple-style stagger. Fallback (phones/tablets/reduced motion/short windows) unchanged.
- Files: landing/index.html (only #desks: span.dk-hair added), landing/landing.css (only the "02 six desks" block), landing/landing.js (only the initScrollScenes IIFE).
- Verified: landing-desks-v4-qa.mjs 370/0; landing-gate-rm.mjs GATE DONE 9 axe runs 0 violations 0 page errors; node --check 0; screenshots %TEMP%\opencode\landing-stage\. Handoff .ai/handoffs/2026-12-28-2244-landing-desks-fullscreen-wallpaper.md.
- Open: owner approval of #desks; placeholder wallpapers/cards to be replaced; #why still awaiting review.


## 2026-12-28 23:08 - Landing floating logo glow removed (local only)
- Owner asked to remove the subtle background behind the animating logo. landing/index.html: `.float-glow` span removed from the `.float-logo` anchor. landing/landing.css: all `.float-glow` rules deleted; `kineticBurst`/`kineticBurstLoop` keyframes are transform-only (cyan drop-shadow pulses removed); neutral drop-shadow on `.float-spin` kept. landing/landing.js: `toneAt()` + `data-tone` removed from `place()`.
- Verified: node --check 0; logo-anim-qa2.mjs pass=1260 fail=0 on the 22:56 build (new assertions: no `.float-glow` in DOM/stylesheets, no cyan glow colour, single child, computed filter neutral); screenshots %TEMP%\opencode\logo-anim\shots-qa2 clean on Paper and Ink. Handoff .ai/handoffs/2026-12-28-2308-landing-logo-glow-removed.md. Notes: 22:56 headline session changed #about height; QA CTA-tone probe moved to about top + 40; keep the `.float-logo` anchor, `.float-spin` CSS and trailing IIFE if landing files are rewritten again.


## 2026-12-28 23:32 - Landing hero: flat wordmark + aurora arc name (local only)
- Owner asked for no gradient on "SaralHelp" and an Apple-level aurora gradient on the arc card name (Gold 24K screenshot). landing/index.html lines 86-87: grad-text removed from .hero-word and #heroLineTxt (flat #F5F5F7). landing/landing.css hero block: .grad-text is now the aurora (rose + cyan radial tints over a cyan-azure-iris-orchid-rose-coral-gold-mint-aqua 100deg loop, 400% 100%, auroraSweep 14s linear infinite, seamless); .hero-word color --hero-fg; .hero-line.is-in > span keeps lineIn; .wname .grad-text / .wname.is-in .grad-text use auroraSweep 14s; @keyframes gradSweep kept for #desks .dk-lead only. Forced-colors rule kept. No JS change.
- Verified (23:21/23:27 build): aurora-qa.mjs pass=118 fail=0 (wordmark/line flat, single .grad-text = arc name, aurora bg/size/clip/animation, rotations, reduced motion static, overflowX 0, 0 errors, min stop contrast 7.23:1 on black); screenshots %TEMP%\opencode\aurora (hero-after-1900/1440/390, gold24k-crop-1900, phases.png); landing-fit overflowX 0; gate 1440 dark/light 0 violations (remaining gate contrast violations are the #why carousel session's). Handoff .ai/handoffs/2026-12-28-2332-landing-hero-aurora-name.md. Notes: other sessions saving landing files at 23:21-23:27 - my edits + float-logo verified intact; keep aurora rules and the gradSweep keyframes (dk-lead).


## 2026-12-28 23:41 - Landing #desks v5: scroll-only stage, no pill/autoplay controls, taller cards, faster steps (local only)
- Removed the segmented pill and the autoplay timer / progress bar / pause button (#desks switches on mouse scroll only; tap, swipe and arrow keys just jump the scroll to a step). Track 600svh -> 425svh (65svh per desk), ink blot 1800 -> 1400ms, wallpaper zooms with scroll progress (--f) inside each step. Card row clamp(190px, 32svh, 320px) with heights 84/100/72/94/80%: every card taller.
- Files: landing/index.html (nav.dk-pill removed from #desks), landing/landing.css ("02 six desks" block), landing/landing.js (initScrollScenes desks part).
- Verified: landing-desks-v5-qa.mjs 326/0; landing-gate-rm.mjs GATE DONE 9 axe runs 0 violations 0 page errors; node --check 0; screenshots %TEMP%\opencode\landing-stage5\. Handoff .ai/handoffs/2026-12-28-2341-landing-desks-v5-scroll-only.md.
- Notes: #desksTitle text was changed outside this session; placeholder photos still; #why is being rebuilt by the 23:18 session (initWhyOrbit) and hero typography by the 23:16 session.


## 2026-12-29 00:05 - Landing hero: wordmark -> keyword line gap (local only)
- landing/landing.css only: .hero-line margin-top clamp(14px, 2.7vh, 30px) under @media (min-width: 360px) and (min-height: 640px); base stays clamp(4px, .9vh, 10px) for tiny/short viewports. Gap 25px at 1440x900 (was ~9), 18-27px on normal phones/tablets/desktops, unchanged at 320x568 and 1024x600.
- Verified: hero-gap-check2.mjs (row-rect vs card-rect intersections 0; pre-existing 1024x600 touch unchanged), screenshots %TEMP%\opencode\hero-gap\v2-*.png. Old hero-line-qa.mjs 89/5 (its vertical-only clearance rule at 1440x900 + unchanged 320 case).


## 2026-12-29 00:13 - Landing: section eyebrow labels removed (local only)
- Removed the last two section eyebrows (#news "01 â€” Latest news", #open "04 â€” Start here") from landing/index.html and their unused CSS (.eyebrow, .eyebrow--dk, .n-eyebrow). #desks/#why had none left.
- Verified: landing-gate-rm.mjs GATE DONE 0 violations 0 page errors; screenshots %TEMP%\opencode\eyebrow-rm\. Flag for #why owner: orbit "Open the desk" buttons are 102x40 at 390 (under 44).


## 2026-12-29 00:12 - Landing #why statement heading, 2x orbit strip, Education = courses (local only)
- landing/index.html: #why .ow-top now only h2#whyTitle statement (96 chars) like #about; #why education slide copy = courses (Courses & careers / EDUCATION, meta, desc, Inside Engineering 14 / Computing 3 / Management 10 / Medical 7); hero Education data-line, #about Education card line, #desks Education dk-line and the two Education image alts switched to courses copy. landing/landing.css .ow-* block: .ow-top/.ow-title = .about-h type; pinned statement centred at top; orbit strip 2x (pitch 204-330, plate 112-176, label 16-20, arrows 48-64x76 + 24px svg, radius 36). landing/landing.js initWhyOrbit: incoming plate fades in over the last 28% of its arc so it never crosses the statement.
- Verified: why-v6-qa.mjs pass=478 fail=0 (pinned 1920/1440/1280/1024/1000x660 light+dark, fallback 900/390, mid-transition samples, axe #why 0, page-wide copy checks); landing-fit overflowX 0; landing-gate-rm GATE DONE 0 errors, 0 axe at 1440/390/1440-reduced (320-dark #news facts contrast belongs to the concurrent #news session). Screenshots %TEMP%\opencode\why-aurora\shots. Handoff .ai/handoffs/2026-12-29-0012-landing-why-statement-strip-education.md. Keep: .ow-title statement, the strip sizes, the incoming fade line, hero aurora rules, float-logo anchor/CSS/IIFE.


## 2026-12-29 00:53 - Landing #why orbit typography -> Apple/SF voice (local only)
- landing/landing.css .ow-* block only: sentence case + SF Pro semibold 600 everywhere in the #why orbit scene (removed the carousel's 300/800 uppercase title, 800 number, 700 card name): .ow-l1 clamp(1.25rem,2.1vw,2rem)/600 ink-2, .ow-l2 clamp(2.6rem,5.6vw,5rem)/600 -.032em ink; kicker 12.5px/600; cname 600; num b 600; .ow-ik 11-12px 600 .06em; thumb labels 600. No copy/JS/layout changes.
- Verified: why-type-qa.mjs pass=222 fail=0 (weights/case/tracking/family, title clears card, axe #why 0 at 1920/1440/1280/1024/1000x660 + fallback 900/390); why-v6-qa.mjs 478/0; landing-fit overflowX 0. Screenshots %TEMP%\opencode\why-font\shots. Handoff .ai/handoffs/2026-12-29-0053-landing-why-apple-typography.md. Not re-run: full gate. Other session saved index.html at 00:43:04 - all earlier markers intact.


## 2026-12-29 01:08 - Landing #why orbit strip: flat tiles + 3 visible (local only)
- landing/landing.css .ow-thumb* rules only: .ow-thumb.is-on drop shadow removed -> 1px var(--line) hairline outline (dark rule background only); .ow-thumb-plate drop shadow removed -> flat 4px ring; --pitch clamp(144px, 15.4vw, 236px) so the JS window shows 3 tiles at every pinned size (plates stay 112-176px).
- Verified (01:03 build): why-v6-qa.mjs pass=538 fail=0 (vis === 3 at 1920/1440/1280/1024/1000x660 light+dark, active box-shadow none, outline solid 1px, plate box-shadow ring only, statement/education/plate-fade/fallback/axe #why all pass); landing-fit overflowX 0 at 6 widths. Screenshots %TEMP%\opencode\why-aurora\shots (1440 Paper/Ink, 1920 Paper). Handoff .ai/handoffs/2026-12-29-0108-landing-why-strip-flat-3tiles.md. Not re-run: full gate. Other session saved landing files at 01:05:19; markers re-verified.


## 2026-12-29 01:11 - Landing hero arc name flat white (local only)
- Removed the aurora gradient (.grad-text, auroraSweep) and class from #wheelNameTxt; .wname colour = var(--hero-fg) like the SaralHelp wordmark, wnameIn fade kept. Verified rgb(245,245,247), background none, 0 page errors; screenshot %TEMP%\opencode\wname-white\.


## 2026-12-29 01:21 - Landing #about cards: Wiloke hover effect (local only)
- landing/landing.css #about .acard* rules only: .acard::before tile layer (z 0) + colour transition; copy z 2, media z 1 (filter transition), go disc z 3 (opacity transition), img transition transform .2s linear. Hover: hovered card img scale(1.05) 200ms linear; siblings (.acards:hover .acard:not(:hover) and the :has(.acard:focus-visible) keyboard twin) go colour #F5F5F7, tile/photo filters brightness(.5) saturate(0) contrast(1.2) (+ blur(20px) on media), go disc opacity .22.
- Verified: about-hover-qa.mjs pass=199 fail=0 (1920/1440 Paper+Ink/1280/1024, rest clean, hover/switch/out, keyboard focus parity, reduced motion none, overflowX 0, 0 errors, axe #about 0); about-hero-qa.mjs 455/0; landing-fit overflowX 0. Screenshots %TEMP%\opencode\about-hover\shots. Handoff .ai/handoffs/2026-12-29-0121-landing-about-wiloke-hover.md. Note: arc-name aurora removal at 01:08 was the owner's own request (flat white now) - not reverted.


## 2026-12-29 01:54 - Live header nav: coloured water pill removed (LIVE)
- Owner disliked the coloured glossy "water pill" on the active nav item (News). wp/liquid-glass.css v61 block hides `.nv-water` + `.nv-drop` and marks the current/hover/focus item with a neutral 2px currentColor underline; wp/liquid-glass.js initNvNav returns right after the `.nv-glass` creation (water shader/drop/RAF disabled); wp/saralhelp-liquid-glass-styles.html refs bumped.
- Deployed live: R2 liquid-glass.v61.css + liquid-glass.v27.js, snippet 29 bumped (v60->v61, v26->v27, rebuild_cache), LiteSpeed + CF purged; live /news/ light+dark 18/0 (head refs, water hidden, glass kept, underline, no pill, no errors). Rollback = snippet 29 back to v60/v26 (still on R2). Handoff .ai/handoffs/2026-12-29-0154-live-header-nav-flat-active.md. Landing untouched.


## 2026-12-29 02:12 - Landing #why orbit: new Gemini desk images (local only)
- desk-why-<desk>.webp (960) + -480.webp added under landing/img (84% centre crop of the owner's 2048px Gemini PNGs, sparkle cropped out); #why plates/thumbs + --tint switched to them; #about still uses desk-*-hero.webp so images no longer repeat. Verified in light/dark/mobile, 0 errors; screenshots %TEMP%\opencode\why-new-imgs\.


## 2026-12-29 03:12 - Landing trims: #why kicker + closing links removed, closing headline and logo shifted left (local only)
- landing/index.html: six p.ow-kicker deleted; nav.close-links deleted. landing/landing.css: .ow-kicker/.is-pin .ow-kicker and .close-links* rules deleted; .sec-close .swrap max-width 1660px. landing/landing.js: logo titleDock mx 232/128 with 24px headline clearance clamp.
- Verified: trims-verify.cjs bad=0 (7 viewports), gate GATE DONE 0 violations 0 errors, node --check 0; screenshots %TEMP%\opencode\trims\.


## 2026-12-29 02:31 - Landing hero carousel lower (local only)
- landing/landing.css .wheel rule only: translate `calc(var(--hp, 0) * -4vh + clamp(10px, 2.2svh, 24px))` -> fan + arc name sit 10-24px lower; keyword-line-to-card gap 1920 88 / 1900 38 / 1440 10 / 1366 44 / 1024 83 / 768 233 / 390 161 / 320 92 px; name bottom 29-40px from the hero bottom. Screenshots %TEMP%\opencode\hero-carousel. Handoff .ai/handoffs/2026-12-29-0231-landing-hero-carousel-lower.md. Not deployed/committed. Note: hero-line-qa 4 fails are 320 copy wrap; landing-hero-qa crash is stale .grad-text.


## 2026-12-29 02:37 - Landing hero carousel further down (local only)
- landing/landing.css: .wheel translate shift clamp(28px, 5.4svh, 60px); .wheel-info bottom += clamp(14px, 2.6svh, 28px). Keyword-line-to-card gap 1900x1000 70px, 1440x900 39px (was 16 / -9 originally); arc name 23-38px above the bottom on 1920/1900/1440/1366/1024/768/390/320. Screenshots %TEMP%\opencode\hero-carousel. Handoff .ai/handoffs/2026-12-29-0237-landing-hero-carousel-lower-more.md.


## 2026-12-29 02:50 - Landing SEO foundation (local landing only)
- landing/index.html head: 54-char title, robots index/follow + large image preview, RSS alternate, og:locale en_IN, og:image:type/width/height/alt, twitter title/description/image/alt; JSON-LD now @graph Organization+WebSite+WebPage+ImageObject+ItemList(six desks). Body: header.site-head wraps .topbar+.float-logo, footer.site-foot wraps .end-credit, brand-led sr-only H1, .ow-h spans separated by a space.
- New local files landing/robots.txt, landing/sitemap.xml, landing/llms.txt; dev-server.mjs TYPES adds .txt/.xml (running preview process predates edit -> octet-stream until restart).
- QA: verify.mjs 63/0 pass @1440+390, axe 0 violations (was region x3), layout checks neutral (header 0-high, topbar/float-logo fixed rects unchanged, footer 34/58px, .ow-h whitespace 0 rects), hero/why/closing screenshots reviewed. Not committed; live untouched by this session (separate 02:48 deploy snapshot included the head changes, not the 6-space .ow-h tweak or the 3 new files).

## 2026-12-29 03:00 IST - Landing page DEPLOYED LIVE at https://saralhelp.com/
- Owner: "NOW DEPLOY THE ENTIRE LANDING PAGE". First production deploy of landing/ (was local-only preview).
- Uploaded to MilesWeb ~/public_html via scp from the snapshot in .ai/backups/2026-12-29-landing-deploy/: index.html (81,516 B, sha 0c9620f18dfb), landing.css (73,065 B, sha d5c51ebe1c92), landing.js (61,144 B, sha 2e6bcd501501), img/ (all files), llms.txt. NOT uploaded: landing robots.txt / sitemap.xml (would overwrite WP-wide live files), fonts/ (unreferenced), dev-server.mjs.
- .htaccess: prepended "# BEGIN SaralHelp-landing ... RewriteRule ^$ /index.html [L]" (backup .htaccess.bak-20261229-landing + local .ai/backups/2026-12-29-landing-deploy/htaccess.before|new). Only "/" is rewritten; WP routes untouched.
- Purged LiteSpeed (wp litespeed-purge all) + Cloudflare purge_everything.
- Verified: live GET / = landing (title "SaralHelp - India, made plain | News, Finance, Schemes"), 89/89 local assets 200, 0 page errors, 0 failed requests (Playwright 1440 dark+light, 390 dark), /news/ /finance/ /local/ /travel/ /education/ /schemes/ /about/ /feed/ /wp-json/ /robots.txt /wp-sitemap.xml 200, /sitemap.xml 301 -> /wp-sitemap.xml, /index.php 301 -> /.
- Rollback: cp .htaccess.bak-20261229-landing .htaccess + purge. Handoff .ai/handoffs/2026-12-29-0255-landing-deploy.md. NOTE: mobile-parity session edits to landing.js/css after 02:57 are NOT in this deploy.

## 2026-12-29 ~21:20 - Live header menu = Meniscus liquid tab bar (D-118)
Live on every WP page: media/site/meniscus-nav.v1.css/.js (R2) enqueued by NEW mu-plugin saralhelp-meniscus-nav.php; JS swaps #shPrimaryNav label links for the vanilla-ported Meniscus tab bar (six pillars, aria-current, drag scrub, arrows roving focus; hidden <=900px). WPCode #29 untouched. Landing / unaffected (static topbar). Verified local harness + live /news/ /travel/ /finance/ /about/ light, 0 errors/overflow; details + rollback (delete mu-plugin) in .ai/handoffs/2026-12-29-2130-meniscus-header-nav.md. Original React TSX saved at components/ui/meniscus-liquid-tab-bar.tsx (repo has no React stack; motion npm NOT installed - only the 21st demo needs it).

## 2026-12-29 ~22:10 - Meniscus header v2 LIVE (D-119)
Live bar: meniscus-nav.v2.css (6175 B, sha 8331449c6be6) + meniscus-nav.v2.js (27120 B, sha a2a948447cb8) via mu-plugin (refs bumped v1->v2). The liquid plate now IS the entire header capsule (logo + desks + SF Symbols glyphs + actions on one surface; bead dips the top edge, inset 10px surface). WPCode #29 still untouched. Rollback: mu-plugin refs -> v1 (still on R2) or delete mu-plugin.


## 2026-12-29 23:05 IST - Landing full mobile parity READY (local :8765 only, NOT deployed)
- Owner: mobile must have the same visuals and animations as desktop. Edited landing/landing.js (61,746 B, sha 2A939B4702BD) + landing/landing.css (94,915 B, sha 1D7F3C5AAF9C). index.html unchanged (0c9620f18dfb).
- What changed: hero sticky + scroll drift on every viewport with motion (was >=900px); clip on the fixed hero head; single pin gate `prefers-reduced-motion: no-preference` for #desks + #why (was portrait-only); landscape phone layouts for hero, #desks and #why (sideways desktop-style #why); touch finger sweep drives the magnetic desk-tile spring.
- Verified: 390x844, 375x812, 360x640, 320x568, 414x896, 768x1024, 1024x768, 844x390, 667x375, 1440x900 dark + light at 390/360/320/844/667 -> sticky hero, pins true, pageX 0, 0 page errors; axe full page 0 violations at 390x844, 844x390, 768x1024, 1440x900; reduced motion falls back cleanly; CDP touch test passes (tap-flip, swipe wheel, tap blot, magnet sweep 0.70px, why next, Inside tab).
- Live: https://saralhelp.com/ still serves the 03:00 deploy (landing.css d5c51ebe1c92 / landing.js 2e6bcd501501). Redeploy pending owner approval.
- Handoff .ai/handoffs/2026-12-29-2255-landing-full-mobile-parity.md; screenshots %TEMP%/opencode/parity-final/ + parity/.

- DEPLOYED LIVE 23:10 IST: landing/index.html (0c9620f18dfb) + landing.css (1d7f3c5aaf9c, 94,915 B) + landing.js (2a939b4702bd, 61,746 B) uploaded to ~/public_html, LiteSpeed + Cloudflare purged; live verified 1440x900, 390x844, 844x390, 667x375 (hero sticky, pins, pageX 0, 0 page errors). Snapshot .ai/backups/2026-12-29-landing-mobile-deploy/. Rollback = re-upload the 02:49 css/js (d5c51ebe1c92 / 2e6bcd501501) from .ai/backups/2026-12-29-landing-deploy/ + purge.

- 2026-12-30 00:30 IST - Landing owner review fixes READY local only: index.html 1CA1BCE57DD0 (84,354 B), landing.css 30461DE55170 (103,853 B), landing.js 3A7054A8233E (68,860 B). Removed hamburger/drawer + glass footer; "Open SaralHelp" -> /news/; closing "actually live in." + docked rotating mark on phones; #why card lower on phones (--ow-drop) with ribbon animation verified; About cards = carousel-08 drag-free motion + 2-line copy. Verified 390/375/360/320/414/844x390/768/1440 + axe 0. Live still the 23:04 build. Handoff .ai/handoffs/2026-12-30-0025-landing-owner-review-about-carousel.md.

- 2026-12-30 03:05 IST - Landing SEO complete + LIVE: RankMath 100/100 (28/28), PSI mobile 99 Performance/100/100/100 (LCP 2.0s, TBT 0), PSI desktop 100/100/100/100, Seobility 92% (Meta/Quality/Structure/Links 100; Server 94; External 0% backlinks), GTmetrix 86% Perf / 98% Structure (http). Live files: index.html 075C834B149C, landing.min.css 561F37D4E8DA, landing.min.js 5CF6F5932A0F + 24 new img/*-960/-320 webp + build.mjs; .htaccess backup .htaccess.bak-20261230-seo. Rebuild min assets after any css/js edit: node landing/build.mjs.


## Education Atlas (2026-12-30, appended by education-atlas session)
- `/local/` Education tab SHIPPED + live-verified. 1,026,375 institutions (UDISE+ schools w/ PIN, board schools, AISHE HEIs + NCOG pins) as 689 pin shards + 35 state files + inline index on R2 `media/site/data/edu-atlas/**`. Pipeline `agent/edu-atlas/*.mjs`; deploys `scripts/deploy_edu_{atlas,assets}.mjs`; page patcher `scripts/edu_page16.mjs`; docs `docs/edu-atlas.md`. Commits b0d54aa->0e08255 + coord 1e12f97 (pushed). Open: 450,340 UDISE records without PIN (subdistrict join), HEI courses, AICTE contacts, photos. Full handoff: `.ai/handoffs/2026-12-30-0345-education-atlas-live.md`.
