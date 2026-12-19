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
- Rendered live page (mudslide): `sh-art-v2` body class ✓, article.v1.css+js enqueued ✓, `article.sh-article-art` ✓, **1 h1** ✓, no `wp-block-post-featured-image`/`wp-post-image` remnants ✓, TOC present ✓, 3 related cards ✓, byline desk ✓, og:image intact ✓.
- R2: all 5 keys 200. Purges: LiteSpeed + CF .com + CF .in all success.
- **CI:** run `50551656236` dispatched on `213d335` — status at handoff time: IN_PROGRESS (check conclusion; previous failures were all pre-`09f1af5` head `e9cc525`).
- **Visual QA matrix (1440/1024/768/375/320 × light/dark, 3 posts):** background subagent `ses_d6f73c681ffeQpvAcL25n2NJvt` — screenshots land in `.ai/qa/article-port-2026-12-20/`. Its FINAL report is the gate for the board FINAL entry.

## Decisions worth knowing
- **No double-hero strategy:** article embeds its own hero; theme chrome removed server-side via `render_block` filter (CSS-hiding alone left a hidden duplicate h1 in the DOM).
- **Own mu-plugin, not WPCode #29** (no cache-bump race); gated on a content marker so the other ~35 live posts keep the old styling untouched until their drafts are re-rendered.
- **Legacy harmony:** `.sh-article-art` re-maps `--sh-*` vars to D-066 tokens so existing `sh-viz`/`sh-faq-item`/`sh-upsc-*` markup inherits the palette; AI newsroom's staged `news-visuals.v5.css` (flip HELD until this session's board FINAL) covers the same classes from their side.
- **Related fallback:** sparse categories get any-category latest posts so the rail never starves.

## Open items / next actions
1. Confirm CI run `50551656236` conclusion (green → pipeline recovered; red → pull the failing step log, first suspect per-step timeout vs 20-row batches).
2. Collect QA subagent report → fix any finding → post **board FINAL** (unblocks AI newsroom's news-visuals v5 flip: one-line mu-plugin bump + purge).
3. Remaining ~35 published posts stay on old styling until their draft JSONs are (re)published — rerender utility exists for when drafts carry `wp_post_id`.
4. Gap categories (schemes-policy, tech-cyber, …) = AI newsroom lane (real RSS feed publishing); /news/ feed grid fix = plasma lane.

## Rollback
Delete `wp-content/mu-plugins/saralhelp-article-skin.php` on milesweb → old styling returns (new post_content markup is inert without the skin). R2 keys are new and immutable; nothing was overwritten.
