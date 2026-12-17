# Layout spec — SaralHelp live pages

- **Date:** 2026-12-18
- **Status:** binding for new page work; existing pages must be migrated to it.
- **Reference surface:** the V6 `/news/` masthead plate (`wp/news-masthead.css`).

This spec exists so every page uses the same widths as the news masthead. Do not invent per-page containers.

## 1. Reference measurements (masthead plate)

| Item | Desktop (≥721px) | Phone (≤720px) |
|---|---|---|
| Masthead section side padding | 20px | 14px |
| Plate `max-width` | **1200px** | fills width |
| Plate inner padding | 36px 40px 14px | 32px 18px 10px |
| **Plate content column** | **1120px** (1200 − 80) | plate − 36 |
| Arc stage | may bleed 40px each side (1198px) | no bleed |

Measured: 1200px plate / 1120px content at 1440; plate = viewport − 40 on smaller screens (live WordPress pages additionally lose ~15px scrollbar + theme margins — neutralise those, see §3).

## 2. Site-wide rule

- Every page uses an outer container of **1200px max**, centred.
- Text/content inside that container starts at **1120px max** (40px inner padding per side), i.e. the plate content column.
- Phone: outer container fills the viewport minus **28px** (14px side gutters); inner padding **18px**.
- The header and footer should align to the same **1200px outer / 1120px content** column so they line up with the plate.
- Never let a page section exceed the 1200px outer width; never centre long text beyond the 1120px content column.
- Full-bleed backgrounds are allowed (backgrounds may span 100vw); the content inside still follows the 1120px column.

## 3. Implementation

Add these tokens to the site chrome (e.g. `liquid-glass.css` `:root`) and use them everywhere:

```css
:root {
  --sh-page-max: 1200px;       /* outer */
  --sh-content-max: 1120px;    /* inner content */
  --sh-gutter: 20px;           /* masthead section / page side padding */
  --sh-page-pad: 40px;         /* inner padding on desktop */
  --sh-gutter-sm: 14px;        /* ≤720px */
  --sh-page-pad-sm: 18px;      /* ≤720px */
}

/* Any page shell / section that should line up with the plate */
.sh-page-shell { width: 100%; max-width: none; margin: 0; padding-inline: var(--sh-gutter); }
.sh-page-container {
  max-width: var(--sh-page-max);
  margin-inline: auto;
  padding-inline: var(--sh-page-pad);
}
@media (max-width: 720px) {
  .sh-page-shell { padding-inline: var(--sh-gutter-sm); }
  .sh-page-container { padding-inline: var(--sh-page-pad-sm); }
}
```

For ordinary content pages (no plate), wrap the main content in `.sh-page-container`; that gives a 1120px text column.

**WordPress specifics:** full-width page sections must neutralise the theme's global padding/margins (`has-global-padding`, alignfull/wide offsets) so the 1200px container is the outer edge. Check the rendered width, not just the CSS.

## 4. Current deviations to fix (audit list)

- Header capsule is currently **1080px** (980px when scrolled) — narrower than the 1200px plate. Align it to 1200 outer / 1120 content, keeping the 34px search-spotlight gap.
- `/news/` is the reference; other pages still use theme defaults and may be narrower.
- The old static preview (`index.html` / `styles.css`, D-005) used a **1248px** container and is **not** the live reference; ignore it for live pages.

## 5. Verification

For every page, measure at **1440, 1176, 768, 375 (and spot-check 320)**:

- Outer container ≤ 1200px; content column ≤ 1120px (plus padding) on desktop.
- Left/right edges of header content, page headings, cards and footer align to the same column.
- No horizontal overflow: `document.documentElement.scrollWidth === innerWidth`.
- On phones: outer = viewport − 28px, content = outer − 36px; no element overflows.
- Screenshot + computed widths recorded in the handoff/QA notes.
