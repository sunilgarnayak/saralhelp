# Handoff: Landing page DEPLOYED LIVE at https://saralhelp.com/ - 2026-12-29 02:55 IST

## Objective
Owner: "NOW DEPLOY THE ENTIRE LANDING PAGE". First production deploy of the static landing (previously local preview only, `landing/` + dev-server on :8765).

## What is live
- `https://saralhelp.com/` now serves the static landing HTML (not the WordPress posts homepage).
- Uploaded to MilesWeb `~/public_html/` (via scp), from the snapshot saved at `.ai/backups/2026-12-29-landing-deploy/`:
  - `index.html` 81,516 B, sha256 `0c9620f18dfb…` (includes the 02:47:56 SEO session changes: 54-char title, robots index/follow, og/twitter, JSON-LD @graph, `<header class="site-head">` / `<footer class="site-foot">` wrappers, sr-only H1 reword, `.ow-h` span spaces)
  - `landing.css` 73,065 B, sha256 `d5c51ebe1c92…`
  - `landing.js` 61,144 B, sha256 `2e6bcd501501…`
  - `img/` (all 120-ish files from `landing/img`, incl. the 36 owner-supplied Gemini desk-slide images)
  - `llms.txt` 1,232 B (from the SEO session's local file; additive, new URL)
- NOT uploaded: `landing/robots.txt` and `landing/sitemap.xml` (local landing versions would have overwritten live WP-wide `robots.txt` and the `/sitemap.xml` → `/wp-sitemap.xml` sitemap index), `landing/fonts/` (unreferenced by CSS since the system-font switch), `landing/dev-server.mjs` (local tooling).
- `.htaccess`: a block was prepended at the TOP (backup `~/public_html/.htaccess.bak-20261229-landing`; local copies in the backup dir):
  ```apache
  # BEGIN SaralHelp-landing
  <IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteRule ^$ /index.html [L]
  </IfModule>
  # END SaralHelp-landing
  ```
  Only the empty path `/` is rewritten; all other rules (LSCache, WordPress front controller) follow unchanged.
- Purged: LiteSpeed `wp litespeed-purge all` (on the server) + Cloudflare `purge_everything` (200 true, `cf-purge-all.mjs`).

## Verified (after purge)
- `GET https://saralhelp.com/` 200, `text/html`, title "SaralHelp – India, made plain | News, Finance, Schemes", landing.css/landing.js referenced, landing JSON-LD + theme script present, not a WP theme page; repeated requests (3×) stay on the landing (no LiteSpeed/CF cache reverting to the WP home).
- All 89 relative asset URLs referenced by the HTML/srcset: 200 (0 bad).
- Other routes still 200: `/news/` `/finance/` `/local/` `/travel/` `/education/` `/schemes/` `/about/` `/feed/` `/wp-login.php` `/wp-json/wp/v2/posts?per_page=1` `/robots.txt` `/wp-sitemap.xml` `/llms.txt` `/landing.css` `/landing.js`; `/sitemap.xml` 301 → `/wp-sitemap.xml` 200 (normal WP); `/index.php` 301 → `/` (now the landing).
- Playwright (fresh Chrome, live URL): 1440×900 dark + light and 390×844 dark → 1 h1, sections top/about/news/desks/why/open, 0 page errors, 0 failed requests, pageX 0, remote story images + live feeds (news title "West Bengal mine explosion…", hero price line) load. The only images not "complete" are the hidden `loading=lazy` ones (the 6 `.dk-wide` in pinned mode at 1440; the same 15 hidden lazy files at 390 as on local preview — verified identical list locally, pre-existing).
- Live screenshots: `%TEMP%\opencode\img-audit\live-1440-{dark,light}-top.png`, `live-desks-news.png`, `live-desks-schemes.png`, `live-390-dark-top.png`, `live-390-bottom.png`.

## Rollback (one step)
On the server: `cd ~/public_html && cp .htaccess.bak-20261229-landing .htaccess` then `wp litespeed-purge all` + Cloudflare purge → the WordPress homepage returns; the uploaded `index.html`/`landing.css`/`landing.js`/`img/` can stay (inert) or be removed.

## Open / notes
- Concurrent "mobile-parity" session claimed at 02:57 IST it is editing `landing/landing.css` + `landing/landing.js` (pin gate → all widths) - that change landed on disk AFTER the deploy snapshot (`landing.js` now sha `e262787cca50…`, 61,205 B) and is NOT live. Redeploy (scp the changed file + purge) when that work is approved.
- The topbar + closing CTA "Open SaralHelp" still links to `https://saralhelp.com/` - now the landing itself (self-link). "Read today's news" goes to `/news/`. Owner may want the main CTA pointed at `/news/` or another desk.
- WP `show_on_front=posts` homepage is no longer served at `/` (WP admin/editor unaffected; `/wp-json/`, feeds, sitemap intact).
- Landing `robots.txt`/`sitemap.xml` (landing-only local files) not deployed; live robots.txt still allows `/` and points to wp-sitemap.xml (sitemap.xml 301 → wp-sitemap.xml).
- First deploy: `landing/` is now committed to git for the first time (it was untracked).
