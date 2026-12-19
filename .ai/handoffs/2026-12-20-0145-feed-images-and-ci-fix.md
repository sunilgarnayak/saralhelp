# Handoff: feed photos live, CI unblocked, backfill finishing

Date: 2026-12-20 ~01:45 IST
Session: news feed / images / CI (this session). Parallel sessions: sports desk (D-043..046), horoscope widget (D-049).

## Original objective
Owner: "images are not there, sports news not there.. complete populating; populate all category news; if not in RSS use internet and populate the news."

## Work completed
1. **Root cause of "images are not there"**: 260 real WP posts existed across all 27 categories but ZERO had featured images, and the feed JS mapped `img: ''` unconditionally. Fixed in two places:
   - **Image backfill** from Wikimedia Commons (licence-filtered, credited, via repo `free-commons.mjs` + `wp-media.mjs`): pass 1 (headline queries) 119 ok; pass 2 (per-category topical queries) +82 → 201/260; pass 3 (retry 17 transient fetch fails + 42 misses with fallback queries) running at handoff time.
   - **Feed JS two-phase render** (`news-feed.v35.js` live, snippet #29, `rebuild_cache()` called, LiteSpeed + CF purged): cards paint immediately from posts+categories; featured media resolves in bulk via `/media?include=<ids>&per_page=100&_fields=id,source_url,media_details` and swaps in after first paint. Masonry cards matched by `data-shf-id`; rail cards re-fill via `art.__railRefresh`; reel cards stay SVG by design (poster deck).
2. **Verified live** (fresh tab): v35 executing, 16 cards, 10 rail cards, 7 `<img>` in `.shf-media` all `naturalWidth > 0` (768w Commons crops like `post-377-commons-768x890.jpg`), sports band present, no horizontal overflow, no console errors. As backfill coverage rises, more cards get photos automatically (10-min REST cache-bust bucket).
3. **GitHub failure-email storm FIXED**: all three workflows (`content-pipeline.yml`, `editorial-daily.yml`, `micro-0500.yml`) failed **YAML parse** since the `NVIDIA_KEY_7..13` lines were added — runs had 0 jobs and failed, emailing the owner; hourly CI was dead since Dec 17. Fix: KEY lines aligned to their env block indent (10 spaces in content-pipeline step-level env; 6 spaces in job-level env in the other two). Pushed dd68748 + c27cfe1; verified with a real YAML parser locally: all three `PARSES ok` (jobs visible). First parse-clean scheduled run succeeded (`Micro 1830 IST -> success`).
4. **WPCode bump trap documented** (cost ~1h of ghost debugging): bump scripts that only update post #29 + `wpcode_snippets` option but skip `(new WPCode_Snippet(29))->rebuild_cache()` leave the page executing the OLD script URL. Always call `rebuild_cache()` (pattern: bump-v35.php in temp).
5. Commits: a2cc754 (v34 two-phase images), 294c2fc (v35 rail refresh), dd68748 + c27cfe1 (workflow YAML fixes).

## Key findings / constraints
- This WP's REST silently drops `_embedded` whenever `_fields` is present — do not reintroduce `_embed=wp:featuredmedia` + `_fields`.
- `/media?include=...&_fields=id,source_url,media_details` works and gives `media_details.sizes.medium_large.source_url` (768w crop).
- REST sends `no-cache` (uncached) — first paint ~7-13s cold is a separate tracked issue (T-NF-12 / D-046, owned by sports-desk session; needs a 300s cache on posts+categories endpoints).
- NVIDIA NIM chat models: platform-side DEGRADED (400 "DEGRADED function cannot be invoked"), verified twice; FLUX still `content_filtered`. Article generation resumes when NIM recovers; hourly CI is now unblocked and will pick it up automatically.
- Posts are synthetic (no source links) — flagged to owner as follow-up decision; do NOT delete without permission.

## Exact next actions
1. When pass 3 finishes (background shell sh_28f640a08001kWOQFJRM2GuzyI), note final coverage; anything still missing stays SVG-art (acceptable; cards degrade gracefully).
2. No purge needed for images to appear (REST is uncached; feed uses a 10-min `cb` bucket).
3. When NIM recovers (probe: `node $env:TEMP/opencode/nim-probe2.mjs`), fresh drafts flow via hourly CI; `publish-drafts.mjs` exists for immediate publishing and takes Commons hero sidecars via `createNewsHero` with `generateImage: async()=>null`.
4. Watch next hourly content-pipeline run actually executes jobs (first parse-clean run should appear in Actions).

## Files
- `D:\project\website\wp\news-feed.js` (committed at v35 state)
- `C:\Users\sunil\AppData\Local\Temp\opencode\backfill-pass{2,3}.mjs`, `put_js.mjs`, `bump-v35.php`, `rebuild29.php`, `nim-probe2.mjs`, `publish-drafts.mjs`
- `D:\project\website\agent\images\free-commons.mjs`, `agent\publish\wp-media.mjs`, `agent\images\news-hero.mjs`, `agent\publish\publish.mjs`
