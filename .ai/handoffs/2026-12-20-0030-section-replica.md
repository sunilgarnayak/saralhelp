# Handoff: news page replicated exactly onto /local/ /finance/ /schemes/ /education/

Date: 2026-12-20 ~00:30 IST
Session: section-replica (this session). No parallel sessions were editing pages 15-20 (verified via COORDINATION.md).

## Original objective
Owner, verbatim: "EXACTLY REPLICATE THE NEWS PAGE AS IT IS TO LOCAL, EDUCATION, SCHEMSS, FINANCE PAGE".

## What the news page consists of (mechanism discovered)
- Page content (wp:html block on page 15) = news masthead markup loading `news-masthead.v11.css` + `news-masthead.v10.js` + `masthead-search.v1.*` (page-level).
- Site-wide WPCode snippet #29 loads section-nav css/js, news-feed css/js, masthead-widgets, hw (horoscope), plate-match, masthead-forecast, page-bg, unslop, news-scroll-morph, news-rewrite, liquid-glass.
- `section-nav.vN.js` builds the sticky category bar from a per-path config (`PAGES`) — /news/ got the India/International region switch, the four pillars got scoped chips; `news-feed.vN.js` mounts from those chips (bails with no chips). All other site-wide scripts mount from elements, no path guards. Therefore: identical markup + identical chip config = identical page.

## Work completed
1. **Pages 16/17/18/19** (Local/Finance/Schemes/Education): replaced `post_content` with page 15's exact markup via REST (WP_USER/WP_APP_PASSWORD from `.env`; POST 200 on all four; `rawLen` 3450 each; old section asset references gone).
2. **`wp/section-nav.js`**: the four paths now share `{ regions: { India, International } }` with /news/ (NEWS_REGIONS const); track aria-label reads "News categories" on regions pages; header comment documents the deliberate deviation. Travel untouched.
3. **Deploy**: uploaded `media/site/section-nav.v14.js` (`put_js.mjs`, status 200, `sameBytes:true`); bumped WPCode #29 v13→v14 with `bump-sectionnav14.php` via `wp eval-file` (updates post 29 AND the `wpcode_snippets` option AND `rebuild_cache()` — the documented gotcha); verified post refs afterwards: only section-nav changed, all other sessions' refs intact (news-feed.v36 etc.). LiteSpeed purge-all (`litespeed_purge_all`) + Cloudflare purge-everything (`cf_purge_all.mjs`, success true).
4. **Repo records**: `wp/saralhelp-news-masthead.html` updated to live v11/v10 URLs + shared-content comment; the four `wp/saralhelp-{local,finance,schemes,education}-masthead.html` files replaced with the replica markup + pointer comments.
5. **Backups**: pre-change live content of pages 15-19 in `.ai/backups/2026-12-20-section-replica/pageNN-<slug>-before.html`.

## Verification (Playwright MCP, live site, headless Chrome)
- **Baseline /news/** and all four replicas at 1440×900: masthead `outerHTML` length 11213 on all five; H1 "India News, Explained Simply / Verified from official sources."; region switch India|International present; 11 India chips (top-stories first); feed mounted with 15-16 cards; reel + sports band + widgets row + horoscope card present; assets loaded = section-nav.v20.css + **section-nav.v14.js** + news-feed.v36.css/.js + news-masthead.v11.css/.js (old per-section assets — finance-masthead.v3.css, local-masthead.*, local-earth.*, schemes/education css — no longer requested). 0 console errors on all five.
- **Mobile** 375×812 (all four replicas): 0 overflow, region visible, feed painted. 320px: 0 overflow on all four.
- **Interactions** (on /finance/): clicking International flips `aria-selected`, swaps chips to the international list, feed re-renders (14 cards) — same as /news/; switched back to India so stored state matches default. Dark theme: plate `rgba(14,29,46,.62)`, body `rgb(7,18,30)` — same tokens as /news/. Region buttons are native `<button>`s, keyboard-focusable.
- **Screenshots**: `shots/replica-{news,finance,local,schemes,education}-1440.png`, `shots/replica-{finance,local,schemes,education}-375.png`, `shots/replica-finance-1440-dark.png` — visually compared: pixel-identical to baseline except the header's active nav pill (correct per-section chrome).

## Known consequences / follow-ups (owner decisions, NOT implemented)
1. **Duplicate content**: five URLs now serve the same news page (same H1, same feed). Per the project's duplicate-content rule the four replicas should get `noindex`, or be differentiated per section later. Titles/descriptions are still the per-page ones ("Finance – SaralHelp").
2. **Removed per-section mastheads**: Local's Earth globe, Finance's tool cards, Schemes/Education card rows are gone from the pages (restorable from backups + R2 assets untouched).
3. Pre-existing (not ours): 2 `<h1>`s on masthead pages (masthead + theme title) — logged in COORDINATION as a shared chrome nit; feed first paint still 7-13s (T-NF-12).

## Exact next actions (if the owner wants changes)
- Per-section hero lines instead of the literal clone: edit each page's `h1-line-1/2` + `hero-line-3` in `wp/saralhelp-<slug>-masthead.html` and re-run `%TEMP%\opencode\deploy_section_replica.mjs` (extend the PAGES array text per page or parametrize).
- noindex on the four replicas: needs an indexing mechanism (theme/SEO plugin or template filter) — ask owner first.
- Rollback: SFTP restore from `.ai/backups/2026-12-20-section-replica/` via REST/WP-CLI + `wp eval-file` bump v14→v13 (or simply re-point #29) + purge.

## Files
- `D:\project\website\wp\section-nav.js` (v14 source, committed)
- `D:\project\website\wp\saralhelp-news-masthead.html`, `wp\saralhelp-{local,finance,schemes,education}-masthead.html`
- `%TEMP%\opencode\{bump-sectionnav14.php, deploy_section_replica.mjs, ls-purge.php}` (scratch deploy scripts, not in repo)
- `.ai/backups/2026-12-20-section-replica/`, `shots/replica-*.png`, `.ai/DECISIONS.md` (D-051), `.ai/COORDINATION.md`
