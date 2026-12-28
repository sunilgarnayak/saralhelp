# Handoff: Live header nav - flat current state, coloured water pill removed (2026-12-29 01:54 IST)

- LIVE on saralhelp.com. Assets: `media/site/liquid-glass.v61.css` (97,499 B, sha256 11b73fd2d3c1...) + `media/site/liquid-glass.v27.js` (44,604 B, sha256 d0f6219a9e37...). Snippet 29 refs v60.css -> v61.css, v26.js -> v27.js (post 29 + wpcode_snippets option + rebuild_cache verified: optionEntries=1 postMatch=1 optMatch=1 v61=1 v27=1). LiteSpeed purged + Cloudflare purge_everything success=true.
- Owner: "look this coloured ccircle is not good [screenshot of the header nav: News inside a glossy blue/iridescent water pill]" - the Nimbus "Waterline" WebGL drop/lens pill behind the active/hovered nav item.

## Change (working copy + live)
- `wp/liquid-glass.css`: appended **v61** block only (nothing earlier edited):
  - hides the water layer: `html body .sh-lg-header .v1-capsule.nv-capsule > .nv-water, ... > .nv-drop { display: none !important; }`
  - `.nv-item .nv-label { position: relative; }` + a neutral 2px underline `::after` (bottom -8px, border-radius 2px, `background: currentColor`, opacity .9) on `[aria-current="page"]`, `:hover` and `:focus-visible`, with a 220ms scaleX fade-in under `prefers-reduced-motion: no-preference` (`@keyframes nvUnder`).
  - No pill, no colour, no glass behind the labels; the capsule's `.nv-glass` background stays.
- `wp/liquid-glass.js`: in `initNvNav` right after the `.nv-glass` creation, `return { refresh: function () {} };` with a comment - the canvas sizing, WebGL shader, drop physics and RAF loop never start (the code below stays for reference); old cached markup without `.nv-glass` still gets its glass layer first.
- `wp/saralhelp-liquid-glass-styles.html`: mirror refs bumped to v61.css / v27.js.
- Snippet 31 (header markup) untouched - the `.nv-water` canvas and `.nv-drop` span in it are hidden by the v61 CSS.

## Verification
- Local route-interception harness on live /news/ (`%TEMP%\opencode\live-nav\harness.mjs`): 16/0 - water + drop `display: none`, capsule glass kept (light/dark), active "News" label underline `""` 2px, no pill background, `data-nv-gl` absent (water layer never initialised), hover Local underline only, 0 page errors.
- Live after deploy (`%TEMP%\opencode\live-nav\live-check.mjs`, /news/, 18/0): head refs `liquid-glass.v61.css` + `liquid-glass.v27.js`; light + dark: water/drop hidden, `.nv-glass` background present (rgba(255,255,255,.66) / rgba(10,18,40,.66)), active "News" underline 2px opacity .9, no pill background, `data-nv-gl` null, hover Local underline only + no water, overflowX 0, 0 page errors.
- Screenshots: `%TEMP%\opencode\live-nav\live-light.png`, `live-dark.png` (News in ink with a thin underline, no circle).

## Notes
- Rollback: bump snippet 29 back to v60.css / v26.js (both still on R2) - old files untouched.
- Landing page is unaffected (this is the live header only).
- If the owner wants weight instead of an underline for the current item, change the `::after` rule in the v61 block.
