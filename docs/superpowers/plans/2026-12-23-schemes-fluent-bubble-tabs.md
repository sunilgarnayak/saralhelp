# Schemes Fluent Liquid-Glass Bubble Tabs — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle the /schemes/ main tab bar to Fluent 2 (acrylic glass, 4/8px radii, soft elevation, Segoe UI 14px ramp) and add a hand-built liquid selection bubble that glides between tabs.

**Architecture:** CSS-only restyle inside the existing `.sm` token scope in `schemes-menu.css`; one new `initBubble()` block in `schemes-menu.js` that drives a single aria-hidden pill positioned from the selected tab's offsets, WAAPI for the glide. No markup changes, no dependencies.

**Tech Stack:** Vanilla CSS + WAAPI, R2 immutable assets, WP REST content edits, Playwright verification.

**Spec:** `docs/superpowers/specs/2026-12-23-schemes-fluent-bubble-tabs-design.md`

## Global Constraints

- Live keys today: `schemes-menu.v2.css`, `schemes-menu.v3.js` (verified from page 18 HTML). Ship `schemes-menu.v3.css` + `schemes-menu.v4.js`; never overwrite burnt keys.
- Full Chrome UA on all WP REST calls: `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/159.0 Safari/537.36` (minimal UA → HTTP 444).
- Deploy per `.ai/DEPLOY-PROTOCOL.md`: preview-key verify first, guarded (exactly-once) ref swaps on page 18, LS purge (`ssh milesweb "wp --path=$HOME/public_html litespeed-purge all"`) + CF purge, live verify, commit, `.ai/` updates. Claim in `.ai/COORDINATION.md` before edits.
- Production keys: `public, max-age=31536000, immutable`. Preview keys: `public, max-age=60`.
- Colours stay SaralHelp (ink pill, saffron accent); Fluent blue not imported. Contrast AA in light + dark. `prefers-reduced-motion` → no glide. Scope: main 6 tabs only; sub-pills untouched.
- Zero console errors; overflow 0 at 1440/768/375.

## Review Focus

- **Hash deep-link on load** (`/schemes/#central-schemes/…`): bubble must sit on the restored tab after `applyHash`, not on Scheme Finder. Test: load with hash, assert bubble offsets match selected tab (Task 3).
- **Sticky-bar reflow on scroll**: `measureHeader()` runs every scroll frame; bubble must not drift with scroll (position within `.sm-tabs`, not viewport). Test: scroll 600px, bubble offset unchanged (Task 3).
- **Window resize**: bubble repositions instantly to the selected tab's new offsets, including narrow layout where tabs may wrap. Test: 1440→375→1440, offset matches (Task 3).
- **No-GPU browsers**: `@supports not (backdrop-filter…)` fallback must give an opaque bar and still-readable labels; bubble pill remains solid. Test: emulate `backdrop-filter: none` (Task 2 step).
- **Interrupted switch**: rapid tab clicks — glide continues from current position, ends on the correct tab. Test: click two tabs quickly, final bubble on last-clicked (Task 3).

---

### Task 1: Fluent restyle of the tab bar (`schemes-menu.css` v2 → v3)

**Files:**
- Modify: `wp/schemes-menu.css` (bump header comment to v3, note the Fluent wave)
- Upload preview: `media/site/preview-schemes-menu-v3.css`

**Interfaces:**
- Produces: `.sm-tabs { position: relative; }` and a `.sm-bubble` element style (Task 2's JS relies on `.sm-tabs` being the bubble's offsetParent); Fluent tokens on `.sm`: `--sm-f-radius: 4px`, `--sm-f-radius-bar: 8px`, `--sm-f-shadow2`, `--sm-f-shadow4`, `--sm-f-ease: cubic-bezier(0, 0, 0, 1)`, `--sm-f-dur: 200ms`.

- [ ] **Step 1: Edit `wp/schemes-menu.css`** — inside `.sm` (light block) and `html[data-theme="dark"] .sm` (dark block) add the six `--sm-f-*` tokens above (shadows: `--sm-f-shadow2: 0 0 2px rgba(0,0,0,0.12), 0 1px 2px rgba(0,0,0,0.14)`; `--sm-f-shadow4: 0 0 2px rgba(0,0,0,0.12), 0 2px 4px rgba(0,0,0,0.14)` — same values both themes per Fluent soft-depth rule). Restyle only the bar + tabs blocks (lines ~66–117): `.sm-tabs` → `position: relative; border-radius: var(--sm-f-radius-bar); box-shadow: var(--sm-f-shadow4);` keep glass bg/border/blur; add `.sm-tabs::before` acrylic noise (inline SVG feTurbulence data-URI, `opacity: 0.035; border-radius: inherit; pointer-events: none;`); `.sm-tab` → `border-radius: var(--sm-f-radius); font-size: 14px; line-height: 20px; height: 34px; padding: 0 12px;`; `.sm-tab[aria-selected="true"]` → keep ink pill colours, `border-radius: var(--sm-f-radius); box-shadow: var(--sm-f-shadow2);` drop the old active-shadow token use; add `.sm-bubble` rule: `position: absolute; top: 0; left: 0; z-index: 0; border-radius: var(--sm-f-radius); background: var(--sm-seg-active-bg); box-shadow: var(--sm-f-shadow2); will-change: transform, width; pointer-events: none;` (JS sets width/transform). Keep focus-visible outline rule untouched.
- [ ] **Step 2: Preview verify** — upload to `media/site/preview-schemes-menu-v3.css` (`putR2Object`, `max-age=60`, CF purge), then Playwright on live `/schemes/`: swap the `schemes-menu.v2.css` href for the preview URL, screenshot light + dark at 1440 and 375. Check: bar is 8px-radius glass with noise, tabs 4px, labels 14px, AA contrast, overflow 0, zero console errors. Fix and re-upload until clean.
- [ ] **Step 3: Fallback check** — in the same Playwright pass, force `backdrop-filter: none !important` on `.sm-tabs` via injected style and screenshot: bar must fall back to its opaque rgba background (already in the tokens), labels readable. Revert injection.

### Task 2: Liquid bubble glide (`schemes-menu.js` v3 → v4)

**Files:**
- Modify: `wp/schemes-menu.js` (bump header comment to v4)
- Upload preview: `media/site/preview-schemes-menu-v4.js`

**Interfaces:**
- Consumes: Task 1's `.sm-bubble` style, `--sm-f-ease`, `--sm-f-dur`, `.sm-tabs { position: relative }`.
- Produces: `initBubble()` returning `move(btn, glide)`; wired into `selectTab` (after `setPressed(tabs, btn)`) and once after the initial `applyHash`.

- [ ] **Step 1: Implement `initBubble()`** — create `span.sm-bubble` (aria-hidden) as `.sm-tabs` first child; `move(btn, glide)`: measure `btn.offsetLeft/offsetTop/offsetWidth/offsetHeight` (relative to `.sm-tabs`), set pill `height`/`top` once and on each move; if `reduce.matches` or `!glide`, set `width` + `transform: translateX(...)` directly; else run `pill.animate([{ transform: t0, width: w0 }, { transform: mid + ' scaleX(1.06)', width: (w0+w1)/2, offset: 0.5 }, { transform: t1, width: w1 }], { duration: 200, easing: 'cubic-bezier(0,0,0,1)' })` from the pill's *current* computed transform (so interrupted moves continue), then commit final styles on `finish`. Wire: in `selectTab` after `setPressed(tabs, btn)` call `move(btn, true)`; after initial `applyHash` call `move(activeBtn, false)`; `window.addEventListener('resize', → move(selected, false))`; `document.fonts && document.fonts.ready.then(→ move(selected, false))`.
- [ ] **Step 2: Preview verify (motion)** — upload `preview-schemes-menu-v4.js` + preview CSS, Playwright: click each tab in turn, assert (a) bubble's bounding rect matches the selected tab's rect within 2px after 300ms, (b) a mid-glide probe shows transform changing, (c) with `page.emulateMedia({ reducedMotion: 'reduce' })` the pill jumps instantly, (d) rapid double-click ends on the last-clicked tab, (e) deep-link load `#guides/` lands the bubble on Guides. Zero console errors.
- [ ] **Step 3: Commit locally** — `git commit -m "schemes: fluent glass bar + bubble tab glide (css v3, js v4)" -- wp/schemes-menu.css wp/schemes-menu.js`.

### Task 3: Ship + live verify

**Files:**
- Upload: `media/site/schemes-menu.v3.css`, `media/site/schemes-menu.v4.js` (immutable)
- Modify: page 18 content (two guarded ref swaps), `.ai/COORDINATION.md`, `.ai/DECISIONS.md`

- [ ] **Step 1: Upload production keys**, guarded bump on page 18: `schemes-menu.v2.css` → `schemes-menu.v3.css` and `schemes-menu.v3.js` → `schemes-menu.v4.js` (each must occur exactly once; abort on any other count).
- [ ] **Step 2: Purge** LS + CF (`/schemes/` + both asset URLs).
- [ ] **Step 3: Live verify** — Playwright on live `/schemes/`: served refs correct; bubble matches selected tab at 1440/768/375 in light + dark; arrow-key navigation moves it; sticky-scroll leaves it stable; overflow 0; zero console errors; clear localStorage between theme checks. Screenshot to `.ai/review/`.
- [ ] **Step 4: `.ai/` + commit** — COORDINATION RESULT under the schemes-menu claim (burnt: css v2, js v3; next free: css v4, js v5); DECISIONS entry `D-schemes-fluent-tabs` (owner chose fuller Fluent on Scheme Finder main tabs, breaking the /news/-/finance/ capsule parity deliberately; colours stay SaralHelp); commit both + screenshots.
