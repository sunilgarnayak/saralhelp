# Handoff - Live header menu -> Meniscus liquid tab bar (D-118)

## Objective
Owner: "set the header menu as this" 21st.dev Meniscus liquid tab bar (codeandchill, component link in session). Chosen via questions: WP site-wide header, six desk pages as destinations, local-first then deploy.

## Stack note
The repo is static/WordPress (no React/Tailwind/TS). The component was ported 1:1 to vanilla JS/CSS (same parametric socket path, critically damped spring, drag, keyboard, reduced-motion). The original React TSX is saved verbatim at components/ui/meniscus-liquid-tab-bar.tsx for a future React stack (T-01). `motion` npm package NOT installed - only the 21st demo page needs it; this integration does not.

## What is live (2026-12-29 ~21:20 IST)
- R2 `media/site/meniscus-nav.v1.css` (4,621 B, sha a86de368eade) + `media/site/meniscus-nav.v1.js` (16,324 B, sha c081714d99ef) - new asset family, no version race.
- New mu-plugin `wp-content/mu-plugins/saralhelp-meniscus-nav.php` enqueues both on every frontend page (defer). WPCode snippet #29 untouched.
- JS waits for liquid-glass.js to fill #shPrimaryNav, then swaps the six .nv-item label links for the Meniscus dock. Items = liquid-glass.js PILLARS order (News, Local, Finance, Schemes, Education, Travel) with ramp accents (red/orange/amber/teal/azure/violet) so mid-travel bead blending stays warm (no muddy RGB crossings).
- Same visibility ladder as the old nav: hidden <=900px (drawer keeps handling phones).
- Root / is the static landing (own topbar) - unaffected.

## Adaptations from the React component (documented in the JS header)
- Links with aria-current="page" instead of role=tab (no tabpanels; tab roles would be an a11y regression). Roving tabindex + arrows/Home/End preserved; Enter navigates natively; drag is a scrub that snaps the bead without navigating and suppresses the click.
- Light plate tinted #e9edf5 + ink hairline rim (white-on-white glass hid the socket); dark keeps the component palette. SVG stops set as attributes (safe rendering), theme follows html[data-theme] via MutationObserver.

## Verification
- Local harness wp/meniscus-test.html (real header markup + the EXACT live chrome assets: liquid-glass.css 97,499 B / liquid-glass.js 44,604 B = live v61/v27 byte sizes) served on 127.0.0.1:4188. Playwright: 1440/1024/931/768/390/320 - mount, bead sizes (44/38/35px), socket path rebuilt, keyboard roving focus + bead preview + focus ring, drag travels + snaps + no navigation + drag attr cleared, shrink-on-scroll 64->52 re-measures, overflowX=0 everywhere, 0 page errors, axe 0 violations (only the harness filler text flagged). Screenshots %TEMP%\opencode\meniscus\*.png incl. mid-drag socket lean.
- 1000px tight fitting zone: dock 360px, 69px clearance both sides, ovf 0.
- Live (purge + cache-busted): /news/ /travel/ /finance/ /about/ mounted, aria-current correct per page (News/Travel/Finance; / reads as News like liquid-glass.js), bead sized, ovf 0, 0 page errors, 0 4xx. /finance/ needs domcontentloaded (page keeps loading resources; "load" never settles - pre-existing).
- Mobile 390: nav hidden (drawer), 0 errors. Root / has no WP header - correct.

## Files
- NEW: wp/meniscus-nav.css, wp/meniscus-nav.js, mu-plugins/saralhelp-meniscus-nav.php, wp/meniscus-test.html (local harness), components/ui/meniscus-liquid-tab-bar.tsx (verbatim original).
- NOT touched: liquid-glass.*, section-nav.*, snippet #29/#30/#31, landing/.

## Rollback
Delete wp-content/mu-plugins/saralhelp-meniscus-nav.php on milesweb (assets stop loading; the old label nav returns unchanged). R2 files are inert without the mu-plugin.

## Known limits / not verified
- Firefox/Safari untested (site-wide known gap; color-mix() needs modern browsers).
- Real screen-reader pass not done; axe + keyboard + landmarks verified only.
- The harness 404 is its missing favicon (local-only artifact).
