# Handoff: landing #desks Travel slide images (owner Gemini set) - 2026-12-29 01:50 IST

## Objective
Fourth of six #desks slides. Owner supplied 6 Gemini PNGs in `C:\Users\sunil\Downloads\` (01:35–01:45).

## Mapping (source -> output in landing/img)
| Source | Output | Size / KB | Crop (from source) |
|---|---|---|---|
| `backdrop.png` airport terminal at night + plane | `desk-travel-airport-1600.webp` (backdrop) | 1600×900 / 82 | 2464×1386 at x130,y40 |
| `Gemini_Generated_Image (5).png` Vande Bharat at station | `desk-travel-train-960.webp` | 960×720 / 71 | 2048×1536 at x318 |
| `(8).png` plane top-down over turquoise sea | `desk-travel-flight-960.webp` | 960×720 / 84 | 1963×1472 at x349 |
| `Gemini_Generated_Image.png` blue double-decker bus | `desk-travel-bus-960.webp` | 960×720 / 76 | 1963×1472 at x345 |
| `(9).png` in-cabin phone flight tracker | `desk-travel-routes-960.webp` | 960×720 / 50 | 2016×1512 at x336 |
| `_2d2130ef6256067b.png` Taj Mahal | `desk-travel-destination-960.webp` | 960×720 / 70 | 1963×1472 at x418 |

- All 6 sources carried the bottom-right Gemini sparkle; every crop excludes it (`%TEMP%\opencode\img-audit\travel-br-out.png`).
- Originals copied to `inbox/landing-travel/travel-{airport,train,flight,bus,routes,destination}-source.png`.
- `landing/index.html`: Travel slide only - `.dk-wide img` → `desk-travel-airport-1600.webp` (alt "An airport terminal lit up at night with an aeroplane taking off above it"), 5 `.dk-cards img` → train, flight, bus, routes, destination; #desks comment notes the set. No CSS/JS.

## Verified
- Playwright pinned 1440×900 dark + light, Travel step (track top + 3.3 × step): `#desks.is-pin`, on=3 lead "Travel", 5 tiles complete, `.dk-ink img` = airport-1600 ok, pageX 0, 0 errors.
- Fallback reduced motion 1440: all 6 Travel-slide images complete.
- Screenshots `%TEMP%\opencode\img-audit\{qa-1440-dark-travel,qa-1440-light-travel,qa-fallback-travel}.png`.

## Open / notes
- Bus tile: UK-style double-decker with small "Poole / Westbourne / Bournemouth" stop text and a big "India" side ad (AI). Reads as a blue bus at tile size.
- Tracker phone: shows MLE → CMB (Malé to Colombo) and misspells "DESAMATION"; tiny at tile size.
- Remaining slides untouched: Education, Schemes. Local preview only.
