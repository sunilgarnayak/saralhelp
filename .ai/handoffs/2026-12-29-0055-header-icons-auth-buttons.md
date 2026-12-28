# Handoff: live header - nav icons removed, circular animated Google/GitHub buttons (2026-12-29 00:55 IST)

## Original objective
Owner (with screenshot of the six desk labels + icons): "remove the icons and in place of sign in use google and github login icons circular animated." Live header menu (saralhelp.com), not the landing preview.

## Work completed
- **Nav labels only**: `mkNvItems()` in `wp/liquid-glass.js` now emits `<a class="nv-item" ...><span class="nv-label">News</span></a>` (no `.nv-ico`, no `data-nv-fx`); removed `NV_FX` / `NV_SVG` / `NV_ICONS`, `playFx()` and `iconCenter()`. `wp/liquid-glass.css`: removed all `.nv-ico` / `.nv-door` / `[data-fx]` rules and their keyframes; item padding rebalanced for labels only (42px rows, padding 0 15px full / 0 11px <=1150 / 0 8px <=930; scrolled 34px, padding 0 12px / 0 9px). Nav is 480px wide at >=1151 (was 576 with icons), 409px at 931-1150, 373px <=930. Water drop, split travel on click (360 ms then navigate), ripples, hover meniscus unchanged.
- **Sign in pill -> two circular animated buttons**, in the header and in the drawer quick actions (`wp/saralhelp-liquid-glass-header.html`, snippet 31):
  - Markup: `<div class="sh-auth-pair" role="group" aria-label="Sign in">` with two `<button class="sh-auth-btn" data-sh-signin data-sh-auth="google|github" aria-label="Sign in with Google|GitHub"><span class="sh-auth-mark">...sprite svg...</span></button>`. Old `<button class="sh-signin-pill">` markup removed (both places). GitHub sprite path fill changed `#181717` -> `currentColor` so it can invert in dark theme.
  - CSS (v57 block at the end of `wp/liquid-glass.css`): 44px circles (`min-height: 44px` from the site's header button rule, so width = height = 44). Each button = rotating conic ring (`::before`, Google 4 colours / GitHub ink-or-paper greys, 7s linear) around a disc (`::after`, white light / #26262A dark, hairline + shadow) with the mark floating gently inside (`sh-auth-float` 3.4s, GitHub delayed -1.7s). Hover / focus-visible: button lifts + scales 1.07, ring speeds to 1.6s, mark pops (Google tilts -10deg, GitHub lifts). Active: scale .94. Focus ring from the site's global `:focus-visible` (2px `--sh-focus`). `prefers-reduced-motion`: all animations/transitions off. Drawer pair 44px, gap 12, centred, flex 1. Header pair hidden <=560px (phones keep emergency + search + theme; the drawer carries the pair) and visible 561-900.
  - JS: `[data-sh-signin]` handler now toasts the provider: "Google sign-in is coming soon." / "GitHub sign-in is coming soon." (auth still not enabled - honest toast; buttons are real sign-in entry points when auth ships).
- **Live deploy**: R2 `media/site/liquid-glass.v57.css` (94,519 B, sha cf94d0dd7d8b) + `media/site/liquid-glass.v24.js` (43,910 B, sha 42a16d3ef0f2); snippet 29 refs v56.css->v57.css, v23.js->v24.js; snippet 31 (post + option + rebuild_cache); LiteSpeed purge all + Cloudflare purge_everything. Mirrors `wp/saralhelp-liquid-glass-{styles,header}.html` equal live.

## IMPORTANT - collision with the search-panel session (read before next header edit)
- Another session claimed 23:59 "Live header search: 21st.dev-style centred panel" and had appended to the SHARED local working copies: a search panel markup block in `wp/saralhelp-liquid-glass-header.html` (00:03-00:04), v58 CSS block at the end of `wp/liquid-glass.css` (00:06), v25 search JS IIFE at the end of `wp/liquid-glass.js` (00:08) - LOCAL ONLY per their 00:13 RESULT (intended v58.css + v25.js).
- My v57/v24 uploads at ~00:20 read those shared working copies, so **live liquid-glass.v57.css and v24.js also contain the search session's v58 CSS + v25 JS**, and my first snippet 31 push carried their 00:03 header WIP (one 404 image: media/site/hero/education-hero-graduation-960.v1.webp).
- Fixed at 00:50 by re-deploying snippet 31 from the then-current local working copy (00:04:28 state = their fixed image path media/site/education-hero-graduation-960.v1.webp, chip "Schemes", nifty 50 keywords, plus my auth/nav changes). Verified live: search panel opens, 8/8 images load (naturalWidth > 0), 6 chips, 8 tiles, no 4xx.
- Consequence for the search session: live already serves your search panel inside liquid-glass.v57.css / v24.js; do NOT overwrite v57/v24. Use v58.css + v25.js for the final assets and re-read live snippet 31 before writing (live now = header working copy at 00:04:28 + auth pair). Local working copies already contain both sessions' changes.

## Files changed
| Path | Change |
|---|---|
| `wp/liquid-glass.js` | labels-only `mkNvItems`, removed icon fx code, provider toast (plus search session's v25 IIFE in the same file, now live) |
| `wp/liquid-glass.css` | v56 nav rules now labels-only (icon CSS removed, paddings), v57 auth-pair/auth-btn block at end (plus search session's v58 block in the same file, now live) |
| `wp/saralhelp-liquid-glass-header.html` | snippet 31 mirror: auth pair in header + drawer, GitHub sprite fill currentColor, old signin-pill removed (plus search session's search-layer block) |
| `wp/saralhelp-liquid-glass-styles.html` | snippet 29 mirror: v57.css + v24.js refs |
| `.ai/backups/2026-12-29-header-auth/` | snippet 29/31 before, wpcode option/posts JSON |

## Tests performed
- Harness (Playwright route: local CSS/JS + live HTML with the two signin buttons swapped for the new pair): light/dark 1440 - labels News..Travel, 0 svg/ico in nav, pair 96x44, buttons 44x44, ring `sh-auth-ring 7s`, disc white/dark, GitHub mark ink/paper; real click Google -> "Google sign-in is coming soon.", GitHub -> "GitHub sign-in is coming soon."; Tab moves to GitHub button; scrolled header (52px) over 0; reduced motion: no animations on btn/mark/ring.
- Width ladder (harness + live): 1440/1366/1280/1200/1152/1151/1150/1100/1081/1080/1024/1001/1000/962/931/930/920/901 -> all "ok" (nav 480/409/373, no overlap, over 0); 900/768/600/561 pair visible over 0; 560/480/390/360/320 pair hidden over 0 pageX 0; 390 live drawer: pair 44x44 x2, emergency pill 139px, opens fine.
- Live after deploy (no interception): /news/ 1440 light+dark - labels only, navSvg 0, btns 44x44 x2, pairCount 2, signinPill 0, over 0, pageX 0, 0 page errors; click GitHub -> toast; widths 1151/1081/1001/931/901 over 0 pageX 0; 390 header pair none over 0, drawer opens with 2x 44x44; search panel 8/8 images loaded, no bad responses; old 404 path gone (valid education hero 200).
- Screenshots: `%TEMP%\opencode\hdr-auth\` (`v2-1440-light.png`, `v2-1440-dark.png`, `v2-1440-hover-google.png`, `v2-1440-scrolled.png`, `v2-390-drawer.png`, `live-1440-{light,dark}.png`, `live-390-{top,drawer}.png`, `live-search-panel.png`, `live-final-1440.png`).

## Notes / next actions
- Owner: hard-refresh; sign-in buttons are still "coming soon" toasts until auth is enabled.
- Search session: rebase as described above; their final local files (css 00:06, js 00:08, header 00:04) already contain my nav/auth changes.
- Pre-existing: drawer emergency pill shows only the dot in the drawer quick row (unchanged).
