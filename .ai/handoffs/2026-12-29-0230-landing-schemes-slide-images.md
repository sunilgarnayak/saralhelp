# Handoff: landing #desks Schemes slide images (owner Gemini set) - 2026-12-29 02:30 IST

## Objective
Sixth and last of six #desks slides. Owner supplied 6 Gemini PNGs in `C:\Users\sunil\Downloads\` (02:15–02:26).

## Mapping (source -> output in landing/img)
| Source | Output | Size / KB | Crop (from source) |
|---|---|---|---|
| `BACKDROP.png` grid of 28 women on coloured backgrounds | `desk-schemes-people-1600.webp` (backdrop) | 1600×900 / 156 | 2400×1350 at x90,y81 (source 2688×1512, 16:9) |
| `Gemini_Generated_Image (1).png` emblem + magnifier over form | `desk-schemes-finder-960.webp` | 960×720 / 85 | 2160×1620 at x120,y14 |
| `Gemini_Generated_Image.png` flag + pen on office desk | `desk-schemes-central-960.webp` | 960×720 / 33 | 2100×1575 at x140,y12 |
| `(14).png` wooden India map with flag pins | `desk-schemes-state-960.webp` | 960×720 / 87 | 2100×1575 at x140,y12 |
| `(13).png` farmer couple in wheat field | `desk-schemes-beneficiary-960.webp` | 960×720 / 151 | 2100×1575 at x140,y0 |
| `(2).png` stethoscope on political map of India | `desk-schemes-health-960.webp` | 960×720 / 86 | 2100×1575 at x120,y12 |

- All 6 sources carried the bottom-right Gemini sparkle; every crop excludes it (`%TEMP%\opencode\img-audit\schemes-br-out.png`).
- Originals copied to `inbox/landing-schemes/schemes-{people,finder,central,state,beneficiary,health}-source.png`.
- `landing/index.html`: Schemes slide only - `.dk-wide img` → `desk-schemes-people-1600.webp` (alt "A mosaic of smiling Indian women on bright coloured backgrounds"), 5 `.dk-cards img` → finder, central, state, beneficiary, health; #desks comment notes the set. No CSS/JS.

## Verified
- Playwright pinned 1440×900 dark + light, Schemes step (track top + total × 5.5/6): `#desks.is-pin`, on=5 lead "Schemes", 5 tiles complete, `.dk-ink img` = people-1600 ok, pageX 0, 0 errors.
- Fallback reduced motion 1440: all 6 Schemes-slide images complete.
- FULL #desks integrity pass (`%TEMP%\opencode\img-audit\all-desks-check.mjs`): stepped k=0..5 → each slide on=k, lead matches (News, Finance, Local, Travel, Education, Schemes), ink = that desk's `<desk>-<name>-1600.webp` loaded, all 5 card tiles loaded; 0 duplicate card srcs among the 30 tiles, 0 duplicate wide srcs among the 6, 0 reuse of old placeholder / hero-fan / `desk-*-hero` files; pageX 0; 0 page errors. (The 6 `.dk-wide img` are display:none + loading=lazy in pinned mode, so not fetched there; they load in fallback as verified per slide.)
- Screenshots `%TEMP%\opencode\img-audit\{qa-1440-dark-schemes,qa-1440-light-schemes,qa-fallback-schemes,all-desk0..5}.png`.

## Open / notes
- Owner's 5th tile is a political map + stethoscope → named `desk-schemes-health` (health schemes, e.g. Ayushman Bharat); no "Apply & Track" visual was supplied for Schemes.
- Schemes backdrop (women grid) is bright/colourful; the pinned scrim darkens it enough for white text (reviewed).
- All six slides are now on owner-supplied images; the older placeholder files (`desk-<desk>.webp` Wikimedia photos, `latest-news-headlines-india-*` etc.) are still referenced by other sections (hero fan, #about, #why, #news) and remain on disk untouched.
- Local preview only; not deployed.
