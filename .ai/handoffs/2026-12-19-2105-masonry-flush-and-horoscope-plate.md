# Handoff — 2026-12-19 21:05 — Flush masonry + horoscope night plate

## Original objective

Owner, on `/news/`, after the first horoscope build:
> "I SAID PREMIUM MASONRY LIKE PINTRIST, YOU CAN USE DIFFERENT SIZED CARDS FOR BEST SUIT, THERE SHOULD NOT BE ANY BLANK SPACE IN BETWEEN. THESE KEYS LOOKS PATHETIC. BETETR TO USE MICROSOFT FLUENT SYTEM. THOSE HOSROSCOPE CAN BE USED IN BETWEEN THE NEWS CARDS, NOT AT THE END, KEEP IT EBAUTIFULL WITH ATMSPHERC EDITORIAL GLAS, IN BACKGRUND YOU CAN USE RESPECTIVE IMAGES... WHEN SOMEONE HOVERS MOUSE ON THESE HOSROSCOP SYMBOLS, THERE SHOULD BE A SMALL POP WITH BACKGROUND BLUR AND SHOW THE INFORMATION, DONT USE THOSE DATE RANGE, AND DONT WRITE THOSE MMESHA, VRISHABHA, MITHUNA KARKA"

## Deployed

`wp/news-feed.css` → `media/site/news-feed.v30.css` (35,069 B)
`wp/news-feed.js` → `media/site/news-feed.v25.js` (67,685 B)
Snippet #29 + `wpcode_snippets` bumped (`%TEMP%\opencode\bump-feed30.php`), LiteSpeed `purge_all`, then Cloudflare `agent/publish/purge-cache.mjs --urls https://saralhelp.com/news/`.

## What changed

1. **Flush masonry.** `levelCols()` (in `game news-feed.js`, after `placeAll`) clears inline media heights, measures each column's bottom, and grows the *art* of the last cards in the short columns by up to 150px each until the bottoms match. Spread is now 0–3px at 320/375/768/1024/1440 (was 176–254px).
2. **No dead band beside the deck.** `.shf-top.is-split` is `align-items: stretch`, `.shf-reel` is `align-self: start`, and the lead column holds **one** card (`placeAll` appends `i < 1`) that stretches to the reel's height with its art absorbing the slack. Lead 539 = reel 539 at 1440.
3. **Horoscope card rebuilt** (`buildHoro`, `zicon`, `SIGNS` with `[key, name, element, ruler]`):
   - dark plate, drawn sky (starfield + moon halo + low blue glow) in `.shf-horo-sky`, no image request;
   - 12 glass discs, inline SVG from the **Tabler** zodiac set (MIT) — 16 paths total, `stroke-width 1.7`;
   - popover `.shf-horo-pop`: blurred glass, sign + element + ruling planet; opens above, flips below for the top row, edge cells pin to the card edge (verified on screen at 320 for cells 0/4/7/11);
   - tap toggles the popover on touch; Escape closes;
   - one CTA "Read today's rashifal" → newest real `horoscope-panchang` post, plus the real IST date.
   - **Removed:** Sanskrit rashi names, date ranges, the astro-desk lead + 3 rows, the ruled table.
4. No purple anywhere; card art, tokens and the rest of the page untouched.

## Verified (live, fresh page per width)

| width | css/js | cols | bottom spread | discs | date/rashi cells | overflow | errors |
|---|---|---|---|---|---|---|---|
| 1440 | v30/v25 | 3 | 1px | 12 | 0 | 0 | none |
| 1024 | v30/v25 | 3 | 3px | 12 | 0 | 0 | none |
| 768 | v30/v25 | 2 | 1px | 12 | 0 | 0 | none |
| 375 | v30/v25 | 1 | 0px | 12 | 0 | 0 | none |
| 320 | v30/v25 | 1 | 0px | 12 | 0 | 0 | none |

Popovers at 320: cells 4, 7, 0, 11 all inside 0–320 (21–189 / 131–299). Light and dark (1440) both clean.
Screenshots: `%TEMP%\opencode\live30-horo.png`, `live30-top.png`, `r6-full-1440.png`, `r6-horo-dark.png`, `r6-pop-320.png`, `r4-masonry.png`.

## Deliberately not done / open

- No photographic background for the horoscope card: the NVIDIA image endpoint returned `content filtered` for every prompt (including a trivial control prompt), and the site has no licence-clean astro photography. The sky is drawn in CSS. If the owner wants a photo, the only honest route is a licensed night-sky asset uploaded to R2.
- Card media at the very end of a column can now be up to 150px taller than its natural ratio (a taller crop of the same art). It is the price of a flush bottom.
- Every pinboard card still carries the two liquid-glass arrow buttons from the earlier owner round; they are unchanged.
- Not verified: real touch device (tap-toggle of the popover), Firefox/Safari `backdrop-filter` on 12 discs, 200% zoom, screen readers.
