# Live header search panel (21st.dev-style) — local only

Date: 2026-12-29 00:13 IST
Owner request: "the search option in header should look like this when clicked" (21st.dev inspiration search screenshot).

## Changed (working copy, NOT deployed)
- `wp/saralhelp-liquid-glass-header.html` — replaced the `#shSearchLayer` conic-beam bar with a centred search card: search field + close, desk filter pills, suggestion chips, two quick links, 4x2 explore image grid (live hero image URLs, education uses the `/media/site/education-hero-graduation-960.v1.webp` path). Existing IDs (`shSearchLayer`, `shSearchInput`, `shSearchClose`) kept for `liquid-glass.js`.
- `wp/liquid-glass.css` — appended the v58 search-card block at the end (panel centring, light/dark tokens, responsive 2-col grid <=640px, reduced-motion). No existing rules changed.
- `wp/liquid-glass.js` — appended the v25 search-panel IIFE (desk pill filter, chips fill query + reset to All, keyword filter on the tile grid).

## Intended versions (when the 23:51 header claim is released)
- CSS: `liquid-glass.v58.css`; JS: `liquid-glass.v25.js`.
- Header markup: update WPCode snippet #31 from the working-copy HTML; bump snippet #29 asset refs. Not done yet.

## Verified locally (Playwright harness in `%TEMP%\opencode\search_harness.cjs` / `search_qa.cjs`)
- 1440x1000 light/dark: panel 712x675 centred (x 364 y 162), no page errors, overflowX 0, axe 0 violations (WCAG 2.0/2.1/2.2 AA tags) in light/dark.
- 390x844 light/dark: panel 370px wide (10px gutters), internal scroll, axe 0 violations. Page overflow in the harness comes from the un-injected header `.v1-actions` (`right 440`), not the search layer.
- Interactions: Finance pill shows only Finance; Gold rate chip keeps Finance; Train running status chip shows Travel; close button and Escape hide the panel and return focus to the trigger.
- Live asset URLs checked: 8/8 image URLs return HTTP 200.
- `node --check wp/liquid-glass.js` exit 0.

## Live deploy (2026-12-29 01:08 IST)
- Live now serves `liquid-glass.v60.css` + `liquid-glass.v26.js` via snippet 29. Snapshot of the v60/v26 payloads: R2 sha256 `53a19ea6b79b` (CSS) and `c2442400ec23` (JS).
- Fixes after owner feedback: neutral stroke-only search icon (no red fill), removed field border/background/ring and input outline (overrides `overhaul.css` `--sh-focus` red rules with `!important`), transparent close button, neutral keyboard-only focus ring, "See all desks" forced brand blue.
- JS moves `#shSearchLayer` + `#shSearchScrim` under `document.documentElement` so page-level body transforms cannot anchor the fixed panel to the document; uses `focus({ preventScroll: true })`.
- Verified live at 1440x1000 on `/news/`: scrollY 482 before and after open, panel 712x691 centred at y=154, computed icon `fill: none`, zero outline/box-shadow on icon/field/input/close, 0 page errors. Local harness with `overhaul.css` + body transform: 1440/390 light/dark, axe 0 violations.
- Screenshot: `%TEMP%\opencode\deploy-search\live-search-fixed.png`.
