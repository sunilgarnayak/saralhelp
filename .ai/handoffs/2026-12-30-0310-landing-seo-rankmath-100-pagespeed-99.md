# Handoff - Landing SEO: RankMath 100/100, PageSpeed mobile 99 / desktop 100, Seobility 92%

## Objective
Owner: fix every error shown by Rank Math SEO Analyzer, Google PageSpeed/Lighthouse, Seobility, SEO Site Checkup, GTmetrix, Website Grader and AIOSEO analyzer; deploy multi-agent with SEO skills; score 100 everywhere possible.

## What changed (live)
- `landing/index.html`: alt text on all 86 images (62 previously `alt=""`); H1 -> "India, made plain: news, finance, gold, trains, exams, schemes"; unique desk anchors ("Open the News desk" x12); footer adds About SaralHelp (internal, 10 internal links) + official portals (India.gov.in, RBI, SEBI) + share links (WhatsApp, X); og/twitter image + JSON-LD primaryImage -> `/img/latest-news-headlines-india-1600.webp` (1600x900) with matching alt/caption; WebPage `datePublished`/`dateModified`; references `landing.min.css` / `landing.min.js`; hero wallpapers 2-12 use `data-src`/`data-srcset` (960w/1600w srcset on active); hero card images get `srcset` (-320/-560) + `sizes`, first card `fetchpriority=high`; WordPress feed images point at sized files (-300x169, -150x150, -768x432 with srcset).
- `landing/landing.css`: ring rotation uses `transform` (JS) not `--rot`; `.hflip` one composited transform (`--ry`/`--sc` vars); `.rv` reveal without blur; hero-bg filter left on the img; `.end-extra` footer link styles; `.site-foot` flex wrap.
- `landing/landing.js`: wheel wallpaper activation (data-src) + `ring.style.transform`; first auto rotation delayed 5.6 s (warm timer) so LCP stays on the opening frame; WP feed images from `media_details.sizes`; snapshot fallback sized via `wpSize()`; hero news / mini / thumb / lead images use sized URLs with alts; #why `setActive` hands focus to the desk thumb when the focused slide goes inert; dynamic news alts.
- New `landing/build.mjs` (npx esbuild rebuilds `landing.min.css` / `landing.min.js`) and 24 derivatives `landing/img/*-960.webp` (hero wallpapers) + `*-320.webp` (hero card fronts).
- Server: `public_html/.htaccess` backup `.htaccess.bak-20261230-seo`, appended `# BEGIN SaralHelp-landing-seo` (UTF-8 default charset, `/index.html` -> `/` 301, immutable 1-year cache for `landing(.min).(css|js)`); new `public_html/img/.htaccess` (immutable 1-year + Expires for images).

## Final live files
- index.html 93,137 B `075C834B149C`; landing.min.css 73,660 B `561F37D4E8DA`; landing.min.js 38,163 B `5CF6F5932A0F`
- sources: landing.css 104,607 B `2B6749E546E6`; landing.js 71,125 B `F111FA8C50E8`

## Measured results (live, 30 Dec 2026 02:40-03:10 IST)
| Tool | Result |
|---|---|
| Rank Math SEO Analyzer | **100/100**, 28/28 passed, 0 warnings, 0 failed (Mobile Speed now "page performance is good") |
| Google PageSpeed mobile (PSI) | **99** Performance / 100 Accessibility / 100 Best Practices / 100 SEO / Agentic 3/3; FCP 1.1 s, LCP 2.0 s, TBT 0 ms, CLS 0.003 |
| Google PageSpeed desktop (PSI) | **100 / 100 / 100 / 100**; FCP 0.3 s, LCP 0.3 s, TBT 0 ms, CLS 0.009 |
| Seobility | **92%** on-page: Meta 100, Page quality 100, Page structure 100, Links 100, Server 94 (response 0.52 s vs 0.4 s tip), External factors 0% (0 backlinks; off-page) |
| GTmetrix (re-test, http URL) | Grade 86% Performance, 98% Structure; LCP 1.1 s, TBT 107 ms, CLS 0.01 |
| SEO Site Checkup | old archived 83/100 snapshot (6 failed before fixes); fresh audit requires account signup |
| Website Grader (HubSpot) | old 86 snapshot (Performance 16/30, SEO 30/30, Mobile 30/30, Security 10/10); fresh run requires email form |
| AIOSEO analyzer | lead form (Name + Email) - not submitted without user details |

## Notes / limits
- An earlier local Lighthouse run claimed 27-32 Performance; that was CPU starvation from open preview tabs running two animated landing iframes. After closing them PSI measured 99 (mobile) and 100 (desktop).
- Cloudflare API token is purge-only (403 on zone settings / cache rules): HTML edge caching (TTFB < 0.4 s for Seobility's Server check) cannot be enabled via API.
- H1/alt/OG changes verified live; `landing.min.*` must be rebuilt (`node landing/build.mjs`) after any CSS/JS edit.
- Agents flagged (out of scope, not fixed): WordPress single-post URLs returning HTTP 500 ("critical error"); robots.txt/wp-sitemap have triple UTF-8 BOM; index.html duplicate now 301-redirected.
- 10 read-only SEO/performance/a11y/schema/geo/sitemap/agentic subagents used; findings folded into the changes above.

## Next actions
1. Optional: HTML edge cache via Cloudflare dashboard (Cache Rule for `/`, Edge TTL 1 h) to remove the last Seobility response-time tip and push mobile PSI LCP lower.
2. Fresh SEO Site Checkup / GTmetrix-https / Website Grader runs after the fixes (sign-up/email forms).
3. Fix the WordPress post 500s separately.
