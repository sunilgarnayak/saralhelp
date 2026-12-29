# Handoff - Landing owner review fixes (header, closing, why card, footer) + About carousel-08 motion + 2-line card copy

## Objective
Owner feedback on the mobile preview (30 Dec 00:00-00:20 IST), on top of the 23:22 header/footer session's working copy:
1. #why "Overview" card sits a little lower on phones so the coloured ribbon structure shows; confirm the ribbon animation works.
2. Remove the new glass footer card.
3. Remove the trailing `_` from the closing headline on desktop + mobile (use a full stop); on phones dock the rotating mark to the right of the closing title like desktop.
4. Remove the mobile hamburger (and its drawer); centre the rotating mark on phones; "Open SaralHelp" goes to /news/.
5. About section: use the animation from 21st.dev ShadcnSpace "Apple Card Carousel" (carousel-08, MIT) - animation only; card text under NEWS / EDUCATION etc. limited to 2 complete lines.

## Work completed
- `landing/index.html`
  - Topbar + closing `Open SaralHelp` links: `/` and `https://saralhelp.com/` -> `https://saralhelp.com/news/`.
  - Closing headline: `actually live in_` -> `actually live in.` (desktop + mobile).
  - Removed `<button class="sh-burger" id="shBurger">`, `#shMenuScrim`, `<aside class="sh-panel" id="shMenuPanel">` (whole mobile drawer) and the `<section class="sh-foot">` glass footer card.
  - About cards: six `.acard-line` copy lines rewritten to fit two complete lines at every breakpoint: "Top stories and briefings, made plain." / "Courses, subjects, exams, semesters." / "Central and state schemes for you." / "Loan, deposit rates and money tools." / "PIN codes, maps, rates and offices." / "Trains, flights, buses and routes."
- `landing/landing.css`
  - Removed `.sh-burger*`, `.sh-scrim/.sh-panel/.sh-head/.sh-brand/.sh-close/.sh-body/.sh-group/.sh-label/.sh-item/.sh-foot2`, `.sh-foot/.shf-*` rules, and `@media (max-width:419px){.float-logo{display:none}}`. `.sh-nav` now just `display:none` under 899px.
  - Closing on phones (<=767px): `.sec-close .swrap` keeps a right-hand column (`padding-right: calc(var(--pad) + clamp(78px, 24vw, 118px))`) and `.close-title` font `clamp(1.7rem, 7.2vw, 2rem)` so the docked rotating mark never touches the headline ink.
  - #why phones (<=599): `--ow-drop: clamp(24px, 5.5svh, 50px)` added to `--ow-card-t` (card top at 390x844 goes 277 -> 324; ribbon visible between head and card). Short phones (<=700 tall): `--ow-drop: clamp(8px, 2svh, 18px)` so 320/360 Overview cards still fit.
  - About gallery = carousel-08 motion: `.acards` no snap (`scroll-snap-type: none`, padding 8px 4px / margin -8px -4px so the hover lift is not clipped, `cursor: grab`, `.is-dragging` cursor + pointer-events none on cards), `.acell` no snap-align, `.acard` transform transition 300ms cubic-bezier(.4,0,.2,1), hover `scale(1.02)`, `.acard-go svg` `rotate(45deg)` on hover 300ms. Old Wiloke hover (other cards dim/blur, image zoom) removed.
  - `.acard-line` `-webkit-line-clamp: 2` guard (copy already fits in 2 lines without truncation).
- `landing/landing.js`
  - Removed the mobile drawer IIFE block (burger/scrim/panel/focus trap) and its comment.
  - `home()`: keeps mark left of `.sh-nav` when the desktop nav is visible; otherwise centres it `(vw - size) / 2` (phones).
  - `titleDock()` now also docks on phones (`vw < 768`): size `clamp(64, 22vw, 104)px`, right margin 16, clearance 10px from title ink, `noCredit: true` (phones don't get the docked credit; it stays in the footer). `settle()`, `go()` and `onResize()` respect `noCredit`. Tablet/desktop unchanged (140/168 size, credit docked).
  - About gallery: drag-free carousel for mouse/pen pointer down-move-up (drag threshold 4px, `is-dragging` class, velocity-smoothed fling `v*16.7*1.35` capped 42 px/frame, decay .93, suppress click after drag, dragstart prevented); touch keeps native momentum scroll; arrows page one card (cancel glide first); snap removed by CSS.

## Files changed (this session)
- `landing/index.html`, `landing/landing.css`, `landing/landing.js`
- `.ai/COORDINATION.md`, `.ai/DECISIONS.md`, `.ai/PROJECT_STATE.md`, this handoff
- Preview copies (not part of the site build): `D:\project software\landing-mobile-v2\` + `landing-mobile-preview-v3.html` (opened in the in-app browser tab for the owner).

## Verification (local :8765, Playwright chrome headless, 30 Dec 00:05-00:30 IST)
- `node --check landing/landing.js` pass; CSS brace depth 0.
- `%TEMP%\opencode\land-review-verify.mjs`: 390x844, 375x812, 360x640, 320x568, 414x896, 844x390, 768x1024, 1440x900 -> all OK, errs 0. Checks: no burger/panel/footer glass; topbar + closing CTA href = https://saralhelp.com/news/; closing text has no underscore and ends "actually live in."; logo visible + centred on phones (x=173 at 390) and `burst-once` after a section change; docked mark right of title ink and inside viewport (390x844: logo [288,535,374,621], title ink right 223; 320x568: logo [234,282,304,352], title ink 216), spin `burst-loop`; no docked credit on phones; #why card below head with no overlap (390: head 157-252, card 324-528, strip 708), 0 card overflow; ribbon band animates: slide 0 tint 185 211 230 / transform translate3d(15.49%...) -> slide 1 tint 198 193 215 / translate3d(-1.79%...) rotate(-1.43deg). 320x568 Finance Overview card has a 12px internal scroll on slide 1 (acceptable).
- `%TEMP%\opencode\land-about-verify.mjs`: 320, 360, 390, 414, 640, 768, 1024, 1280, 1440, 1920 widths -> all six cards 2 lines (some 1 line at 390/414), zero clipping, `scroll-snap-type: none`, arrows move +-one card, desktop mouse drag scrolls with fling (e.g. 1024: mid 205 -> end 245; 1440: 232 -> 299), hover card transform `matrix(1.02, 0, 0, 1.02, 0, 0)`, arrow svg `matrix(0.707107, 0.707107, -0.707107, 0.707107, 0, 0)` = 45deg.
- `%TEMP%\opencode\land-axe2.mjs`: axe-core 4.10.2 full page 0 violations at 390x844, 844x390, 768x1024, 1440x900; 0 page errors.
- Screenshots `%TEMP%\opencode\review\*.png` (about, hero, why, open-docked at each viewport). Remote feed images/texts did not change the layout checks.
- In-app browser preview: `landing-mobile-preview-v3.html` shows the 390px phone frame and 844x390 landscape frame; Plain words scene seen with the coloured ribbon visible above the lower card.

## Residual limits
- NOT deployed: live https://saralhelp.com/ still serves the 23:04 deploy (index 0c9620f18dfb, landing.css 1d7f3c5aaf9c, landing.js 2a939b4702bd). Local now: index.html 84,354 B sha 1CA1BCE57DD0, landing.css 103,853 B sha 30461DE55170, landing.js 68,860 B sha 3A7054A8233E. This local build includes the 23:22 header/footer session's remaining header pieces (sky toggle + desktop 6-desk liquid nav) with the footer/burger/drawer removed.
- Copy on the About cards was shortened to fit two complete lines (owner asked for 2 lines only); the old longer descriptions are in git history.
- On 320x568 the Finance slide Overview body scrolls 12px inside the card after the drop (pre-existing scroll container).
- Desktop 1440 unchanged except: nav slot mark still left of the new desktop 6-desk nav (other session), closing headline now ends with '.', About card hover is the new lift + arrow turn.
- Another session's 19:58 / 23:22 landing claims had no RESULT; this build supersedes the 23:22 working copy by removing the footer, burger and drawer as the owner asked.

## Next actions
1. Owner review in the preview tab; then snapshot landing/{index.html,landing.css,landing.js,img/} and deploy to live (scp + LiteSpeed + Cloudflare purge), verify 390x844 / 844x390 / 1440x900.
2. Optional: re-run the SEO/metadata check after deploy (head metadata untouched by this session).
