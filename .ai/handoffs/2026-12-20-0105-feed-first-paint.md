# Handoff — 2026-12-20 — "add more skills": what that actually found

## Objective

Owner: "do the best, add more skills to make everything perfect" (after three rounds on the /news/ sports band).

## What was done with skills

- **impeccable** loaded and used as the review lens. **Forced-colors (Windows High Contrast)** was the last untested accessibility mode; tested with Playwright `emulateMedia({forcedColors:'active'})` — text forces to `CanvasText`, links to `LinkText`, the plate falls to a plain card. **Legible, nothing invisible: no fix needed.**
- Skills and plugins were **not** installed. Nothing in the toolchain was the bottleneck; a new dependency would not have changed a pixel, and the remaining findings are server-side.

## What the audit actually found (the important part)

The band is fine. **The page around it is not:**

1. **The feed shows nothing for ~7–13 s.** Measured with a cold cache: the column is blank, then all 15 cards land at once.
2. **Why:** `load()` awaits three *sequential* 100-post pages plus categories before `boot()` paints, and WP REST answers `cache-control: no-cache, must-revalidate` with `x-litespeed-cache: DYNAMIC` — **every request is uncached**, so every visitor pays full PHP + DB time.
   - 100-post embed page: **4.5–7.5 s** cold, 1.5–2 s warm
   - 40-post embed page: **0.9 s**
   - categories: **3.9–6.1 s** cold
   - three pages in parallel, box idle: 2.1 s
3. **Tried and reverted:** a parallel loader (40 per page, rounds of three). Under the newsroom pipeline's current load the request durations rose to 6.8 / 10.4 / 10.7 s and first paint became **12.8 s** — worse than sequential. Reverted to the exact live v32 loader before deploying anything. (Ponytail: the experiment left no code behind.)
4. **Page-level axe findings, belonging to other modules — reported, not touched:** `color-contrast` on 11 masthead widget nodes (`span[data-shw]`, masthead-widgets / masthead-forecast), `heading-order` on the footer `h4` columns, `region` on the skip link, and **two `h1` elements** on /news/.

## Shipped

`wp/news-feed.css` → `media/site/news-feed.v35.css` — one line: the sports preview layer now uses `object-position: 100% 50%`, so a preview crops the left of a poster and never the right edge (D-037). Nothing else changed; JS untouched (live is now `news-feed.v33.js`, deployed by the feed/imaging session).

Snippet #29 + `wpcode_snippets` bumped (`bump-sports38.php`, `shx_rep38`), LiteSpeed `purge_all`, Cloudflare purge of `/news/` and the new CSS.

## Verified live

| Check | Result |
|---|---|
| Assets | `news-feed.v35.css` served `text/css`, `news-feed.v33.js` |
| `object-position` | computes `100% 50%` |
| Band | present, 15 cards, preview swaps on hover (`football.webp`, opacity 1) |
| axe on the section | 0 violations |
| Horizontal overflow @1440 | 0 |
| Console errors | none |
| 4xx | one: `posts?per_page=100&page=4` → 400 (loader paging past the end; caught, harmless) |
| First paint | 6.97 s (live, warm-ish) |

Screenshots: `%TEMP%\opencode\v35-1440.png`, `v35-preview.png`, `fc-1440.png` (high contrast).

## The fix that would actually work (not shipped — needs a server decision)

Let the REST listing be cached for 300 s (the page HTML is already cached 300 s, so nothing gets staler):

- a LiteSpeed cache rule for `/wp-json/wp/v2/posts*` and `/wp-json/wp/v2/categories*`, **or**
- `Cache-Control: public, max-age=300` on those GETs via `rest_post_dispatch`.

The pipeline's existing purge then clears it. Expected first paint: **~0.3 s instead of ~7 s**. Also worth stopping the loader paging past `X-WP-TotalPages` (the 400 above).

Tracked as **T-NF-12**, recorded as **D-046**.

## Honest position on "perfect"

Not 10/10, and not because of the band: a page that is blank for seven seconds and carries 11 contrast violations in its masthead is not a 10 whatever the sports module does. The band's own numbers are unchanged from D-045 (Nielsen 31/32, ui-ux-pro-max 13/0/1, Hallmark 0 FAIL, Awwwards-weighted 8.3).

## Still open

- T-NF-12 (server cache) — the single highest-value item left.
- Masthead contrast (11 nodes), footer heading order, skip-link landmark, duplicate `h1` — other modules.
- Unverified anywhere: real screen readers, Firefox/Safari, real touch hardware, 200% text-only zoom (page zoom down to 320 px is tested).
