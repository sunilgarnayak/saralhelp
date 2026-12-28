# Handoff: live header menu -> Nimbus UI "Waterline" liquid-glass nav (2026-12-28 21:15 IST)

## Original objective
Owner: "now we need to work on that header menu, search internet and find the best liquid glass header menu", then picked `https://21st.dev/@gughigug/components/liquid-glass-navbar` (Nimbus UI - Liquid Navbar "Waterline", Guglielmo Giannattasio, MIT) and pasted its source. Apply it to the live SaralHelp header menu (the one on saralhelp.com, not the landing preview).

## What shipped (live, verified)
- **Header capsule = the pill of water** (`nv-capsule` in `wp/liquid-glass.css` v56, snippet 29 now loads `liquid-glass.v56.css` + `liquid-glass.v23.js`):
  - `.nv-glass` layer: Nimbus glass recipe adapted for photographic heroes: light `rgba(255,255,255,.66)` / dark `rgba(10,18,40,.66)`, `backdrop-filter: blur(14px) saturate(1.6) brightness(1.05)`, rim `inset 0 1px 1px` + ring + Nimbus shadow; capsule 999px pill, 64px tall (52px scrolled; 56/48 mobile). Text tokens `--nv-fg` from `--sh-ink`, inactive `--nv-fg-soft` 80% (raised from Nimbus 60% so labels pass 4.5:1 over the greyest hero glass: measured 4.93-6.66 light, 5.93-8.99 dark).
  - `.nv-water` WebGL canvas (1148x92 CSS; DPR<=2) = the component's shader verbatim (VERT/FRAG: pill lens, drop SDF, split droplets, caustics, iridescent fresnel, ripples, hover meniscus, ambient waves). `.nv-drop` CSS fallback when `data-nv-gl="off"` (no WebGL / `html.sh-no-gpu` software renderer).
- **Six desk items** (`.nv-item` in `#shPrimaryNav`, built by `mkNvItems()` from `PILLARS`): icon + label, 42px pill row (Nimbus 14px/500 sans, 18px 1.8-stroke line icons, 42px -> 34px scrolled). Icons/fx per desk: News newspaper `pop`, Local map pin `drop` (+splash), Finance rupee coin `spin`, Schemes document check `glow` (check fills), Education grad cap `wave`, Travel plane `plane` (+trail). Active = `aria-current="page"`, full ink + icon lift.
- **Behaviour** (`initNvNav` in `wp/liquid-glass.js`, vanilla port of the React component, no React/Tailwind/TS added):
  - two-body spring drop, droplet split on long jumps, ripple on settle / pointerdown, pointer-tracked hover meniscus, icon scene per tap, WebGL context-loss fallback, IntersectionObserver + visibility pause, ResizeObserver re-measure (scroll shrink), `prefers-reduced-motion` (no spring/ambient/fx, instant click), keyboard ArrowLeft/Right/Home/End move focus (aria-current stays on the real page), `pageshow` bfcache restore.
  - Anchor clicks: plain left click plays the drop travel + fx for 360 ms then navigates (shows the signature stretch/split/merge); modified clicks (new tab), keyboard activation (`detail===0`), touch, reduced motion and clicking the current page navigate immediately.
  - Theme: shader reads `data-theme` (MutationObserver redraw); CSS tokens switch via `html[data-theme="dark"]`.
- **Overhaul skin hand-over**: `overhaul.v50.css` loads after liquid-glass.css and skins `.v1-capsule` / `.v1-nav a` with `!important`. The nav class changed to `.nv-nav` (so old `.v1-nav` rules no longer match); capsule overrides use `html body .sh-lg-header .v1-capsule.nv-capsule` (higher specificity + !important) so they win regardless of load order. Overhaul's `overhaul.v50.css` itself is untouched.
- **Breakpoints** (measured live on /news/, no overflow): >=1151 full (items 42/14px, nav 576px); 931-1150 compact (36/13px, nav 511px); `.more-wrap` hides <=1080; Sign in pill hides <=1000; <=930 items 0 7px padding; <=900 nav hidden (hamburger + existing drawer, capsule 56/48). Mobile 320-900 re-checked: 0 overflow (capsule gap 6px <=900, 4px + padding 6/10 <=480, mark hidden <=360 as before).
- **WPCode**: snippet 29 (post 29 + option + rebuild_cache) v55.css -> v56.css, v22.js -> v23.js. Snippet 31 (post 31 + option + rebuild_cache): header markup gains `nv-capsule`, `.nv-glass`, `<canvas id="shNvWater">`, `<span id="shNvDrop">`, `<nav class="nv-nav" id="shPrimaryNav">` (old `<i id="shLens">` removed). Repo mirrors equal live after re-export.
- **R2**: `media/site/liquid-glass.v56.css` (85,604 B), `media/site/liquid-glass.v23.js` (43,679 B); public bytes sha-verified.

## Files changed
| Path | Change |
|---|---|
| `wp/liquid-glass.css` | v56 block appended (nv-capsule/glass/water/drop/nav/item/fx/keyframes + scrolled + ladder + reduced-transparency solid tier + reduced-motion); old `.v1-nav`/`.v1-lens`/`.v1-glow` rules removed; breakpoints moved into the v56 block |
| `wp/liquid-glass.js` | Nimbus icons/fx + `mkNvItems()` + `initNvNav()` vanilla port; old lens + `navGlow` removed; scroll-shrink calls `nvRefresh()` |
| `wp/saralhelp-liquid-glass-header.html` | snippet 31 mirror: capsule classes + layers + nv-nav |
| `wp/saralhelp-liquid-glass-styles.html` | snippet 29 mirror re-synced from live + v56/v23 refs |
| `.ai/backups/2026-12-28-nimbus-nav/` | snippet 29/31 before + wpcode option/posts JSON |
| `.ai/DECISIONS.md`, `.ai/PROJECT_STATE.md`, `.ai/COORDINATION.md` | appended (not committed: shared files hold other sessions' pending edits) |

## Not done / notes
- No SVG `backdrop-filter` refraction on the capsule: the capsule tint (0.66) would hide it and the URL filter is Chromium-only + expensive over a 1120px bar; the water canvas carries the liquid look.
- Landing preview (`127.0.0.1:8765`) untouched (it has no menu; other sessions are editing landing/).
- Mobile <=900 still uses the existing drawer for navigation (the waterline nav is desktop/tablet-landscape only).
- Article pages still return HTTP 500 (pre-existing); `InvalidStateError: Transition was aborted...` pageerror on cross-page clicks also occurs on the untouched site (pre-existing ViewTransition script, not this code).
- Touch targets: nav items are 42px tall on desktop (>900 pointer UI); the mobile drawer keeps its existing >=44px rows.

## Tests performed (evidence)
- `node --check wp/liquid-glass.js` pass.
- Pre-deploy harness (Playwright route-fulfilled local CSS/JS on live pages): widths 1440/1366/1280/1200/1160/1152/1151/1150/1100/1081/1080/1061/1040/1001/1000/962/961/951/950/931/930/920/901/900 all "ok" (no child past capsule padding, no brand/nav/action overlap, no page overflowX); 768/720/600/560/480/390/360/320 all over=0, ham=grid, pageX=0; hover colour soft->ink + `:hover`; scrolled cap 52 / item 34 / canvas 80; no-GPU fallback `data-nv-gl=off`, `.nv-drop` box == active item box; reduced-motion click navigates directly (0 errs); keyboard ArrowRight/End/ArrowRight focus local/travel/news with 2px visible outline; drawer opens with 6 pillars; sections local/education/schemes/travel render 6 items, current matches page.
- Contrast (rendered pixels, inactive labels): news-light 5.60-6.66, home-light 4.93-5.15, news-dark 5.93-7.65, home-dark 8.59-8.99; active 8.7-12.4.
- Live after deploy (no interception): `/news/`, `/`, `/finance/` at 1440 light+dark and `/news/` at 390: 6 items, capsule 1120x64 (999px), `data-nv-gl=on`, canvas 2296x184, over=0, pageX=0, 0 page errors; real click News -> Travel: final `/travel/`, active `travel`, gl on, 6 items (the ViewTransition pageerror is the pre-existing one seen on baseline).
- Screenshots: `%TEMP%\opencode\hdr-ref\live-{news-1440-light,news-1440-dark,home-1440-light,home-1440-dark,finance-1440-light,news-390-light,travel-after}.png`; harness shots `z-*.png`, `travel-0130.png` (mid-flight stretch/split drop + plane trail), `nogpu.png` (CSS fallback), `m-drawer.png`.

## Exact next actions
- Owner: hard-refresh (CSS/JS URLs are new so no stale cache expected). Review on other desk pages; if the light glass feels too grey over dark heroes, lower `.nv-ico`-independent things only via `--nv-tint` in v57 (never overwrite v56).
- Optional: mirror the waterline inside the mobile drawer; add dedicated short labels/tooltips if any icon reads ambiguously.
