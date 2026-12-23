# Scheme Finder — Fluent liquid-glass bubble tabs (v1) — 2026-12-23

Owner approved via question tool: hand-built bubble (no Annnimate subscription), main 6 tabs only, fuller Fluent look.

## Intent
The /schemes/ Scheme Finder tab bar should read as Fluent 2 / "liquid glass" — acrylic material, Fluent radii/elevation/type, and a liquid selection bubble that glides between tabs — while staying SaralHelp in colour and identity.

## Goals
- Main tab bar (6 tabs: Scheme Finder, Central Schemes, State Schemes, By Beneficiary, Apply & Track, Guides) restyled to Fluent 2 chrome.
- Hand-built selection "bubble" that glides between tabs (FLIP-style, interrupts gracefully), ~40 lines vanilla JS added to schemes-menu.js.
- AA contrast, keyboard/ARIA semantics untouched, reduced-motion instant reposition, no-GPU opaque fallback.

## Non-goals
- Sub-pills (sm-subtab), panels, other pages' tab bars unchanged.
- No GSAP, no new dependencies, no Annnimate code (paid/locked component — inspired-by only).

## Approaches considered
1. **Buy Annnimate Bubble Tabs** (€29/mo, GSAP+CustomEase): literal circle-cluster showcase effect; rejected — heavy, decorative, subscription dependency, wrong fit for a utility filter.
2. **Glass restyle only, no motion**: rejected — owner explicitly wanted the bubble feel.
3. **Hand-built Fluent glass + bubble glide** (chosen): ~2KB JS, no deps, reduced-motion safe.

## Design
- **Files:** `wp/schemes-menu.css` → v3 on R2 (immutable, bump refs on page 18); `wp/schemes-menu.js` → next version; page 18 refs; LS+CF purge; live verify; commit; `.ai/` updates.
- **Material:** Fluent acrylic — existing blur + Fluent neutral-stroke hairline + `shadow2`/`shadow4` soft ambient+key elevation + faint acrylic noise layer (data-URI SVG, ~3% opacity). Opaque rgba fallback under `@supports not (backdrop-filter)`.
- **Shape:** Fluent radius tokens — bar container `XLarge 8px`, tabs `Medium 4px` (replaces today's 999px capsule).
- **Type:** tab labels Fluent ramp — 'Segoe UI' stack (extend existing `--sm-ui`), 14px/20px (fontSizeBase300/lineHeightBase300), Semibold 600. Section h2 stays Source Serif. Panels/notes pick up Fluent body type + 4–8px radii lightly.
- **Colour:** stays SaralHelp (ink selection pill #0b0f14 light / white dark, saffron accent). Fluent blue deliberately not imported — it would fight the Civic-Ledger saffron system. Owner approved "fuller Fluent" with this caveat stated.
- **Bubble:** one `aria-hidden` pill element behind labels, positioned from the selected tab's rect. On switch: FLIP glide — transform translate+width, Fluent `curveDecelerateMid cubic-bezier(0,0,0,1)`, ~200ms (`durationNormal`), slight scaleX stretch (~1.06) mid-move for liquid feel, continues from current position if interrupted. `prefers-reduced-motion`: instant reposition. Window resize / font load: instant reposition.
- **A11y:** existing `role=tablist`/`tab`/`tabpanel` semantics and focus-visible outlines unchanged; bubble is decorative (aria-hidden); contrast unchanged (white on ink ≥ AA).
- **Known trade-off (recorded):** breaks the deliberate "visual parity with /news/ and /finance/ capsule bar" noted in schemes-menu.css v2's header; sub-pills stay in the old language until owner asks.

## Left to the builder
- Exact served version number of schemes-menu.js on page 18 (check refs before bumping; never reuse burnt keys).
- Whether the bubble pill also needs the dark-theme token remap test (yes — verify light + dark).
- Deploy per `.ai/DEPLOY-PROTOCOL.md` (claim, UA, purge, verify, commit, RESULT).
