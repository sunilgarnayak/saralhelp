# Handoff: landing #desks Finance slide images (owner Gemini set) - 2026-12-29 01:05 IST

## Objective
Second of six #desks slides. Owner supplied 6 Gemini PNGs in `C:\Users\sunil\Downloads\` (`Gemini_Generated_Image.png` .. `(5).png`, 00:54–01:00), 1 backdrop + 5 category tiles, none reused.

## Mapping (source -> output in landing/img)
| Source | Output | Size / KB | Crop (from source) |
|---|---|---|---|
| `(3).png` candlestick chart, dark | `desk-finance-chart-1600.webp` (backdrop) | 1600×900 / 43 | 2368×1332 at y182 (16:9) |
| `(4).png` calculator + printed charts | `desk-finance-market-960.webp` | 960×720 / 87 | 2048×1536 at x272 |
| `(5).png` stacked gold bars | `desk-finance-bullion-960.webp` | 960×720 / 92 | 2112×1584 at x120 |
| `Gemini_Generated_Image.png` coin stacks + 1000 note | `desk-finance-loans-960.webp` | 960×720 / 76 | 2132×1599 at x100 |
| `(2).png` bitcoin coins on Indian flag | `desk-finance-crypto-960.webp` | 960×720 / 110 | 2100×1575 at x170 |
| `(1).png` E20 petrol nozzle | `desk-finance-fuel-960.webp` | 960×720 / 52 | 2100×1575 at x100 |

- All 6 sources carried the bottom-right Gemini sparkle; each crop excludes it (verified `%TEMP%\opencode\img-audit\finance-br-out.png`).
- Originals copied to `inbox/landing-finance/finance-{chart,market,bullion,loans,crypto,fuel}-source.png`.
- `landing/index.html`: Finance slide only - `.dk-wide img` → `desk-finance-chart-1600.webp` (alt "A red and green candlestick stock chart on a dark screen"), 5 `.dk-cards img` → market, bullion, loans, crypto, fuel; #desks comment notes the set. No CSS/JS.

## Verified
- Playwright pinned 1440×900 dark + light, Finance step (scroll = track top + 1.3 × step): `#desks.is-pin`, on=1 lead "Finance", 5 tiles complete, `.dk-ink img` = chart-1600 ok, pageX 0, 0 errors.
- Fallback reduced motion 1440: all 6 Finance-slide images complete.
- Screenshots `%TEMP%\opencode\img-audit\{qa-1440-dark-finance,qa-1440-light-finance,qa-fallback-finance}.png` reviewed.

## Open / notes
- Loans tile: the note reads "1000" (old demonetised ₹1000); reads fine at tile size, swap if the owner minds.
- Local desk next: headings on live /local/ = Local search / Explore your area, Weather, Air quality, Fuel prices, Civic directory, Your MLA and MP.
- Remaining slides untouched: Local, Travel, Education, Schemes. Local preview only.
