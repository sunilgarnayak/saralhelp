# Project State — Website (News / Finance / Local / Education)

> **Superseded scope (D-006, 2026-12-17):** This repo now follows `SaralHelp Master Blueprint v2 (AI Agent Edition).md` as the binding operating manual — brand **SaralHelp**, six pillars (News, Finance, Schemes, Education, Local, Travel), visual direction "quiet newsroom" (Blueprint §12), stack WordPress on MilesWeb + Cloudflare + GitHub Actions + jsDelivr + NVIDIA NIM. Everything below the "Infrastructure setup" section describes the **legacy** four-section preview and is kept only until the quiet-newsroom front page replaces it.

## Infrastructure setup (D-006, in progress 2026-12-17)

| Item | Status |
|---|---|
| Local tooling | `git 2.56.1`, `gh 2.106.1` installed via winget (`C:\Program Files\Git\cmd`, `C:\Program Files\GitHub CLI`); `node v26.15.0` at `C:\Program Files\nodejs` (not on PATH by default). Not on PATH in already-open shells — prepend those dirs. |
| Git repo | `main` @ `1146df0` (initial commit, 67 files: site preview, `agent/*`, `data/images/{catalogue,embeddings,requests 001-006}`, workflows, `.ai`), pushed to `origin https://github.com/sunilgarnayak/saralhelp.git` (verified `refs/heads/main` = 1146df0); local identity `sunilgarnayak <sunilgarnayak@users.noreply.github.com>`; GCM holds the github.com credential; `.env` / `inbox/` / `node_modules/` gitignored |
| Repo skeleton | `.gitignore`, `.env.example` (all Blueprint §10 + §13.10 names), `README.md` setup steps, Blueprint §1.1 directories created |
| GitHub | Public repo `sunilgarnayak/saralhelp` created + pushed (2026-12-17, `main` = `1146df0`). Actions secrets set by the Cloudflare/MilesWeb session: `NVIDIA_KEY_1..6`, `WP_BASE_URL`, `WP_USER`, `WP_APP_PASSWORD`, `R2_ACCOUNT_ID`, `R2_BUCKET`, `MASTERS_DIR`; CF/R2/media/API secrets still empty. `gh` CLI not authenticated (git push uses GCM) |
| Cloudflare | **Account `fde6eb27daa44e08130ffebf31bee13a` (Garnayak.sunil@gmail.com) cleaned (2026-12-17):** all 7 Workers, D1 `saralhelp-etl`, 2 Turnstile widgets, Worker subdomain, Pages project `saralhelp-news` (+165 deployments) deleted — API sweep shows 0 of everything. **Zones:** this account has **0 zones**, but `saralhelp.com` and `saralhelp.in` are delegated to `clara`/`luke.ns.cloudflare.com` and those NS answer authoritatively (A → `45.199.139.30` DNS-only) → both zones live in **another Cloudflare account/login** we don't have. No API token yet — cache rules, proxy, SSL mode all pending |
| MilesWeb WordPress | **Origin findings (2026-12-17):** `45.199.139.30` = `eclipse.herosite.pro`, LiteSpeed; `http://saralhelp.com/` and `/wp-json/` return **404** (no WP mapped at root yet); HTTPS serves a **self-signed cert** (`CN=eclipse`), so Cloudflare Full (strict) cannot work until a trusted/origin cert is installed. Need WP install + Editor Application Password |

## Image catalogue (Blueprint §13) — in progress 2026-12-17 (D-007, D-008, D-009, D-010)

| Piece | State |
|---|---|
| Pipeline code | `agent/config/image-taxonomy.yaml` (19 cats / 117 subjects parsed from §13.2), `agent/lib/{env,taxonomy,nvidia}.mjs` (NIM client: 6 rotating keys from `.env` `NVIDIA_KEY_1..6`, retries, `VL_MODEL`/`EMBED_MODEL`/`ULTRA_MODEL`), `agent/images/prompts.mjs` (§13.5 template), `agent/images/plan-batch.mjs` (ultra planner → 10 gap subjects × 4, text-hygiene rules, request ids `p_{(N-1)*40+1}`..), `agent/images/catalogue.mjs` (gaps [round-robin next_batch]/stats/ingest/ingest-batch [parallel QA, `QA_CONCURRENCY`=4, serialised commits]/recheck), `agent/images/generate-nvidia.mjs` (D-008: NVIDIA `flux-3-image-klein` at 1280×720, 6 key workers, letterbox guard ×3, skips catalogue-accepted requests) |
| Plans | `data/images/requests/batch-001.json` .. `batch-006.json` (40 requests each, p_0001..p_0240) + `inbox/queue/batch-00N/p_XXXX.txt`; re-rolled prompts patched in temp scripts `%TEMP%\opencode\nv\patch-*.mjs` (not in repo); probe helpers `flux-batch-probe.mjs`, `qa-multi.mjs` (D-010) |
| Catalogue | **244 records / 244 vectors** (`data/images/catalogue.json`, `data/images/embeddings.json`, 6.01 MB), **all `flux-3-image-klein (NVIDIA)`**. **55 subjects at ≥4**; 6 with <4: economy-banking/bank-counter 1, law/courtroom-empty 1, law/legal-documents-pen 1, law/court-building-exterior-generic 1 (recovered raws from the other session), tech-cyber/data-centre-racks 3, energy-fuel/cng-station 3; 56 subjects at 0. `recheck` → checked=244 missing_files=0 |
| Batches done (001–006, all 40/40 resolved) | 001: law/court-gavel, parliament-politics/ballot-box-voting-booth, schemes-welfare/ration-shop-grains, agriculture-mandi/mandi-vegetables, weather/monsoon-rain-street, education-jobs/exam-hall-empty-desks, economy-banking/rupee-notes-coins, bullion/gold-bars, energy-fuel/petrol-pump-generic, travel-rail-road/train-platform-generic. 002: law/scales-of-justice, civic-local/road-repair, markets/bull-bear-statues-generic, companies/factory-floor, weather/dark-clouds-field, horoscope-panchang/diya-flame. 003: bullion/gold-coins, civic-local/bus-stop, companies/boardroom-empty, economy-banking/atm-hand, education-jobs/coaching-notes-desk, entertainment/cinema-hall-seats-empty, horoscope-panchang/marigold-garland, agriculture-mandi/cotton-field, international/airport-runway-generic. 004: agriculture-mandi/fruit-market, bullion/jewellery-shop-counter-generic, civic-local/garbage-collection, companies/office-towers-skyline-generic, economy-banking/fd-passbook-desk, education-jobs/graduation-caps-generic, energy-fuel/ev-charging-generic, entertainment/concert-stage-empty, horoscope-panchang/moon-phases-flat, international/container-port-cranes. 005: agriculture-mandi/grain-sacks-market, bullion/silver-bars, civic-local/government-school-classroom, companies/startup-desk-laptops, economy-banking/loan-documents-keys, education-jobs/job-interview-room-empty, energy-fuel/fuel-nozzle-closeup, entertainment/film-reel-clapperboard, horoscope-panchang/rangoli-floor, international/diplomatic-table-flags-neutral. 006: agriculture-mandi/onion-pile, civic-local/municipal-office, companies/warehouse-logistics, economy-banking/rbi-style-bank-building-generic, education-jobs/library-shelves, energy-fuel/power-lines-evening, entertainment/ott-tv-remote, horoscope-panchang/temple-bells, international/globe-map-flat, law/law-books-shelf |
| Masters / media | Masters `D:\saralhelp-masters\<category>\<subject>\<utc-ts>-<id>.jpg` (never public); processed `D:\saralhelp-media\catalogue\<category>\<subject>\<id>--{hero.webp,thumb.webp,og.jpg}`; URLs `/media/catalogue/...` (relative until `MEDIA_BASE_URL` + R2/SFTP upload exist) |
| Rejects | `inbox/rejected/<file>-<ts>/reason.txt`; accepted inbox files archived in `inbox/done/` (flat, incl. stale Arena `p_000*.png` and recovered `raw-*`) |
| Open | Next batch = `catalogue.mjs gaps` → `next_batch` (agriculture-mandi/paddy-field, civic-local/public-hospital-corridor, economy-banking/upi-phone-scan-hand, education-jobs/resume-pen-desk, energy-fuel/solar-panels-field, horoscope-panchang/zodiac-wheel-flat, international/world-map-trade-routes-flat, law/lawyer-desk-hands, markets/calculator-charts-desk, mutual-funds-insurance/health-insurance-stethoscope-papers). R2/SFTP upload + `MEDIA_BASE_URL`; `embeddings.json` 6 MB at 244 vectors (~25 KB/vector) — compact before ~500 records. |
| Merge recovery (done) | image-inventory session's 8 recovered raws (`D:\saralhelp-masters\recovered\`, manifest.json): 6 accepted, 2 rejected (mandi crates-empty-morning: hero >150 KB; train-platform platform-morning-empty: text flag). That session stopped image work. COORDINATION.md updated. |
| Lessons (D-009, D-010) | Flux content filters: "brick" → use "stone", "hand-truck", and flaky filters on ordinary prompts; pillarboxed outputs → 1280×720 + letterbox guard retry (classroom "tall window" prompts tend to frame); Indian scenes get wall posters/signage → "bare walls", "unmarked", "blank face"; say "plain unmarked … no printing / no stamping / no labels / no writing"; passbook needs "bank passbook with a plain dark blue cover" else QA sees a notebook; flags are QA-flagged even when "neutral" → diplomatic table uses **empty** brass flag stands; hero >150 KB hits fine textures (jute, coins, powders, fields, gravel) → simplify surfaces; QA re-rolls are stochastic (same prompt can pass next time); **probe candidate prompts with `flux-batch-probe.mjs` + `qa-multi.mjs` (D-010) before patching**. **Never run `generate-nvidia` while `ingest-batch` is running** (pending check races file moves). |
| WordPress | DONE by Cloudflare/MilesWeb session (~03:45 IST): WP 7.2 at https://saralhelp.com (public_html, LiteSpeed, PHP 8.2.36, TLS OK), permalinks Post name, LiteSpeed Cache active, Editor `saralhelp-bot` + Application Password in `.env` (`WP_BASE_URL`, `WP_USER`, `WP_APP_PASSWORD`); REST Basic auth verified on posts/pages; `/wp-json/wp/v2/users*` is host WAF-403. DNS still A `45.199.139.30`; Cloudflare zone still not in logged-in CF account |

---

- **Last updated:** 2026-12-17
- **Status:** **Editorial "ink and Fluent blue" front-page preview built (D-005) and QA'd** (`index.html`, `styles.css`, `assets/`). Production stack (T-01), real brand/audience confirmation, and real content/data (T-03) remain open.
- **Location:** `D:\project\website`
- **Stack:** Preview = static HTML/CSS, no dependencies, no JS, no build step. Production = not chosen yet (T-01).
- **Design direction:** D-005 (visual world) on D-003 + D-004 Fluent 2 foundations. Deep brandWeb ink masthead (`#061724`) with serif "Newsroom." wordmark, desk list and one "Demo preview" chip; light neutral canvas with three photo-led cards; self-hosted Source Serif 4 for wordmark/h1/card headlines, Segoe UI for everything else; brandWeb accent only on desk tags and the wordmark dot. Dark theme follows `prefers-color-scheme`.
- **Content/data:** No real content yet. Preview uses three illustrative sample stories and CC0 StockSnap placeholder photos (`assets/CREDITS.md`), visibly labelled demo ("Demo preview" chip, "Sample content for design preview", "Sample story" per card, "Byline and date to be added" footers, `data-status="demo"`), and is `noindex, nofollow`. Never publish as real content.

## What exists

| Path | Purpose |
|---|---|
| `AGENTS.md` | Project-specific instructions (extends global `~/.config/opencode/AGENTS.md`) |
| `PRODUCT.md` | Product truth record; explicit-brief assumptions labelled, demo placeholders and font/photo licences noted |
| `opencode.json` | Project OpenCode config: Playwright MCP server (headless Chrome via npx) |
| `index.html` | Editorial front-page preview: ink masthead, "Latest news" page head, 3 photo-led news cards, footer disclaimer |
| `styles.css` | Fluent 2 tokens (light/dark) + ink masthead tokens, serif display type, responsive grid (1 / 2+wide / 3), card, skip-link, focus styles |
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
| ≥1024px | 3 equal cards in one row, 24px gap | 1024: 309px ×3; 1440/1920: 384px ×3; card top at y=287 @1440, row ends ≈836 (< 900 fold) |
| 768–1023px | 2 cards in first row + third card full-width, image-left / body-right | 768: 348px + 348px (520h), wide third 720×290; 900: 414px + 414px (564h), wide third 852×282; 1023: 475.5px + 475.5px, wide third 975px |
| <768px | single column, 16px gutters, 20px gap | 375: 343px wide; 320: 288px wide; no overflow |

Page head note (date + sample-content line): left-aligned at 768–1023px (flush when it wraps under the dek at ~768–880px; sits right on the dek row at ≥900px), right-aligned at ≥1024px.

## Verified (2026-12-17, final build incl. tablet note fix, Playwright MCP headless Chrome)

- **Screenshots reviewed** in `C:\Users\sunil\OneDrive\ドキュメント\Default Project\.playwright-mcp\`: `editorial-news-1440-light.png`, `-1024-light`, `-900-light`, `-768-light`, `-375-light`, `-320-light`, `-1440-dark`, `-1024-dark`, `-768-dark`, `-375-dark`, `-320-dark`, `-1440-focus-skip`, `-1440-focus-brand`. In-app browser tab `tab_b75adc57-e6f4-41f2-bf18-c4f33ca3bf37` shows the final build at `http://127.0.0.1:4173/`.
- **Overflow sweep:** `scrollWidth == viewport width` at 320/375/600/767/768/900/1023/1024/1440/1920; no element overflows viewport; no clipped text; grid resolves 1 col <768, 2+wide 768–1023, 3 equal ≥1024; all 3 images loaded (960×640 natural).
- **Fonts:** `document.fonts.status = loaded`, `Source Serif 4` check true; h1 36px @320/375 → 40.9 @768 → 46.5 @1024 → 55.7 @1440 → 56 @1920; card title 24px → 26px ≥1024.
- **Contrast (computed, alpha-composited over effective backgrounds):** all 27 text elements pass AA. Light minimum **5.68:1** (footer disclaimer / sample label 6.19, desk tag 5.95, title 15.52, summary 10.05, ink masthead muted desks 10.71). Dark minimum **6.48:1** (sample label & card footer on `#292929`; desk tag 6.62, title 14.55, summary 10.01).
- **Axe-core 4.10.3** (injected in browser): **0 violations, 35 passes, 0 incomplete** at 1440×900 light and 375×812 dark (wcag2a/2aa/21a/21aa + best-practice).
- **Console/network (fresh load):** 0 console errors/warnings; 6 requests all 200 (`/`, `styles.css`, woff2 font, 3 JPEGs); favicon handled by inline `data:,`.
- **Keyboard:** Tab 1 → centered skip link at top 16px, 2px black outline; Enter → `#main-content`, focus on `MAIN`; fresh load 2× Tab → brand link with 2px white outline (offset 4px) on ink. No traps.
- **Performance diagnostic (fresh local unthrottled Chrome, single run — not field data):** LCP ≈ 48ms (first card image, `fetchpriority="high"`), CLS 0, DOMContentLoaded ≈ 11ms, load ≈ 13ms, TTFB ≈ 2ms. Transfer ≈ 450KB total: HTML 5KB, CSS 11.3KB, font 119.8KB, images 72.3 + 135.3 + 106.3KB.
- **Impeccable detector:** `impeccable detect --json index.html styles.css` → `[]`, exit 0.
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

- **Skill `gemini-watermark-remover`** (global `C:\Users\sunil\.config\opencode\skills\gemini-watermark-remover\`, from `GargantuaX/gemini-watermark-remover` v1.0.48, MIT): removes the visible Gemini sparkle watermark from local images; does not touch SynthID/invisible provenance. Backed by npm-global `@pilio/gemini-watermark-remover@1.0.48` + `sharp@0.34.5` (`%APPDATA%\npm\gwr.cmd`, user PATH). The skill was copied from the v1.0.48 tag because the `skills` CLI needs `git` (not installed); `scripts/run.mjs` carries a local patch so it also resolves the npm-global `bin/gwr.mjs` when `%APPDATA%\npm` is absent from the agent shell PATH — re-apply it if the skill is updated. Verified on upstream `docs/demo-before.webp` → `demo-clean.webp` (48×48 watermark at 981,928 removed, `qualityStatus: clean`, corner crop visually clean).
- Usage: `node C:\Users\sunil\.config\opencode\skills\gemini-watermark-remover\scripts\run.mjs remove <input> --output <out>` (or `<input-dir> --out-dir <dir>`; `--json` gives verbose diagnostics; `--overwrite` replaces the input in place).

## Current live WP site (2026-12-18, D-011..D-024)

- **Live:** `https://saralhelp.com` — WP 7.2 on MilesWeb behind Cloudflare; blank section pages + legal pages (IDs 15–27) all 200; 18 categories (Economy 30 and Sports 29 added today); 0 published posts.
- **Site chrome:** Liquid Glass v9 header/footer/search spotlight (`media/site/liquid-glass.v9.css\|.js`, WPCode #29/#30/#31) with theme toggle (`html[data-theme]`, localStorage `sh-lg-headers-theme`) and no-GPU fallback (D-016).
- **News masthead (D-019..D-024):** V6 "Centered Editorial & Latest-News Arc Ribbon" live on `/news/` — `wp/news-masthead.css/.js` → `media/site/news-masthead.v6.css/.js` on R2; markup in page 15 `wp:html` block. Live-verified 1440/1176/768/375, light and dark: three-line hero ("India News, Explained Simply" + a vivid category gradient + dek), 300/261 px news-only search (17 category suggestions incl Sports, `post_type=post`), 3-card carousel parked right (1 card on phones) with the focused category's illustration crossfading behind the veils (`media/site/news-art.<slug>.v2.webp`, WebP q90 68-91 KB), 262 px cards in a 290 px stage, slider under the front card. Loader calls every category with `orderby=date&order=desc`. The arc, art and slider hide while the site has 0 posts; each category's newest post appears automatically once published.
- **Deploy pattern for masthead edits:** edit `wp/news-masthead.*` → run `%TEMP%\opencode\upload_news_masthead.mjs vN` → bump the two URLs in `wp/saralhelp-news-masthead.html` → run `%TEMP%\opencode\deploy_news_masthead.mjs` (REST POST page 15 + link check).
- **Layout spec (2026-12-18):** `.ai/DESIGN_SPEC.md` — masthead plate = **1200px outer / 1120px content**; the same 1200/1120 column is binding for every page, header and footer so the site is uniform. Applied to site chrome (D-026): capsule 1200 in both states, footer shell+container, `--sh-page-*` tokens, scoped WP neutralisers. **Deploy staged:** `liquid-glass.v10.*` on R2, repo styles snippet bumped — **WPCode #29 still serves v9 URLs** (needs wp-admin; REST unavailable to the editor account). Live unchanged until that one snippet is updated + purged.
- **Local masthead surface (2026-12-18):** standalone page `%TEMP%\opencode\news-preview\masthead.html` at `http://127.0.0.1:4174/masthead.html` — masthead only (no site header/nav/footer), demo API, Light/Dark toggle, local demo badge. This is where masthead iteration happens; do **not** deploy unless the user asks. `%TEMP%\opencode\build_masthead_preview.mjs` rebuilds it from `wp/saralhelp-news-masthead.html` after CSS/JS/HTML edits.
- **Finance masthead v1 (D-025, 2026-12-18, local only):** `wp/finance-masthead.css` + `wp/saralhelp-finance-masthead.html` reuse the News plate (1200/1120); static hero/search/5 tool cards/5 topic links, education-only disclaimer, no data/rates/schema. Local preview `http://127.0.0.1:4174/finance.html` (builder `%TEMP%\opencode\build_finance_preview.mjs`); verified no overflow 1440/768/375/320, dark ok, 0 console errors. Not deployed.

## How to run/test

- **Local preview (currently running):** Node static server on `http://127.0.0.1:4173/` (script `%TEMP%\website-preview-server.js`, started with `Start-Process -FilePath "C:\Program Files\nodejs\node.exe" -ArgumentList "$env:TEMP\website-preview-server.js" -WorkingDirectory "D:\project\website" -WindowStyle Hidden -PassThru`; stop with `Stop-Process -Id <PID> -Force`). Equivalent: `C:\Program Files\nodejs\npx.cmd -y http-server -p 4173` from `D:\project\website`, or open `index.html` directly.
- **QA:** Playwright MCP (`playwright`) + in-app browser (`browser` tab `tab_b75adc57-e6f4-41f2-bf18-c4f33ca3bf37`); axe-core 4.10.3 via jsDelivr in `browser_evaluate`.







## Remote WordPress access (2026-12-18)

- **SSH:** `ssh milesweb` (alias in `C:\Users\sunil\.ssh\config`, host `45.199.139.30`, port 22, user `saralhel1`, key `C:\Users\sunil\.ssh\milesweb_ed25519`). Public key installed via mPanel → Developer Tools → SSH Keys (`saralhelp-agent 2026-12-18`, SHA256:pxQUtLQXBR9w2n3HbzvgSjJVK6Hjn41m2XKNgMpZfeE).
- **WordPress:** root `/var/www/fe0e50e5-1f82-4aa1-a7d1-9efa1572010e/public_html`; WP-CLI `/usr/bin/wp`; WP 7.2, PHP 8.2.36. Active plugins: litespeed-cache, wp-cli-login-server, insert-headers-and-footers; theme ipsum.
- **Examples:** `ssh milesweb "wp --path=\$HOME/public_html core version"`; `ssh milesweb "wp --path=\$HOME/public_html plugin list --status=active"`; `sftp milesweb`.
- `.env` `SFTP_*` now populated; private key is local only.
