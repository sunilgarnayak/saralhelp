# Handoff: landing #desks Local slide images (owner Gemini set) - 2026-12-29 01:35 IST

## Objective
Third of six #desks slides. Owner supplied 6 Gemini PNGs in `C:\Users\sunil\Downloads\` (`Gemini_Generated_Image*.png`, 01:22–01:29).

## Mapping (source -> output in landing/img)
| Source | Output | Size / KB | Crop (from source) |
|---|---|---|---|
| `(4).png` city skyline + park at dusk | `desk-local-city-1600.webp` (backdrop) | 1600×900 / 205 | 2480×1395 at x100,y32 |
| `(1).png` Delhi road map + 3 push pins | `desk-local-map-960.webp` | 960×720 / 190 | 2093×1570 at x233 |
| `Gemini_Generated_Image.png` umbrella in monsoon rain | `desk-local-weather-960.webp` | 960×720 / 42 | 2128×1596 at x216 |
| `(2).png` skyline in golden haze | `desk-local-aqi-960.webp` | 960×720 / 86 | 1963×1472 at x335 |
| `(3).png` industrial gas tanks/cylinders | `desk-local-fuel-960.webp` | 960×720 / 111 | 1877×1408 at x489 |
| `_53ab75eb53a08919.png` aerial Parliament / Central Vista | `desk-local-mla-960.webp` | 960×720 / 172 | 1792×1344 at x560 |

- All 6 sources carried the bottom-right Gemini sparkle; every crop excludes it (verified `%TEMP%\opencode\img-audit\local-br-out.png`).
- Originals copied to `inbox/landing-local/local-{city,map,weather,aqi,fuel,mla}-source.png`.
- `landing/index.html`: Local slide only - `.dk-wide img` → `desk-local-city-1600.webp` (alt "An Indian city skyline at dusk with a park and lake in the foreground"), 5 `.dk-cards img` → map, weather, aqi, fuel, mla; #desks comment notes the set. No CSS/JS.

## Verified
- Playwright pinned 1440×900 dark + light, Local step (scroll = track top + 2.3 × step): `#desks.is-pin`, on=2 lead "Local", 5 tiles complete, `.dk-ink img` = city-1600 ok, pageX 0, 0 errors.
- Fallback reduced motion 1440: all 6 Local-slide images complete.
- Screenshots `%TEMP%\opencode\img-audit\{qa-1440-dark-local,qa-1440-light-local,qa-fallback-local}.png` reviewed.

## Open / notes
- "fuel" tile is an industrial tank/cylinder plant, not a petrol pump; "mla" tile shows both old and new Parliament from the air. Reads fine at tile size.
- Live /travel/ headings: Travel · Rail Madad · IRCTC & Catering · Safety & Police · Find Routes · Ranked options · Train · Passenger tools · Flight · Bus · State bus corporations.
- Remaining slides untouched: Travel, Education, Schemes. Local preview only.
