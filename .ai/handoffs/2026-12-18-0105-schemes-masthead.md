# Handoff: Schemes masthead + page shell — **deployed live 2026-12-18 ~01:30 IST**

> **Deploy addendum (2026-12-18 01:30):** deployed by user request — R2 `media/site/schemes-masthead.v2.css`
> (v1 was uploaded first, then bumped to v2 for a column fix), WP page 18 content set
> (`wp:html` block), Cloudflare purge-everything, live-verified. Commit made after this note.
> Live measured (fresh, cache-busted URL): plate 1200px left 120 / shell container 1200px left 120 @1440
> (h2 at 160 = plate content column); @1176 both left 47; @375 both left 38 (plate 299px — same theme
> global-padding reduction as live /news/, shared-chrome item); @320/overflow 0; console 0 errors;
> stock "Schemes" title `display:none` (masthead owns the only visible h1).
> **v1→v2 fix:** the theme's `alignfull` negative margins pulled `.sh-schemes-shell` to viewport edge,
> putting its column at x=88/14 while the plate sat at x=120/38 — `.sh-schemes-shell` now carries
> `margin: 0 !important` exactly like `.sh-masthead`, so the section sits inside the theme's global
> padding and both columns centre identically (plate and shell left edges now equal at 1440/1176/375).
> Note for other sections: R2 CSS is immutable — bump the version key on every change and update the
> page HTML link in the same deploy.

- **Date/time:** 2026-12-18 01:05 (+05:30)
- **Task:** Apply the same masthead/plate system used by `/news/` (DESIGN_SPEC: 1200px outer / 1120px content,
  40px inner padding desktop, 14px gutters + 18px padding on phones) to the Schemes section.
  Local work only in `D:\project\website`; no deploy, live site untouched.
- **Git status at start** (`git status --short`, git via `C:\Program Files\Git\cmd\git.exe` — not on PATH):
  other sessions had uncommitted changes in `.ai/DECISIONS.md`, `.ai/PROJECT_STATE.md`, `wp/liquid-glass.css`
  and untracked Finance files. None of those were edited, reverted or committed by this session.
  Education/Travel masthead files from parallel sessions also appeared during the work — untouched.

## Files created (this session only)

| Path | What |
|---|---|
| `wp/schemes-masthead.css` | Schemes overrides loaded **after** `news-masthead.css` (Finance pattern): policy-navy accent (`#0369A1` / dark `#7DD3FC`, the verified schemes-policy token from D-019/D-022), schemes-policy H1 gradient stops, plate art reuses existing `media/site/news-art.schemes-policy.v2.webp`, disclaimer/cards/topics styles, and the DESIGN_SPEC §3 page-shell tokens scoped to `.sh-schemes-shell` (`.sh-page-shell` gutters 20px/14px, `.sh-page-container` 1200px max, 40px/18px inner padding, `box-sizing: border-box`). |
| `wp/saralhelp-schemes-masthead.html` | Page content block for `/schemes/`: plate masthead (H1 “India Schemes, Explained Simply” + gradient line 2 + dek, search form → site search, official-notification disclaimer, 3 action cards, topic links) plus `.sh-schemes-shell` sections (“What every scheme page shows”, “Confirm it on the official notification”). No JS file — static pattern like Finance; no scheme names/benefits/eligibility/dates/schema invented. |

Card links are all real: `#schemes-search` (search wrap), `#how-scheme-pages-help` (shell section below),
`/category/schemes-policy/` (existing WP category). Topics link to existing categories
(schemes-policy, india-civic, politics, economy).

## How it was verified (local preview only)

Standalone preview built in `%TEMP%\opencode\schemes-preview\index.html` (script
`%TEMP%\opencode\build_schemes_preview.mjs`, mirrors the News preview pattern; preview-only header/footer
measurement bars and a copied `.sh-sr-only` rule are **not** shipped files). Served on `127.0.0.1:4176`,
measured with Playwright headless Chrome. Screenshots inspected at 1440 light, 375 light, 1440 dark;
screenshot smoke files in the repo root were deleted afterwards.

| Viewport | Plate outer (left) | Plate content | Shell container outer (left) | Shell content | Search | Cards | Overflow |
|---|---|---|---|---|---|---|---|
| 1440 | 1200px (120) | 1118px | 1200px (120) | **1120px** | 300px | 3 cols | 0 |
| 1176 | 1136px (20) | 1054px | 1136px (20) | 1056px | 300px | 3 cols | 0 |
| 768 | 728px (20) | 646px | 728px (20) | 648px | 300px | 2 + 1 | 0 |
| 375 | 347px (14) | 309px | 347px (14) | 311px | 300px | 1 col | 0 |
| 320 | 292px (14) | 254px | 292px (14) | 256px | 254px | 1 col | 0 |

- Plate: `max-width:1200px`, padding 40px desktop / 18px ≤720px (inherited from `wp/news-masthead.css`, unedited).
  Plate content is 1118px nominal-1120 minus its inherited 1px side borders; shell content is exactly 1120px.
  Plate and shell left edges align at every width (content starts 1px apart on desktop due to the plate border).
- `document.documentElement.scrollWidth === innerWidth` at all five widths; exactly one `<h1>`; logical h1→h2 order.
- All card anchors resolve; no unnamed inputs/buttons/links; card focus shows a 3px solid outline; search input focusable.
- Axe-core 4.10.2 (WCAG 2a/2aa/21a/21aa injected locally): **0 violations, 23 passes**, `color-contrast` incomplete
  (glass/gradient surfaces — same known incomplete as News D-017; scheme accent tokens are the AA-verified
  schemes-policy values from D-022, with the note colour darkened to `#0C4A6E` light / `#BAE6FD` dark).
- Dark mode (`html[data-theme="dark"]`): plate and shell tokens flip correctly (spot-checked computed colours).
- Console: only the preview server's `/favicon.ico` 404.
- Impeccable detect on the two new files: 1 warning (`border-accent-on-rounded` on the card top border).
  Kept deliberately — it is the incumbent pattern shared with News arc cards and Finance cards; changing it
  would diverge from the system this task says to reuse. Brief wins over the generic warning.
- **Not run:** Lighthouse/CWV, forced-colors rendered check, screen-reader pass, live-site check (no deploy).
  SEO metadata/canonical/JSON-LD for `/schemes/` are WordPress/theme-level and are not in these files;
  no structured data was added because there is no real scheme content to describe.

## Shared changes needed (reported, not made — other sessions own these files)

1. **`wp/liquid-glass.css` (header/footer owner):** move the DESIGN_SPEC §3 tokens (`--sh-page-max` 1200px,
   `--sh-content-max` 1120px, `--sh-gutter` 20px, `--sh-page-pad` 40px, `--sh-gutter-sm` 14px,
   `--sh-page-pad-sm` 18px) into `:root`, and align the header capsule/footer inner column to
   1200px outer / 1120px content (current capsule is 1080px/980px scrolled — DESIGN_SPEC §4 deviation),
   keeping the 34px search-spotlight gap. This file had uncommitted changes from another session throughout.
2. **`.ai/DECISIONS.md` / `PROJECT_STATE.md` / `TASK_QUEUE.md`:** add the Schemes decision entry (next free
   number at integration time) and queue updates. Not written by this session because those files carried
   other sessions' uncommitted changes at start; this handoff is the record to integrate from.
3. **Deploy (only when the user asks):** upload `wp/schemes-masthead.css` to R2 as
   `media/site/schemes-masthead.v1.css`; set the `/schemes/` page content to
   `wp/saralhelp-schemes-masthead.html` (it already references `news-masthead.v6.css` + `schemes-masthead.v1.css`);
   neutralise WP theme global padding on that page; purge Cloudflare; re-measure live at
   1440/1176/768/375/320 (live WP loses ~15px scrollbar + theme margins — DESIGN_SPEC §1).
4. **Indexing:** `/schemes/` currently has no real scheme articles. Keep it `noindex` while blank or publish
   real, sourced scheme guides (same open item already logged for `/news/` in TASK_QUEUE).

## Remaining deviations

- Real site header/footer still at 1080px capsule width until the chrome owner applies item 1 above;
  the Schemes plate and shell themselves already follow 1200/1120.
- No rotating 3-card arc/carousel: Schemes has no posts to rotate, so the Finance-style static
  1/2/3-column card grid is used inside the same plate (hero/search/3-card pattern “where it fits”).
- Plate content 1118px vs shell 1120px (inherited 1px plate borders; DESIGN_SPEC nominal is 1120px).
