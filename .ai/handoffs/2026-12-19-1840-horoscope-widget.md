
## 2026-12-19 18:40 - Horoscope widget handoff (liquid glass, real data, D-049)

**Objective:** replace the `/news/` horoscope card with the owner's liquid-glass widget, real API data, no invented forecasts.

**What shipped**
- `wp/hw.css` -> R2 `media/site/hw.v2.css`; `wp/hw.js` -> `media/site/hw.v3.js` (pure ASCII on purpose: earlier shells corrupted non-ASCII into mojibake; keep the file ASCII and write new text as `\uXXXX`).
- WPCode #29 now links both files after `news-feed.v35.css` / `news-feed.v34.js`.
- mu-plugin `saralhelp-hw.php`: `/wp-json/saralhelp/v1/horoscope?sign=<id>`, 3-hour transient, 502 on source failure.
- Records: D-047, TASK_QUEUE `T-HW-1`, PROJECT_STATE row, COORDINATION entry.

**Files changed:** `D:\project\website\wp\hw.css`, `wp/hw.js` (new), WPCode snippet #29 (two lines), `wp-content/mu-plugins/saralhelp-hw.php` (new on the server; local copy at `%TEMP%\opencode\saralhelp-hw.php`).

**Verification performed (live, real source):** mount inside a 333 px card, Aries/Taurus readings differ and carry the source date, Today 12 rows real (~4 s warm, cold first load up to ~10 s), natal Sun math, axe clean on the card in all three views, 0 overflow at 320/333/375/768/1440, keyboard tablist + sign grid, reduced motion, More/Less clamp, no global leaks, no console errors.

**Not verified / known limits:** real screen readers; Firefox and Safari; real touch hardware; the upstream text quality (out of our control); the page's floating "Top Stories" pill still overlaps the top-right of that column at some scroll positions (page-level chrome, not the widget).

**Rollback:** revert snippet #29 to `hw.v1.css` + `hw.v1.js` (v1 is still on R2 and the old card returns), then purge LiteSpeed and Cloudflare.

**Update 2026-12-19 (later):** restyled to the owner reference - hero medallion, 3x4 sign plates with names under them, one fixed card height (662px desktop / 642px at 320; identical for every sign, Today and Natal). Live assets are now hw.v3.css + hw.v4.js. Tile art stays Tabler line art because the NVIDIA image endpoint returns CONTENT_FILTERED for every prompt (flux.1-dev/schnell 410, SDXL 404); 3D emblems are blocked upstream, not skipped.

**Update 2026-12-19 (third pass):** owner supplied a 3x4 zodiac sheet; 12 plates cropped to ssets/zodiac/*.webp (script %TEMP%\opencode\crop-zodiac.cjs), uploaded to R2 media/site/hw/zodiac/. Tile labels removed; card base changed to the masthead weather widget surface (#121212, hairline, radius 28, soft shadow) and the glass/starfield/orb layers deleted. Fixed height 740px / 690px at 320. Live assets hw.v4.css + hw.v5.js.

**Update 2026-12-19 (fourth pass, Fluent 2):** live assets are now `hw.v6.css` + `hw.v6.js`. The "Daily reading" bar and the Sign/Today/Natal tabs are deleted from the code (with the Today list, the natal chart and the hero emblem), the 12 icons are keyed - `%TEMP%\opencode\key-zodiac.cjs`, output on R2 `media/site/hw/zodiac/cut/<sign>.webp` - so no plate or square sits behind them, and every colour, radius, shadow and duration is a Fluent 2 alias token that flips white/#242424 in light and #292929/#ffffff in dark. Selection is emphasis (chosen art at opacity 1, others 0.75). Fixed height unchanged: 740px, 690px at 320.