# Cards Fan Carousel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the "Featured cards" rail in the Banking → Credit Cards studio with a full-bleed dark fan carousel (5 visible real cards, infinite arc) driven by the studio's real card data.

**Architecture:** All changes inside `wp/dash-cards.js` (v8→v9): swap the line ~91–92 rail section for a full-bleed `.cc-fan-band` section, replace `renderFeatured()` with `renderFan()` (positions computed from circular offset, ported from the owner's reference file), inject fan CSS in the existing scoped `#sh-cc-css` block, and reuse the existing `ccArt`/`feeLabel`/`lounge`/`openDrawer` machinery. No new files, no markup changes on page 17 beyond the ref bump.

**Tech Stack:** Vanilla JS + CSS transitions (WAAPI not needed), R2 immutable assets, WP REST ref bump, Playwright verification.

**Spec:** `docs/superpowers/specs/2026-12-23-cards-fan-carousel-design.md`

## Global Constraints

- Live keys today: `dash-cards.v8.js` (repo file content is identical to live; only header comment lags). Ship `dash-cards.v9.js`; never overwrite burnt keys.
- Full Chrome UA on all WP REST calls: `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/159.0 Safari/537.36` (minimal UA → HTTP 444).
- Deploy per `.ai/DEPLOY-PROTOCOL.md`: claim in `.ai/COORDINATION.md` first, preview-key verify, guarded (exactly-once) ref swap on page 17, LS purge (`ssh milesweb "wp --path=$HOME/public_html litespeed-purge all"`) + CF purge, live verify, commit, `.ai/` updates.
- Real data only: faces/perks come from the `FEATURED` list fields (`card_style` colours, `image_url`, `feeLabel`, `lounge`, `network`, `issuer`). No invented names/holders/expiries/perks. Masked number stays the studio's generic `•••• •••• •••• 4721`.
- Dark display-case band in both site themes (owner pick). Zero console errors; overflow 0 at 1440/768/375/320; AA contrast on the band; reduced-motion → instant reposition, no sheen animation.

## Review Focus

- **Vertical wheel over the band** must still scroll the page — only `|deltaX| > |deltaY|` steps the fan. Test: dispatch `wheel deltaY: 300, deltaX: 0` on the stage → fan index unchanged, page scrollY changes (Task 1).
- **Modal still anchors correctly**: the old rail's parent gets replaced; `openDrawer` modal must open centred (finance-core v5 fixed the `ab-reveal` containing block). Test: click "Full terms" → modal panel visible with `position: fixed` centred, close works (Task 2).
- **Drag spam / rapid steps**: rapid pointer drags and arrow keys — fan always ends with exactly one `pos-0` and correct ±1/±2 wrap around a 7-card ring. Test: 5 rapid steps + finish → one pos-0, details panel shows that card (Task 1).
- **320px overflow**: full-bleed `100vw` band must not create horizontal scroll. Test: `scrollWidth - clientWidth === 0` at 320/375/768/1440 (Task 2).
- **Fan clicks vs drawer delegate**: fan cards carry no `data-card`, so clicking a side card focuses it and does NOT open the drawer; only the "Full terms" button does. Test: click side card → details panel switches, no modal; click Full terms → modal (Task 1).

---

### Task 1: Fan carousel inside `dash-cards.js` (v8 → v9)

**Files:**
- Modify: `wp/dash-cards.js` (header comment: add v9 line, bump nothing else)
- Upload preview: `media/site/preview-dash-cards-v9.js`

**Interfaces:**
- Consumes: `FEATURED` (line 38), `byId`, `ccArt(card)` (line 52), `feeLabel(card)` (line 65), `lounge(v)` (line 64), `openDrawer(card)` (line 227), `B.hydrate(el)`, existing click delegate `[data-card]` → `openDrawer` (line 380).
- Produces: section markup `#ccFanStage` + `#ccFanDetails`; `renderFan()` replacing `renderFeatured()` (line 146–151) in the init call (line 396). Fan card buttons carry `data-idx` (integer), never `data-card`; the "Full terms" button carries `data-card` + `[data-stop]` is NOT used (delegate must fire).

- [ ] **Step 1: RED probe on live** — Playwright at 1440: `#ccFeatured` exists, `.cc-fan-stage` does not. Expect `{ rail: true, fan: false }`.
- [ ] **Step 2: Implement** — in `mount()`:
  - Replace the line 91–92 section string with: full-bleed `<section class="ab-section cc-fan-band" aria-labelledby="ccFeatTitle">` containing a light-on-dark `<h3 id="ccFeatTitle">Featured cards</h3>` row, `<div class="cc-fan-stage" id="ccFanStage"></div>`, and `<div class="cc-fan-details" id="ccFanDetails" aria-live="polite">` with `<span class="cc-fan-cat">`, card-name `<strong class="cc-fan-name">`, `.cc-fan-pills` div, and `<button class="ab-btn ab-btn-sm" data-card="ID" id="ccFanTerms">Full terms</button>`.
  - Replace `renderFeatured()` with `renderFan()`: build 7 `<button class="cc-fan-card" data-idx="i" aria-label="Show NAME">` wrapping `ccArt(c)` art (strip the outer `data-tilt` scene wrapper — fan has no tilt; keep the inner `.ab-cc` markup by extracting it via a regex or by adding a `ccArtFace(card)` helper that reuses ccArt's inner string minus the scene wrapper); `B.hydrate(el)` after. State: `var fan = { i: Math.floor(FEATURED.filter(id => byId[id]).length / 2) }`. `setFan(newI, instant)`: circular offset classes `pos-0 / pos-neg-1 / pos-pos-1 / pos-neg-2 / pos-pos-2 / pos-hidden-left / pos-hidden-right` (port the reference's `getCircularOffset`), roving tabindex (pos-0 → 0, others −1), details panel: category = `network · issuer`, name = card name, pills = real data — `feeLabel`, `lounge(c.lounge_unlimited ? 'unlimited' : (c.lounge_domestic||0)+(c.lounge_intl||0))` lounge summary, `Forex markup N%` when `c.forex_markup_pct` exists — "Full terms" button `data-card` set to active card id; `.is-switching` 190ms fade on switch (skipped when instant).
  - Interactions on `#ccFanStage`: `pointerdown/pointermove/pointerup` drag (90px threshold → `setFan(i±1)`), `click` on a `.cc-fan-card` → if `didDrag` skip, else `setFan(idx)`; `keydown` on stage → ArrowLeft/Right `setFan(i∓1)` + preventDefault; `wheel` → only when `|deltaX| > |deltaY|` and `|deltaX| ≥ 12`: `preventDefault()` + debounced (260ms) `setFan(±1)`; vertical wheel untouched.
  - Scoped CSS appended to `#sh-cc-css` string (before appendChild): `.cc-fan-band{width:100vw;margin-left:calc(50% - 50vw);background:radial + linear dark ink backdrop;color:#e8edf4;border-radius:0;padding:34px 0 30px;overflow:hidden}` + `::before` ambient radial glow using `--cc-fan-glow` (set from active card `card_style.accent`, default `rgba(79,70,229,.22)`), absolute, pointer-events none; `.cc-fan-stage{position:relative;height:clamp(240px,34vw,365px);perspective:1400px;display:flex;align-items:center;justify-content:center;touch-action:pan-y}`; `.cc-fan-card{position:absolute;width:var(--cc-fan-w,340px);cursor:pointer;border:0;background:none;padding:0;transform-origin:center 140%;transition:transform .7s cubic-bezier(.22,1,.36,1),opacity .7s,filter .7s;box-shadow + inset highlights per reference}` with the seven position classes' transforms ported from the reference (scale fan offsets via `--cc-fan-x1/--cc-fan-x2/--cc-fan-xo` custom props; breakpoint overrides at 1080/760/480 matching the reference's ratios); `.cc-fan-card .ab-cc-scene{width:100%;height:auto}` art fills the button; `.cc-fan-card:focus-visible{outline:2px solid #fbbf24;outline-offset:3px}`; sheen `::after` gradient on pos-0 with `cardGlare` keyframes; `@media (prefers-reduced-motion: reduce){.cc-fan-card{transition:none}.cc-fan-card.pos-0::after{animation:none}}`; `.cc-fan-details` centred, light text, `.perk-pill`-style pills (reuse `ab-pill`-like styling on dark), pills ≥ 4.5:1 contrast on the band.
- [ ] **Step 3: GREEN probe on preview** — upload `preview-dash-cards-v9.js` (`max-age=60`, CF purge), Playwright: intercept `**/dash-cards.v8.js*` → fulfill with preview body, load `/finance/?p9=#banking/credit-cards`. Assert: `.cc-fan-stage` has 7 `.cc-fan-card`; exactly one `.pos-0`; `#ccFeatured` gone; click `.pos-pos-1` → its card becomes pos-0 and details name matches; wheel `deltaY:300` → index unchanged; ArrowRight on focused stage → index +1; drag −120px → index +1; click pos-0's "Full terms" → `.ab-modal` visible; zero console errors. Screenshot 1440 light.
- [ ] **Step 4: Commit** — `git commit -m "cards: fan carousel replaces featured rail (v9)" -- wp/dash-cards.js`.

### Task 2: Ship + live verify

**Files:**
- Upload: `media/site/dash-cards.v9.js` (immutable)
- Modify: page 17 content (one guarded ref swap), `.ai/COORDINATION.md`, `.ai/DECISIONS.md`

- [ ] **Step 1: Claim in `.ai/COORDINATION.md`** (append via Node `fs.appendFileSync` — file is not valid UTF-8): claim `wp/dash-cards.js` v8→v9 + page-17 ref.
- [ ] **Step 2: Upload production key** `media/site/dash-cards.v9.js` (`max-age=31536000, immutable`), guarded swap on page 17 `dash-cards.v8.js` → `dash-cards.v9.js` (must occur exactly once; abort otherwise), LS purge all + CF purge `/finance/` + asset URL.
- [ ] **Step 3: Live verify** — Playwright on `/finance/?v9=#banking/credit-cards`: served ref is v9; fan renders 7 cards, one pos-0; click-side/focus/keys/drag switch correctly; vertical wheel doesn't hijack; Full terms opens the existing modal and closes; overflow 0 at 1440/768/375/320; light + dark (`html[data-theme="dark"]` remap; clear theme localStorage between checks) — band stays dark in both; reduced motion instant; AA text contrast on band; zero console errors. Screenshots to `.ai/review/`.
- [ ] **Step 4: `.ai/` + commit** — COORDINATION RESULT (burnt: cards v8 already live + new v9; next free: cards v10); DECISIONS entry `D-cards-fan-carousel`; commit `.ai/` + screenshots.
