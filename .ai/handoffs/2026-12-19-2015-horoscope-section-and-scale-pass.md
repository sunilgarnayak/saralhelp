# Handoff — 2026-12-19 20:15 — Horoscope section + card/carousel scale pass

## Original objective

Owner, on `/news/`: "resize everything news card or that carausal making it ultra beautiful, also include one section for showing the horoscope beautifully, use by engaging inference deepseek v4.1 flash, z ai glm 5.3, commandcode glm 5.3 flash, teamorouter qwen 3.8 flash". Same turn carried over the reel-session task T-NF-03 (deploy the coverflow controls + `reelCycle` fix).

## Work completed (deployed)

`wp/news-feed.css` → `media/site/news-feed.v28.css` then `v29.css`; `wp/news-feed.js` → `media/site/news-feed.v23.js` then `v24.js`.
Snippet #29 + `wpcode_snippets` bumped with `%TEMP%\opencode\bump-feed28.php` / `bump-feed29.php`, LiteSpeed `purge_all` then Cloudflare (`agent/publish/purge-cache.mjs --urls https://saralhelp.com/news/`).

- **T-NF-03 (reel):** `reelCycle = (reelItems.length || reelCards.length) * reelStep` so all 20 stories are reachable; dots under the caption follow the centre story; the dot row is a wrap-aware window (9 visible, 7 below 400px) because 20 x 24px dots pushed the prev arrow to x=-101 at 375px.
- **Horoscope & Panchang (new):** `.shf-horo*` block in `news-feed.css`, `buildHoro()` / `paintHoro()` / `SIGNS` / `horoStories()` in `news-feed.js`, built in `boot()` and lazily in `render()`, hidden on every category route. Flat "almanac leaf": gold `--f-haldi` top rule, kicker + serif H2 + real IST date + archive link, astro-desk lead + "Read the story", three hairline rows, ruled table of the twelve rashis.
- **Scale pass:** title `clamp(19px, 0.55vw + 14px, 21px)` / 1.25 leading; media ratios 4:3, 3:2, 5:3; 20px gaps ≥1101px; reel radius 24, blur 6, ink shadow; deck 0.78 of stage on phones; caption 16px / 540px; `film` art `#221226` → `#191410` (only purple left on the page).

## Verification (live, fresh browser context per width)

| width | css / js | signs | sign cols | clipped dates | dots | overflow | errors |
|---|---|---|---|---|---|---|---|
| 1440 | v29 / v24 | 12 | 6 | 0 | 9 | 0 | none |
| 1024 | v28 / v23 | 12 | 4 | 0 | 9 | 0 | none |
| 768 | v28 / v23 | 12 | 3 | 0 | 9 | 0 | none |
| 375 | v28 / v23 | 12 | 2 | 0 | 7 | 0 | none |
| 320 | v28 / v23 | 12 | 2 | 0 | 7 | 0 | none |
| 1440 dark | v28 / v23 | 12 | 6 | 0 | 9 | 0 | none |

Reel: Next = +1, Prev = -1, dot k = story k, 7 s auto-advance hold (measured before the deploy on the same JS). Gold `#9A6700` on `#FCFCFF` = 4.77:1 (hand-calculated); `#FFC53D` on `#0E1D2E` = 10.9:1.
Screenshots: `%TEMP%\opencode\live-v29-horo.png`, `live-v29-top.png`, `horo3-dark-1440.png`, `horo3-320.png`.

## Models engaged (owner request)

Four read-only subagent reviews, each on a different model: `inference/deepseek-v4.1-flash` (horoscope art direction), `zai-coding-plan/glm-5.3` (card + carousel sizing), `commandcode/z-ai/glm-5.3-flash` (horoscope UX / honesty), `teamorouter/qwen3.8-flash` (reel control sizing). All four returned usable, specific guidance; implementation, deploy and verification stayed on `inference/deepseek-v4.1-flash-1017`.

## Deliberately skipped / open

- No generated horoscope text: there is no per-sign endpoint, so the twelve signs are a factual index (not links). Per-sign deep links need per-sign anchors inside the rashi-phal post — not verified.
- Scrollable dot strip (rejected: hides position, fights swipe) and roving tabindex on the dots (9 visible dots = 9 tab stops, acceptable, not ideal).
- Not verified anywhere: Firefox/Safari `backdrop-filter`, real screen readers, real touch hardware for the 48px mobile CTA and the reel drag feel, 200% zoom.
- Type-system item from D-039 (Inter on the region switch, Manrope in the footer) still lives in `liquid-glass.css`, another session's file.
