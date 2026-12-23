# Cards studio: fan carousel replaces the Featured-cards rail — short design

**Date:** 2026-12-23 · **Status:** approved (owner picked real card art + dark display case)

## Intent

Replace the "Featured cards" section at the top of the Banking → Credit Cards studio
(`/finance/#banking/credit-cards`) — currently a prev/next rail of 7 cards — with the
owner's supplied **fan carousel** (5 visible cards on an arc, infinite wrap, drag/click/keys),
spanning the full horizontal width. The rest of the studio (optimizer, all-cards grid,
compare, FAQ) is untouched.

## Approaches considered

1. **Fan inside `dash-cards.js` as a scoped section (chosen).** The featured rail block is
   replaced by a fan stage rendered from the same `FEATURED` real-card list; styles injected
   in the file's existing scoped `#sh-cc-css` block. One file changes; deploy surface stays
   `dash-cards.v9.js` + page-17 ref bump. Matches how every studio wave has shipped.
2. Separate `fan-carousel.css`/`.js` R2 pair. Two more keys and purge URLs for ~300 lines
   that only this studio uses — rejected.
3. Port the reference file wholesale (fake APEX/VERDE cards, fixed-position ambient glow,
   vertical-wheel hijack). Rejected: fake data violates the no-fabrication rule; fixed glow
   bleeds over the whole page; wheel hijack breaks page scroll.

## Design decisions

- **Real data only.** The 7 fan cards are the existing `FEATURED` list (HDFC Infinia Metal,
  ICICI Emeralde, Axis Atlas, ICICI Amazon Pay, HDFC Tata Neu Infinity, Federal Scapia,
  SBI Cashback). Faces reuse the studio's existing card art (real brand colours from
  `card_style`, real product image when present) inside the fan shells + real issuer name
  and network. The masked number stays the generic `•••• •••• •••• 4721` the studio already
  uses; **no fake cardholder names, expiry dates, or perks**.
- **Details panel under the fan:** active card's real name, a real one-line summary
  (network · issuer · fee label from `feeLabel()`), and perk pills from real data (headline
  reward rate, lounge visits, fee/waiver). An explicit **"Full terms"** button opens the
  existing detail modal (click-on-card is used for focusing, per the fan interaction model).
- **Dark display case in both themes** (owner's pick): the band keeps its own dark backdrop
  regardless of `data-theme`; light theme needs no variant.
- **Scoped ambient glow:** the reference's `position:fixed` viewport glow becomes an
  absolute glow inside the stage band, tinted by the active card's brand accent. Sheen/glare
  animation suppressed under `prefers-reduced-motion`; fan repositions instantly (no 700ms
  transitions) under reduced motion.
- **Interactions:** pointer drag (90px step threshold like the reference), click a side card
  to bring it forward, ArrowLeft/Right with a roving tabindex on the centre card, and
  **horizontal wheel only** (vertical wheel passes through — page scroll must keep working).
- **Full-bleed band:** stage spans the viewport width using the same 100vw + overflow-clip
  technique as the article "more-from-the-newsroom" band; overflow must stay 0 at
  1440/768/375/320. Card size + fan offsets scale via CSS custom props at the reference's
  1080/760/480 breakpoints.
- **A11y:** stage is a labelled group; each card a real button with accessible name; details
  panel `aria-live="polite"`; visible focus states; centre-card title is real text (no h1 —
  the studio h2 hierarchy stays intact).

## Constraints

- Version keys: live today `dash-cards.v8.js`; ship **v9**; never overwrite burnt keys.
- `schemes-studio`-style contract: `dash-cards` `mount(el, ctx)` signature and the
  `openCard` modal path stay intact (other sessions' code calls into these).
- Deploy per `.ai/DEPLOY-PROTOCOL.md`: claim in COORDINATION, preview-key verify, guarded
  ref swap on page 17, LS+CF purge, live verify, commit, `.ai/` updates.
- Zero console errors; AA contrast on the dark band in both themes.

## What's left to the builder

Exact fan geometry tokens, the details-panel composition from real fields, and the
full-bleed clip mechanics — settled during implementation with rendered checks at
1440/768/375/320 in light + dark.
