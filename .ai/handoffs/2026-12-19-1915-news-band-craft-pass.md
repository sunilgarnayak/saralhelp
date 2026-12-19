# Handoff: /news/ sports band "10/10" craft pass

- **Date/time:** 2026-12-19 19:15 (local)
- **Follows:** `.ai/handoffs/2026-12-19-1834-news-sports-band-and-red-glass.md`
- **Live:** `news-feed.v26.css` + `news-feed.v21.js`

## What changed

| Area | Before | Now |
|---|---|---|
| Band byline | `Sports Desk · Yesterday · 5 min read` (middot chain) | three spans divided by hairlines (`.shf-sport-metai`) |
| "More in sports" rows | 10px li padding, only the title was clickable | whole row is one anchor with the time inside, 45px on one line |
| "Read the story" | 32px tall | 42px, and 48px under `(pointer: coarse)` |
| Band colours | hex/rgba literals in the rules | `--f-band-*` tokens on `.sh-feed` + dark overrides |
| Red pane when stacked (≤899px) | 74% glass over the near-white page → washed to ~3:1 white text | solid `#A31616`, no backdrop filter, >7:1 |
| Masonry track min | 320px (3 columns only from ~1036px) | 300px → 3 columns + reel split from ~1016px (iPad 1024 no longer gets a full-width reel with a dead lead column) |
| Band image | eager | `loading="lazy"` (far below the fold) |
| Card surface | pure `#FFFFFF` | `#FCFCFF` (Hallmark rule 7a; also tints the reel card, live dot, pager) |

## Verified (live, fresh browser context each run)

- 320 / 375 / 768 / 1024 / 1440: no horizontal overflow, no console or page errors, `4xx` none.
- `moreBg` = `rgba(163,22,22,.74)` + `backdrop-filter: blur(30px) saturate(1.8)` at 1024/1440; `rgb(163,22,22)` + `none` at ≤899.
- Band image loads (`football.webp`, 1440×867) after scroll; `loading="lazy"` set.
- Byline renders 3 cells, dividers 1px; rows 82px (2-line titles); CTA 42px.
- 1024 now `cols: 3`, `is-split: true` (was 2 / false).
- Focus ring visible on the CTA; reduced-motion keeps transitions at 0.15s (colour only).
- Hallmark `sloplint news-feed.css --genre editorial`: rule 7a (pure `#fff`) failures gone; remaining 125 are rule 48 (tokens declared on `.sh-feed`, not `:root`) — a file-layout opinion, not a defect.

## Deliberately not done

- Type-system unification (Inter on the India/International switch, Manrope in the footer) — those rules live in `liquid-glass.css`, another session's file.
- Hero "Verified from official sources." gradient — it is the owner's brand line; needs their call.
- `1/n` pager pill inside the rail cards — the pill groups two buttons with a count over arbitrary art; a quiet text count would lose the controls.
- Cricket / tennis still have no photo (fallback `football.webp`).

## Next deploy

Copy `%TEMP%\opencode\bump-feed26.php`, change the two version strings, upload with `put_css.mjs` / `put_js.mjs`, run over ssh, purge LiteSpeed then Cloudflare, verify plain `/news/`.
