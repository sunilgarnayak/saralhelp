# Handoff — 2026-12-20 00:30 — the sports desk gets a signature

## Objective

Owner: "work really hard and use all your skills to achieve the top, you can [use] anything from internet, maybe assets, designs, codes, new skills, plugins etc."

## Starting point

D-044 had left the band clean (0 Hallmark FAIL, axe 0, 0 overflow) but at 7.8/10 Awwwards-weighted: craft was fine, **creativity was the floor** — a classic newspaper desk with no device of its own.

## What was built (D-045)

`wp/news-feed.css` → `media/site/news-feed.v34.css`
`wp/news-feed.js` → `media/site/news-feed.v31.js`

1. **Signature — the desk answers the eye.** A decorative second image (`.shf-sport-img--alt`, `alt=""`, `aria-hidden`) sits over the poster inside the matte. Pointer-enter or focus on an index row fades in that story's own art (280ms); leave/blur fades back to the lead poster.
   - Fades in **only after the image has decoded** → never a dark hole on first hover.
   - The three preview arts are warmed on first `pointerenter`/`focusin` of the list, and **only on `(hover: hover)`** → phones never pay the bytes.
   - `sportGen` generation counter: a late load from the previous region cannot paint over the current one.
2. **Print voice.** 2px section rule above the index (heavier than the hairlines inside), serif index numerals sharing the title's first baseline, one staggered 6px rise of the three rows as the desk enters view (IO adds `.is-in`; without JS nothing is hidden).
3. **Reduce.** `prefers-reduced-motion` kills the preview fade and the stagger (verified: `animation-name: none`, `transition: 0s`).

No dependency, skill or plugin was added: the gap was design, not tooling, and tooling would not have changed a pixel.

## Measured live

| Check | Result |
|---|---|
| Versions | `news-feed.v34.css` (`text/css`), `news-feed.v31.js` |
| Hover row 2 / 3 | `tennis.webp` / `cricket.webp`, opacity 1 after `naturalWidth 1440`; back to 0 on leave |
| Keyboard | focus previews, blur reverts |
| Region switch | overlay `src` cleared, lead poster kept, counter bumped |
| Blank-during-load | none (class withheld until decode) |
| Plate | 1040×535 @1440 · 944×522 @1024 · 688×938 @768 · 347×816 @375 · 292×803 @320 |
| Overflow | 0 at every width |
| axe (wcag2a/aa, 21a/aa, best-practice) | 0 violations |
| sloplint on the section | 0 FAIL · 0 REFLEX · 0 WARN |
| Console / 4xx | none |

Screenshots: `%TEMP%\opencode\z-light-1440.png`, `z-preview.png` (cricket), `z-dark-1440.png`, `z-375.png`, `h-tennis.png`, `h-cricket.png`.

## Honest score after

- **Nielsen 31/32** · **ui-ux-pro-max 13 pass / 0 fail / 1 partial** · **Hallmark 0 FAIL / 0 REFLEX (P4 H5 E5 S4 R5 V4)**
- **Awwwards-weighted 8.3/10** — Design 8.5, Usability 8.5, **Creativity 8.0** (was 6.5), Content 7.5.

Why still not 10: creativity and specificity are judgement axes, and a judge looks at the whole page — the rest of the feed is plainer than this desk, so the page would price in below the module. Raising the number without earning it would be a fabricated pass.

## Known trade-off (owner decision)

While a row is hovered the poster shows that story's sport under the lead headline. It is signalled only by the row title turning cream and reverts on leave. If the owner dislikes it, one line kills it cleanly:

```css
.shf-sport-img--alt { display: none; }
```

## Options considered and rejected

- Dimming the story column while previewing — costs the reader the headline, worst for keyboard users.
- A caption panel over the poster — the band's own rule is no overlay on the picture.
- Hover-swap on touch — no hover to express, and it would fire on the way to navigation.
- Installing a new skill/plugin — nothing in the toolchain was the bottleneck.

## Still open

- `media/site/news-feed.v31.css` (early bad content-type) is unreferenced in R2; delete when convenient.
- Unverified: real screen readers, Firefox/Safari, real touch hardware, 200% zoom, and the preview on a slow connection (the decode guard is what protects it).
- Band remains landing-view only.
