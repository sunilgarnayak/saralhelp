# Handoff: landing #desks News slide images (owner Gemini set) - 2026-12-29 00:50 IST

## Objective
Owner: "we need more images ... images should not be reused" + "for news, we need five images, one for that background, then for those 5 tiles ... these tiles should represent the category of news" → owner supplied 6 Gemini PNGs in `C:\Users\sunil\Downloads\`.

## What was done
- Originals copied to `inbox/landing-news/news-{press,civic,politics,policy,science,entertainment}-source.png`.
- 6 new WebP in `landing/img/` (q80, effort 5, Lanczos):
  - `desk-news-press-1600.webp` 1600×900 (289 KB) - wall of newspaper front pages → News slide backdrop (`.dk-wide img`, also drives the pinned `.dk-ink` wallpaper). Source 2436×1600, crop top 115 / 1370 tall.
  - `desk-news-civic-960.webp` 960×720 (135 KB) - new Lok Sabha chamber (no watermark; 2048×1536 centre crop).
  - `desk-news-politics-960.webp` 960×720 (30 KB) - inked-finger vote on red (crop 2160×1620 at x90,y0; sparkle cut).
  - `desk-news-policy-960.webp` 960×720 (93 KB) - Indian flag + govt file signed (crop 2035×1526 at x326,y0; sparkle cut).
  - `desk-news-science-960.webp` 960×720 (78 KB) - rocket launch over Earth (crop 2106×1580 at x120,y0; sparkle cut).
  - `desk-news-entertainment-960.webp` 960×720 (48 KB) - gold trophy on red (crop 2106×1580 at x140,y0; sparkle cut).
  - Sparkle crop verified by eye on bottom-right corner crops (`%TEMP%\opencode\img-audit\out-br.png`); press + civic sources had no sparkle.
- `landing/index.html`: News slide only - `.dk-wide img` → `desk-news-press-1600.webp` (alt "A wall of newspaper front pages, from travel and business to markets"), 5 `.dk-cards img` → civic, politics, policy, science, entertainment tiles (each width 960 height 720, alt="", loading=lazy). #desks comment line notes the set. No CSS/JS changes; other five slides untouched (still old placeholder photos).

## Verified
- Playwright pinned 1440×900 dark + light: `#desks.is-pin` true, 5 unique card srcs, `.dk-ink img` src = press-1600 with alt, pageX 0, 0 page errors.
- Fallback (reduced motion, 1440×900) and 390×844: all 6 images complete + naturalWidth>0, pageX 0, screenshot reviewed.
- Screenshots: `%TEMP%\opencode\img-audit\{qa-1440-dark-news,qa-1440-light-news,qa-fallback-news2,qa-390-news}.png`.

## Open / notes
- Policy tile shows "SECRET • अति गोपनीय / Ministry of Defence" on the document; at tile size it reads as govt file on the flag, but it is defence, not welfare schemes - swap if the owner wants.
- Science tile is a NASA-style shuttle, not an Indian rocket.
- Backdrop collage has readable mastheads (THE TRAVELER / BUSINESS NEWS / THE FINANCIAL REPORT); scrim unchanged.
- Next slides (Finance, Local, Travel, Education, Schemes) still use old placeholder/hero photos; Finance search list handed to owner 00:50.
- Local preview only; not deployed.
