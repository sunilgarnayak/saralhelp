# Architecture — Website (News / Finance / Local / Education)

> Status: **Editorial front-page preview exists** (`index.html`, `styles.css`, `assets/`) on Fluent 2 foundations. Production framework, brand, content sources, and production SEO infrastructure remain open (T-01/T-03). Preview decisions: D-003 (direction), D-004 (layout/token amendments), D-005 (editorial redesign — current visual world).

## Stack

- **Preview (current):** dependency-free static HTML + CSS, no JavaScript, no build step. Served by any static file server or opened directly.
- **Production framework / version:** TBD (T-01) — evaluate React/Next.js + `@fluentui/react-components` vs. Astro + Fluent tokens with `principal-architect`.
- **Styling / design tokens:** CSS custom properties mapped from `@fluentui/tokens@1.0.0-alpha.25` (`webLightTheme`, `webDarkTheme`, `brandWeb` ramp) plus named editorial layout tokens. One self-hosted display font (`assets/fonts/source-serif-4-latin.woff2`, Source Serif 4, OFL 1.1).
- **Content/data source (CMS, database, APIs):** TBD (T-03). Preview copy is illustrative and labelled demo; photos are CC0 stock placeholders (`assets/CREDITS.md`).
- **Hosting / deployment:** TBD.

## Rendering and routing

- **Preview:** one static document at `/` (`index.html`). No article routes exist yet, so cards are intentionally non-interactive (no dead links).
- **Production:** rendering per section TBD (SSG for editorial pages; SSR/ISR only where needed). URL map TBD in T-01.

## Folder structure

```text
D:\project\website\
├─ AGENTS.md                  project instructions
├─ PRODUCT.md                 explicit-brief product assumptions (T-01/T-03 gaps marked)
├─ opencode.json              Playwright MCP (local, headless Chrome)
├─ index.html                 editorial front-page preview
├─ styles.css                 Fluent tokens, typography, responsive card grid
├─ assets\
│  ├─ news-bus.jpg            960×640 CC0 StockSnap photo (card 1)
│  ├─ finance-office.jpg      960×640 CC0 StockSnap photo (card 2)
│  ├─ local-bookshop.jpg      960×640 CC0 StockSnap photo (card 3)
│  ├─ CREDITS.md              photo sources/creators/processing + font licence note
│  └─ fonts\
│     ├─ source-serif-4-latin.woff2   Source Serif 4 variable (400–800), Latin subset
│     └─ LICENSE-SourceSerif4.md      SIL OFL 1.1
└─ .ai\                       state, architecture, decisions, queue, handoffs
```

## Design system (D-005, on D-003/D-004 foundations)

> **Live-site layout (2026-12-18):** `.ai/DESIGN_SPEC.md` is binding — every page uses a **1200px outer / 1120px content column**, header and footer included. The 1248px preview container described below is legacy and is **not** the live reference.

- **Art direction:** editorial newsroom in "ink and Fluent blue" — deep brandWeb ink masthead (`#061724`) with serif wordmark and desk list, light neutral canvas, serif headlines, real photography on every card, brandWeb accent limited to desk tags and the wordmark dot. No gradients, glass, glows, blobs, or icon decoration.
- **Typography:**
  - Display face: **Source Serif 4** (preloaded, `font-display: swap`) — wordmark 30px Bold (26px <640), h1 `clamp(2.25rem, 1.5rem + 2.2vw, 3.5rem)` (36px @320/375 → 56px @1920) Bold / 1.06 / -0.02em, card title 24px (26px ≥1024) SemiBold / 1.2 / -0.01em, both `text-wrap: balance`.
  - Base face: Fluent stack (`Segoe UI` first) — dek 16/24 (18/28 ≥768) fg2, summary 16/24 fg2, desk tag 12/16 SemiBold, sample label 12/16, card footer 13/18, page-head note 13/18, masthead desks 14/20 (13/18 <640), badge 12/16 SemiBold, site footer 13/20.
  - Weights used: 400 / 600 / 700. Minimum body copy 13px (metadata only); primary text 16px+.
- **Colour tokens — light (`webLightTheme`):** foreground `#242424` / `#424242` / `#616161`; backgrounds `#ffffff` / `#fafafa` / `#f5f5f5`; strokes `#d1d1d1` / `#e0e0e0`; brand foreground `#0f6cbd` / `#115ea3`, brand surface `#ebf3fc`; focus `#000000` + `#ffffff`; shadow ambient/key `rgba(0,0,0,.12)` / `rgba(0,0,0,.14)`.
- **Colour tokens — dark (`webDarkTheme`, `prefers-color-scheme: dark`):** foreground `#ffffff` / `#d6d6d6` / `#adadad`; backgrounds `#292929` / `#1f1f1f` / `#141414`; strokes `#666666` / `#525252`; brand foreground `#479ef5` / `#62abf5`, brand surface `#082338`; focus `#ffffff` + `#000000`; shadow ambient/key `rgba(0,0,0,.24)` / `rgba(0,0,0,.28)`.
- **Ink masthead tokens (same in both themes):** background `#061724`, on-ink `#ffffff`, on-ink muted `rgba(255,255,255,.76)`, on-ink stroke `rgba(255,255,255,.28)`, accent dot `#62abf5` (`--colorBrandLight`).
- **Card surface:** `colorNeutralBackground1` (`#ffffff` light on `#f5f5f5` canvas, `#292929` dark on `#141414` canvas) + `shadow4` (`0 0 2px ambient, 0 2px 4px key`) + 1px stroke2, so cards separate from the canvas in both themes (D-004 keeps the deviation from `colorNeutralCardBackground`).
- **Spacing / layout tokens:** Fluent alias scale 4/8/12/16/20/24/32px as variables; layout custom properties — container max 1248px, gutter 24px (16px <768), grid gap 20px (<768) / 24px, card padding 24px (20px <768), masthead min-height 76px (64px <640; wraps to ~84px on small phones once the desk list takes a second row), section padding 28/48 (mobile), 36/56 (≥768), 48/72 (≥1024).
- **Grid / responsive:**
  - ≥1024px: 3 equal cards in one row (`repeat(3, minmax(0, 1fr))`), verified 309px @1024, 384px @1440/1920.
  - 768–1023px: 2 cards in the first row; third card spans both columns with an image-left / body-right layout (`0.9fr / 1.1fr`, media fills height), verified 348px + 348px and 720px @768, 414px + 414px and 852px @900.
  - <768px: single column, 16px gutters, 20px gap.
- **Radius / stroke / elevation:** cards 8px (`borderRadiusXLarge`), desk tags / badge / skip link 4px (`borderRadiusMedium`); 1px borders; `shadow4` only on cards. Cards are non-interactive (no hover elevation, no pointer cursor).
- **Components:** skip link; masthead (wordmark link, desk list, "Demo preview" chip); page head (h1, dek, dateline + sample-content note — left-aligned at 768–1023px, right-aligned ≥1024px); news grid; news card (`figure` 3:2 photo, desk tag, "Sample story" label, `h2` headline, summary, footer meta line); site footer disclaimer.
- **Accessibility:** landmarks (`header`, `main#main-content[tabindex="-1"]`, `footer`), one `h1`, one `h2` per card referenced by `aria-labelledby`, `lang="en"`, meaningful image `alt`, `:focus-visible` 2px outlines (white on ink), skip link revealed at top 16px on first Tab, `::selection` uses brand surface. No motion; nothing depends on hover or colour alone.

## SEO infrastructure

- **Preview (intentionally limited):** unique `<title>` ("Latest news — Newsroom | Fluent 2 design preview"), meta description, `robots: noindex, nofollow`, viewport + color-scheme, `theme-color` `#061724`, inline `data:,` favicon, `lang="en"`, semantic heading order, no fake links, no structured data. No canonical/OG/sitemap/robots.txt because there is no production domain and the page is demo-only. Demo honesty markers: masthead "Demo preview" chip, page-head "Sample content for design preview", "Sample story" on every card, "Byline and date to be added" card footers, `data-status="demo"` on grid + cards, footer disclaimer.
- **Production (T-01/T-04):** framework metadata API, absolute canonical URLs, Open Graph/Twitter, sitemap of indexable canonical URLs, robots.txt, JSON-LD for visible true content (Organization/WebSite/WebPage; per-section types only with real data). Replace sample photos/copy with licensed editorial imagery and real reporting; remove demo labels then.

## Performance

- **Preview (fresh local load, unthrottled headless Chrome diagnostic — not field data):** 6 requests (`/`, `styles.css`, font woff2, 3 JPEGs), all 200. Transfer ≈ 450KB: HTML ≈ 5KB, CSS ≈ 11KB, font ≈ 120KB, images 72KB + 135KB + 106KB. LCP ≈ 48ms (first card photo, `fetchpriority="high"`), CLS 0, DOMContentLoaded ≈ 11ms, load ≈ 13ms. Font is preloaded; below-fold images are `loading="lazy"`; all images have explicit `width`/`height` and CSS `aspect-ratio: 3 / 2` to prevent layout shift.
- **Budgets (production targets):** LCP ≤ 2.5s, INP ≤ 200ms, CLS ≤ 0.1 (75th percentile field targets).

## Environment variables (names only — never values)

- None for the static preview.
- TBD for production (CMS/analytics/Search Console).

## Remote access (2026-12-18)

- **SSH host alias:** `milesweb` in `C:\Users\sunil\.ssh\config` → host `45.199.139.30`, port `22`, user `saralhel1`, key `C:\Users\sunil\.ssh\milesweb_ed25519` (`IdentitiesOnly yes`). Private key stays local; never commit it.
- **Key install:** added via mPanel → Developer Tools → SSH Keys as `saralhelp-agent 2026-12-18`; fingerprint `SHA256:pxQUtLQXBR9w2n3HbzvgSjJVK6Hjn41m2XKNgMpZfeE` (ED25519, no passphrase so automation can connect). No other SSH keys were present in the panel.
- **SFTP:** `.env` `SFTP_HOST` / `SFTP_USER` / `SFTP_KEY_PATH` now point at the same host/user/key; `sftp milesweb` works.
- **WordPress root:** `/var/www/fe0e50e5-1f82-4aa1-a7d1-9efa1572010e/public_html`; **WP-CLI** `/usr/bin/wp` (WordPress 7.2, PHP 8.2.36). Active plugins: LiteSpeed Cache, WP-CLI Login Server, Insert Headers and Footers; active theme: `ipsum`.
- **Browserless commands:**
  - `ssh milesweb "wp --path=\$HOME/public_html core version"`
  - `ssh milesweb "wp --path=\$HOME/public_html plugin list --status=active"`
  - `ssh milesweb "wp --path=\$HOME/public_html option get home"`
- **Initial panel step needed a browser** (mPanel login + SSH key); after that, SSH/WP-CLI work without one.

## Integrations

- Playwright MCP via `opencode.json` (local, headless Chrome, isolated). MCP working directory resolves to the OpenCode Default Project (`C:\Users\sunil\OneDrive\ドキュメント\Default Project`), so screenshot/console artifacts land in its `.playwright-mcp/` folder.
- TBD production CMS, analytics, Search Console.

## Mapping stack (2026-12-22, D-106)

- `/travel/` Find Routes uses MapLibre GL JS 5.9.0 (self-hosted R2 `media/site/maplibre.v1.js`/`.css`) + OpenFreeMap vector styles (`positron` light / `dark` dark) + Photon (OpenStreetMap) address search / reverse geocoding through the same-origin proxies `/wp-json/saralhelp/v1/routes/place` and `/routes/reverse`, and OSRM `steps=true` road directions through `/routes/road`. The stack is lazy-loaded on first plan open; Leaflet 1.9.4 assets remain on R2 but are no longer referenced by `#find-routes`.
- Reuse this stack for any future map surface; keep Photon behind the same-origin proxy (no third-party browser CORS) and keep OpenStreetMap/OpenFreeMap attribution visible.
- Place coverage for `#find-routes` (D-107): `media/site/routes-places.v3.json` = cities + stations + 153,609 India Post offices (compact `[officeName, pincode, lat, lon]` rows + `pins` district/state map). Lazy-loaded on first focus; ~2.7 MB gzipped.
