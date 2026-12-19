# Handoff — D-066 article port: design → live deploy (takeover/COMPLETE session)

**Date:** 2026-12-20 ~23:50 IST · **Session:** takeover/COMPLETE (ses_d7011d78bffeU5BaGGfFh3yn0L) · **Commit:** `213d335` (main, pushed)

## Original objective
Overnight owner directive: port the approved D "Fluent Cards" post template into `wp/article-template.html`, deploy it live, re-render live posts, verify rendered at 1440/1024/768/375/320 light+dark, keep categories/feeds + pipeline green, fix the CI failure. Mid-flight supersede (owner): **"MATCH THE THEME OF https://saralhelp.com/news/#feed/top-stories"** — D-065 warm-paper palette replaced by the live newsroom theme (D-066, commit `448874d` = new source of truth).

## Work completed
1. **Template** — `wp/article-template.html` rewritten to the D structure with renderer placeholders: `POST_TITLE, HERO_HTML, UPDATED_HTML, DESK_BYLINE, TOC_HTML, RELATED_HTML, EXTRA_SECTIONS_HTML, CREDIT_HTML` (existing `CATEGORY_SLUG, CLUSTER_ID, PUBLISHED_*, FAQ_ITEMS_HTML, VISUALS_HTML, ...` unchanged). Renderer throws on unfilled placeholders.
2. **Renderer** — `agent/publish/publish.mjs`: placeholder builders (hero figure from `hero_image.url_hero`, TOC from section ids `sha-take/sha-s2/sha-s3/sha-faq-h`, desk byline "SaralHelp News Bureau", extra sections from `sec.slice(2)`, credit line); removed the old `<div class="sh-impact-card">` anchor hack; `fetchRelated()` (same-category per_page=5 → 3 cards, **any-category fallback when <2**, dek from `meta._sh_card`, image via `_embed`); wired into `publishDraft`; exported `wpApi`.
3. **Skin** — `wp/article-skin.css` (27 KB, D-066: Titan White canvas `#f8f8ff`/`#07121e` + fixed radial washes, glass cards `blur(18px) saturate(1.6)` + sheen/edge/hi shadows, accent `#0b5fff`/`#5b9bff`, zero decorative icons, whole-rail sticky scrollport, TOC static inside rail, related = feed-card pattern image-on-top + chip pill, UPSC glass card w/ centred serif heading, impact ink card + CTA pill, FAQ 2-col grid, Selawik UI @font-face, `prefers-reduced-motion`, 320px reflow, mobile `display:contents` + curated order). `wp/article-skin.js` (2.3 KB): `--sha-shell-h` measure of floating masthead + TOC scroll-spy/count/progress fill (UPSC dialog stays owned by `news-rewrite.v2.js`).
4. **R2** — `media/site/article.v1.css`, `article.v1.js`, `fonts/selawik-latin-{400,600,700}-normal.woff2` all uploaded via `putR2Object` and verified 200 with correct content-types.
5. **Mu-plugin** — `mu-plugins/saralhelp-article-skin.php` deployed to `wp-content/mu-plugins/` (scp, php -l clean): adds body class `sh-art-v2` only when content contains `sh-article-art`, enqueues article.v1.css/js (defer), and `render_block`-strips theme `core/post-title`, `core/post-featured-image`, `core/post-date`, `core/post-terms` on ported posts (fixes the double-h1 double-hero).
6. **Re-render** — new `agent/publish/rerender-article.mjs` (rebuilds published posts from `state/drafts/*.json` + `.image.json` via REST content PUT; never touches title/slug/status). Ran for posts **1126 (mudslide), 1129 (luigi), 1132 (ukraine)**: 37–41 KB content each, 3 related cards each. Purged LiteSpeed (`wp litespeed-purge all`) + both CF zones.
7. **CI fix** — root cause of 4-run failure chain: `chatJson`'s provider-failure break-regex didn't match the new DEGRADED memo error text, so memoised-DEGRADED models burned the in-model JSON retry ×2 (lightning-30b 400 DEGRADED, function id `948fe171-…`) before falling through, blowing the 120 s step budget. `ai.mjs` now treats `DEGRADED upstream` like HTTP errors (immediate chain fall-through). Batch 60→20 + dead-model removal were already on main via `09f1af5` (AI newsroom lane).

## Verification performed
- Dry-run render of all 3 drafts: hero/toc/byline/h1=1/upsc/impact present, **0 unfilled placeholders**, 3/3 clean.
- Rendered live page (mudslide): `sh-art-v2` body class ✓, article skin css+js enqueued ✓, `article.sh-article-art` ✓, **1 h1** ✓, no `wp-block-post-featured-image`/`wp-post-image` remnants ✓, TOC present ✓, 3 related cards ✓, byline desk ✓, og:image intact ✓.
- **QA subagent matrix (30 loads: 3 posts × 1440/1024/768/375/320 × light/dark)** — PASS on console/requests, single h1, TOC spy/count/fill, rail scrollport, mobile order, keyboard+dialog (open, close button, Escape), fonts (Selawik + Source Serif 4), og:image. Screenshots `.ai/qa/article-port-2026-12-20/`. Two bugs found and **fixed** (see below).
- **post-template session independent verify round 1 (ses_d6fe92c…):** 4 defects — all **fixed**: WP constrained-layout squeeze (article was 623px → 1152/1120 max), sticky rail under floating header (`--sha-shell-h` now measures `.sh-lg-header`), byline `<br>` wraps (single-line template + br guard), related cards without images (`_fields` was stripping `_embedded` from REST — removed; pool prefers image-bearing posts).
- **verify round 2:** 3 defects — all **fixed**: stray theme meta-separator dot above hero (theme flex-group paragraphs hidden on `sh-art-v2`; render_block had already removed the date/terms so `:has` couldn't match), wpautop `<br>` inside related cards (markup now single-line + br guard; heights 562→355/379), double-escaped category labels (REST titles/names entity-decoded before esc). Polish: top dead-space collapsed (heroTop 224→118).
- Sticky-rail note: the live header **shrinks 82→60 when pinned**; `--sha-shell-h` tracks it via ResizeObserver, so the rail pins at 60+16=76 — correct behaviour, not a defect.
- R2: every version a NEW key (article.v1→v8.css, article.v1→v3.js, fonts) — nothing overwritten. Purges: LiteSpeed + CF .com + CF .in after every asset/content change.
- **CI:** run `50551656236` on `213d335` in_progress ~40 min at handoff time. **Resolved since:** scheduled run on `618e412` = **full pipeline SUCCESS** (triage chain recovered post-fix); a later `75dcddf` failure was the healthcheck job's on-demand-image-selector self-test (image lane, not this fix). Board FINAL posted 05:30 IST (`6a070b6`); gate owner (post-template session) signed off round 3 PASS on all 10 width×theme combos — news-visuals v5 flip unblocked.

## Decisions worth knowing
- **No double-hero strategy:** article embeds its own hero; theme chrome removed server-side via `render_block` filter (CSS-hiding alone left a hidden duplicate h1 in the DOM).
- **Own mu-plugin, not WPCode #29** (no cache-bump race); gated on a content marker so the other ~35 live posts keep the old styling untouched until their drafts are re-rendered.
- **Legacy harmony:** `.sh-article-art` re-maps `--sh-*` vars to D-066 tokens so existing `sh-viz`/`sh-faq-item`/`sh-upsc-*` markup inherits the palette; AI newsroom's staged `news-visuals.v5.css` (flip HELD until this session's board FINAL) covers the same classes from their side.
- **Related fallback:** sparse categories get any-category latest posts so the rail never starves.

## Open items / next actions
1. ~~CI run `50551656236`~~ **Resolved:** full pipeline green on `618e412`; watch the hourly scheduled runs — if the generate step hangs >60 min repeatedly, add a `timeout-minutes` guard to the workflow (currently absent).
2. ~~Gate~~ **PASS** (round 3, post-template session). Later `article.v*.css` bumps or mass re-renders → re-ping ses_d6fe92c… for a fresh gate.
3. Remaining ~50 published posts stay on old styling until their draft JSONs are (re)published — rerender utility exists for when drafts carry `wp_post_id`.
4. Hero generator: draft sidecars now rotate clean hero variants (v6) via AI newsroom; if a future sidecar carries a typographic card again, the article will double the H1 — generator fix belongs to AI newsroom (on-demand.mjs).
5. Healthcheck job failing at on-demand-image-selector self-test (75dcddf) — image lane owner to check (NVIDIA blank-JPEG guard suspicion).
6. Gap categories (schemes-policy, tech-cyber, …) = AI newsroom lane (real RSS feed publishing); /news/ feed grid fix = plasma lane.

## Rollback
Delete `wp-content/mu-plugins/saralhelp-article-skin.php` on milesweb → old styling returns (new post_content markup is inert without the skin). R2 keys are new and immutable; nothing was overwritten.
