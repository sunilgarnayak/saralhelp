# Handoff - Landing: full mobile parity with desktop (hero, pinned scenes, landscape)

## Objective
Owner: same visuals and animations as desktop on phones and tablets, all sections ("TAKE CARE OF ALL ANIMATIONS AND VISUALS LIKE DESKTOP ... I WANT SAME VISUALS AND ANIMATIONS LIKE DESKTOP"). Local preview only (`http://127.0.0.1:8765/`). Builds on the 19:58 "Mobile parity polish + deploy" session's CSS edits that were already on disk.

## Work completed
- `landing/landing.js`
  - `PIN_MQ` (hero): `(min-width: 900px) and (prefers-reduced-motion: no-preference)` -> `(prefers-reduced-motion: no-preference)`. Every viewport with motion allowed now gets the sticky hero + scroll drift (`html.pin`, `--hp` -> `.hero-bg` / `.wheel`), same as desktop.
  - `PIN_STAGE_MQ`: replaced the portrait-only pin gate with `(prefers-reduced-motion: no-preference)` for both `#desks` and `#why`, so landscape phones and short windows pin too (reduce still keeps `.is-pin` off).
  - Magnetic desk tiles: a `pointerdown` for non-mouse pointers seeds `magPX/magPY/magX/magY`, so a finger sweeping across the fan runs the same spring/tilt as the mouse.
  - Comments updated (hero/pin gate).
- `landing/landing.css`
  - Hero sticky rule now `@media (prefers-reduced-motion: no-preference)` (was `min-width: 900px`); `.hero-head` gets `clip-path: inset(0 0 -100vh 0)` so the fixed wordmark/keyword line cannot show through paper sections sliding over the hero on narrow phones.
  - `--lift: clamp(8px, 5.4svh, 60px)` on `.wheel` (same 28-60px lift above 1380px as before, capped at 5.4svh so tall wordmarks on short landscape screens clear the fan); short landscape desktops `(min-width: 1000px) and (max-height: 700px)` use `--lift: calc(6.2svh - 76px)` (keeps fan below the keyword line and in viewport at 1024x600 / 1280x600).
  - `.dk-ink` `-webkit-tap-highlight-color: transparent`.
  - Landscape hero block `(max-width: 999px) and (max-height: 520px) and (orientation: landscape)`: hero `min-height: 0` (100svh, so the sticky hero never hides its fan/name below the fold), head top `safe-area + 54px`, wordmark `clamp(2.1rem, min(13vw, 19svh), 6rem)`, line margin 4px, wheel `--ch: clamp(90px, 26svh, 112px)` / `--lift: clamp(22px, 8.5svh, 34px)`, `.wheel-info` bottom compensates for the lift so the desk name stays 24px above the hero bottom, pause 12/10. Extra `max-height: 350px` block for 568x320 / 640x360.
  - `#why` sideways stage for `(max-width: 999px) and (max-height: 700px) and (orientation: landscape)`: the desktop three-part arrangement (plate left, title beside it, info card right with tabs/body/footer, thumbnail strip + pager under the card) using plain vw/svh custom properties. Placed AFTER the phone/tablet/compact-overview blocks so it wins the cascade. Landscape controls keep 44px-class invisible hit areas (`::after`) on the 26-40px visuals and tabs; `.ow-dot::after` 44px tall.
  - Landscape `#desks` for `(max-width: 999px) and (max-height: 520px) and (orientation: landscape)`: height-driven statement stack (wordmark `clamp(2.3rem, min(10.5vw, 15svh), 7rem)`, hairline, 44em line, 44px link) and a height-fit five-tile fan of 1:1 tiles sized by `--dk-cards-h: clamp(46px, 15svh, 76px)`, running off both edges like the desktop fan.
  - Media-query regression fixed: the phone/tablet blocks are back to all orientations; landscape <=520/<=700 overrides sit later in the file, so widths 600-999 or <=599 in landscape with heights 521-900 still get their variables (previously an orientation restriction left 900x600 / 768x600 / 568x560 without `--ow-*`).
  - Compact-overview duplicate rule removed; `--ow-strip-h` for landscape now derives from the real thumb height (`th + gap + tl*1.25 + 8px`); card bottom padding/CTA sized so the card never touches the strip.
- No `index.html` change.

## Files changed (this session)
- `landing/landing.js`, `landing/landing.css`
- `.ai/COORDINATION.md`, `.ai/DECISIONS.md`, `.ai/PROJECT_STATE.md`, this handoff

## Verification (Playwright chrome headless, local `:8765`, 22:0x-23:0x IST)
- `node --check landing/landing.js` pass; CSS brace depth 0.
- `%TEMP%\opencode\land-mobile-qa.mjs dark` (full scroll flow, screenshots `%TEMP%\opencode\parity-final\`): 390x844, 375x812, 360x640, 320x568, 414x896, 768x1024, 1024x768, 844x390, 667x375, 1440x900 -> every one `hero=sticky pins=true/true pageX=0/0 hp=0.500 heroTop@50%=0 errs=0`. `failed` counts (0-4) are aborted image fetches from instant scroll jumps; a slow-scroll probe at 360x640 & 667x375 gives failed=[] bad=[].
- Light theme: 390x844, 360x640, 320x568, 844x390 -> same stats, errs=0 (screenshots `parity-final/*` with theme=light).
- `%TEMP%\opencode\land-hero-land.mjs` (landscape hero, DPR2): 844x390, 812x375, 667x375, 740x360, 568x320, 640x360, 932x430 -> hero = 100svh sticky, top card starts 5-31px below the keyword line, desk name fully above the hero bottom (24px), sticky at scroll 150 -> all OK, 0 errors. Screenshots `parity/hereo-L-*.png`.
- `%TEMP%\opencode\land-gap.mjs`: 844x390, 667x375, 900x600, 768x600, 568x560, 599x700, 600x700, 390x844, 360x640, 320x568, 768x1024, 1024x768 -> pins true, pageX 0, 0 errors, no text/plate/card/strip/pager overlaps; 600x700 (small portrait tablet) keeps the pre-existing 47px internal scroll of the card body; landscape card scrollHeight-clientHeight=3px is the invisible `::after` hit areas only.
- Touch via CDP `Input.dispatchTouchEvent` at 390x844 (`%TEMP%\opencode\land-touch.mjs`): top-card tap flips it; swipe left advances the wheel and pauses auto-rotation; tap on the desk wallpaper starts the ink blot at the tap point and moves to the next desk; finger sweep across the fan gives non-zero tile `--offsetX/--offsetY` (magnetic spring); why next arrow 0->1; Inside tab reveals the panel. 0 page errors.
- Reduced motion (`%TEMP%\opencode\land-rm-axe.mjs`): 390x844, 844x390, 1440x900 -> hero `relative`, pins false/false, pageX 0, no `.rv` hidden, 0 errors; screenshots `parity-final/rm-*.png`.
- axe-core 4.10.2 (wcag2a/2aa/21a/21aa/22aa) full page: 390x844, 844x390, 768x1024, 1440x900 -> 0 violations. `%TEMP%\opencode\pin-qa.cjs`: #why/#desks 0 violations at 1440/768/390/320, 0 console errors/warnings, 0 failed requests (one transient goto load timeout on 768 retried clean).

## Residual limits
- Live `https://saralhelp.com/` is still the 03:00 deploy (old CSS/JS; landing.css sha d5c51ebe1c92, landing.js sha 2e6bcd501501). Local now: landing.css sha 1D7F3C5AAF9C (94,915 B), landing.js sha 2A939B4702BD (61,746 B), index.html unchanged 0c9620f18dfb. Not deployed by this session.
- Hover-only effects stay pointer-only (hero card hover flip, about-card hover filter, mini-card hover zoom); touch gets tap-flip, swipe, magnetic finger sweep and all scroll-driven scenes.
- Landscape phones use a compact height-driven version of the desktop three-part stage; landscape controls are 26-40px visuals with 44px-class invisible hit areas (axe target-size passes).
- Desktop is unchanged except short landscape desktop windows (height <=700, e.g. 1024x600, 1280x600) where the fan now stays under the keyword line and inside the viewport.
- The 19:58 "Mobile parity polish + deploy" session's RESULT never appeared in COORDINATION.md; its on-disk CSS edits (desk fan, why card hugging, strip pitch) are included here.

## Next actions
1. Owner approval -> snapshot `landing/{index.html,landing.css,landing.js,img/}` and redeploy to live (scp to ~/public_html + LiteSpeed purge + Cloudflare purge), then verify 390x844 + 844x390 + 1440x900 live.
2. Optional: after live, re-run SEO checks on the deployed page (unchanged HTML).
