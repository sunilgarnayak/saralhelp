# Handoff: /news/ sports band (fourth row) + red liquid glass + glass CTA

- **Date/time:** 2026-12-19 18:34 (local)
- **Session ID:** handing off to **"Greeting" — `ses_d719b444bffe5sj3bsh2zrrmnB`** (this working session's ID is in `$OPENCODE_SESSION_ID`)
- **Agent/model:** code agent, deepseek-v4.1-flash-1017, ponytail: full
- **Context used:** unavailable (no real context-usage stats retrieved)

## 1. Original objective

On the live SaralHelp news page `https://saralhelp.com/news/`:

1. Build a **full-width sports section in the fourth row of Top Stories** using the owner's 16 AI sports photos (golf, ice hockey, basketball, archery, curling, billiards, skiing, surfing, swimming, badminton, football, bowling, beach volleyball, squash/racquetball, table tennis, water polo, darts, field hockey, disc golf).
   - Image **never clipped**, sports copy overlaid elegantly: headline + summary on the left, category/date/byline on the right.
   - Microsoft **Fluent 2** styling for this block only.
   - Images **compressed**, **Gemini sparkle watermark removed**, hosted on R2 like other site assets.
   - "Images should be used with relevant news, and must change if the news is updated."
2. Then, from two screenshots: **make the "More in sports" panel red liquid glass**, and **make the "Read the story" button liquid glass**.

Standing constraints: nothing else on the page changes (floating navbar, masthead, search, India/International switch, sticky category bar, celeb/film reel, pinboard); anti-slop (no purple/magenta, no rainbow tags, no tracked uppercase, no invented facts); page bg `#F8F8FF`; max two font families.

## 2. Work completed

- **Sports band exists and is live** at the very bottom of the Top Stories feed (below all three pinboard rows, above the footer strip — the owner explicitly chose this placement when told the feed only has 8 pinboard cards):
  - `.shf-sport` section, photo `width:100%; height:auto` (never cropped), Fluent glass panels overlaid at ≥900px, stacked below the photo at ≤899px.
  - Lead story = newest `sports` / `global-sports` post from the REST feed; right panel lists the next three.
  - Image chosen by `sportArt()` scoring the lead story's title + summary against a per-sport keyword map; falls back to `football.webp`. Nothing is stored, so a new/edited sports post picks a different picture on next load.
  - Hidden on every category view (`#feed/<slug>`) and not built at all when no sports post exists.
- **19 photos processed and hosted** at `https://saralhelp.com/media/site/sports/<sport>.webp` (archery, badminton, basketball, beach-volleyball, billiards, bowling, curling, darts, disc-golf, field-hockey, football, golf, ice-hockey, racquetball, skiing, surfing, swimming, table-tennis, water-polo): 5% cropped off the right edge (the sparkle sits there), resized to 1440px, WebP q64, 37–148 KB each, 1.6 MB total. Verified byte-identical on R2 (`put_sports.mjs`).
- **Red liquid glass** on `.shf-sport-more` and **clear liquid glass** on `.shf-sport-cta`, live as `news-feed.v24.css`.
- Deployed: CSS `news-feed.v24.css`, JS `news-feed.v20.js`; snippet #29 + the compiled `wpcode_snippets` option bumped; LiteSpeed purged, then Cloudflare; plain `/news/` verified serving v24/v20.

## 3. Files changed

| Path | Change | Notes |
|---|---|---|
| `D:\project\website\wp\news-feed.js` | modified | new sports block: `sportBox/sportImg/sportHead/sportLink/sportSum/sportMeta/sportCta/sportList`, `SPORT_WORDS`, `SPORT_FALLBACK`, `sportArt()`, `sportsStories()`, `paintSports()`, `buildSports()`; `boot()` now calls `buildSports()`; route switch hides the band on non-Top-Stories views. Deployed as `news-feed.v20.js`. |
| `D:\project\website\wp\news-feed.css` | modified | `.shf-sport*` block (Fluent surfaces, photo rules, ≤899/≤480 stacking, dark mode); `.shf-sport-more` red liquid glass; `.shf-sport-cta` glass button. Deployed as `news-feed.v24.css`. |
| `%TEMP%\opencode\put_sports.mjs` | created | R2 upload + byte-verify helper for the sports WebP set. |
| `%TEMP%\opencode\bump-feed23.php` | created | bumps snippet #29 + `wpcode_snippets` to v23/v20. |
| `%TEMP%\opencode\bump-feed24.php` | created | bumps the CSS link to v24 (JS untouched). |
| `%TEMP%\opencode\sports\out\*.webp` | created | the 19 processed images (source of the R2 upload). |
| `%TEMP%\opencode\sports\sheet.png`, `corners*.png`, `patch*.png` | created | image QA montages (watermark check). |
| `D:\project\website\.ai\DECISIONS.md` | modified | D-037 (sports band + Fluent scope + image handling), D-038 (red glass + glass CTA). |
| `D:\project\website\.ai\COORDINATION.md` | modified | v23/v20 and v24 deploy notes. |

R2 objects written: `media/site/sports/*.webp` (19), `media/site/news-feed.v23.css`, `media/site/news-feed.v20.js`, `media/site/news-feed.v24.css`.

## 4. Technical decisions

- **Band placement:** below the whole pinboard, not mid-feed — **why:** the masonry is column-based (`.shf-col` wrappers in a 3-track grid), so a full-width row can only sit before or after the columns; the owner picked "after all three card rows" when offered the choice. **Reversible:** yes.
- **Photo picked from the story's words** (`sportArt`) — **why:** the owner wanted the picture to follow the news without per-post asset work; a real sport taxonomy does not exist yet (`sports` and `global-sports` are the only categories). **Alternatives rejected:** storing a mapping in post meta (needs WP writes + editor discipline). **Reversible:** yes — swap to a taxonomy lookup later.
- **Fluent 2 scoped to the band only** — **why:** the rest of the page has its own editorial glass direction; forcing Fluent globally was ruled out. Tokens are the official `@fluentui/tokens` values (brandWeb ramp, neutrals, radius 4/8, `0 0 2px` + `0 8px 16px` shadow, Segoe UI Variable).
- **Red glass tint 74%** (`rgba(163,22,22,.74)`) — **why:** white text must stay AA over the brightest part of the photo; worst-case composite is ~5:1. **Do not lighten without re-checking contrast.**
- **5% right-edge crop instead of inpainting the sparkle** — **why:** the star is large; median/`-morphology` patches left visible smears (verified by screenshots).

## 5. Research findings

- `GET https://saralhelp.com/wp-json/wp/v2/posts` (2026-12-19): 100 posts returned; 8 in `sports` (id 29) / `global-sports` (id 37). Titles are generic desk copy ("Boot-choice call on the muddy final pitch decides the trophy", "India stretch the lead past 190 at stumps on day three", …). **No cricket or tennis photo was supplied**, so those stories fall back to football.
- Liquid-glass recipe lives in `D:\project\website\wp\liquid-glass.css` (`.sh-lg .lg-surface`, tokens at lines 82–155): tinted pane + `blur(28px) saturate(190%)` + 1px translucent border + specular top inset + diagonal sheen.
- WPCode renders from the compiled `wpcode_snippets` option, not post ID 29 alone — both must be rewritten or the change is invisible.
- **Unverified:** the band has not been checked with a real sports post whose text names cricket/tennis, in Firefox/Safari (`backdrop-filter`), or on a low-end Android GPU.

## 6. Errors and unresolved issues

- **Firefox/Safari `backdrop-filter` and low-end GPU paint cost** — untested; the 74% red tint keeps text contrast even if the blur degrades.
- **Cricket / tennis have no photo** — fallback is football; owner needs to supply two more images if those stories should have their own picture.
- **Duplicate sports story on the same view** — the pinboard's Sports card and the band can show the latest sports story on the same page. Accepted, not fixed.
- **Real GPS / geolocation** is still blocked by `permissions-policy: geolocation=()` (needs a Cloudflare Transform Rule; `CF_API_TOKEN` is purge-only, 403 on rulesets). Unrelated to this work, carried over.

## 7. Tests performed

| Check | Command / method | Result | Evidence |
|---|---|---|---|
| Images hosted + byte-identical | `node put_sports.mjs <dir>` | pass | 19 × `{status:200, same:true}`, `image/webp` |
| Watermark removed | ImageMagick corner montages | pass | `%TEMP%\opencode\sports\corners2.png` |
| Rendered band 1440/1024/768/375/320 | Playwright against live page (local CSS/JS routed in) | pass | box `[1040×626]` … `[292×718]`, `overflow: 0` at every width, no console errors |
| Band is after the pinboard | DOM probe | pass | `gapAbove: 19px`, previous sibling `#shfSr` / grid before it |
| Hidden on category view | `#feed/politics` | pass | `hidden: true`, `getClientRects().length: 0` |
| Keyboard focus | `links[0].focus()` | pass | `outline: solid`, 5 links |
| Light / dark / hover | screenshots | pass | `%TEMP%\opencode\glass2-light.png`, `glass2-hover.png`, `glass2-dark.png`, `glass-375.png` |
| Live asset versions | plain `/news/` | pass | `news-feed.v24.css` + `news-feed.v20.js`, computed `backdrop-filter: blur(30px) saturate(1.8)`, `ctaBg rgba(255,255,255,.42)`, no 4xx |

## 8. Exact next actions

1. Ask the owner for **cricket and tennis photos** if those sports should have their own art; drop them in `%TEMP%\opencode\sports\out\` as `cricket.webp` / `tennis.webp` (1440 wide, right-edge sparkle cropped) and rerun `put_sports.mjs`. `SPORT_WORDS` in `news-feed.js` already has both keyword sets.
2. If the owner wants the band to keep pace with breaking sports news, re-check `sportArt()` against a real cricket/tennis post once one exists (expected: `cricket.webp` after step 1, otherwise `football.webp`).
3. Any further CSS change → bump to `news-feed.v25.css` (copy `%TEMP%\opencode\bump-feed24.php`, adjust the two strings), upload with `put_css.mjs`, run the bump over ssh, then purge LiteSpeed **then** Cloudflare, and verify plain `/news/`.
4. Optional polish backlog (not requested): dedupe the band's lead against the pinboard's Sports card.

## 9. Commands to resume

```bash
# upload assets (Node at "C:\Program Files\nodejs\node.exe")
node "$TEMP/opencode/put_css.mjs" media/site/news-feed.v25.css "D:\project\website\wp\news-feed.css"
node "$TEMP/opencode/put_js.mjs"  media/site/news-feed.v21.js  "D:\project\website\wp\news-feed.js"

# bump snippet #29 + wpcode_snippets option
Get-Content "$TEMP/opencode/bump-feed25.php" -Raw | ssh milesweb "tr -d '\r' > ~/bump-feed25.php && wp --path=`$HOME/public_html eval-file ~/bump-feed25.php --user=sunil"

# purge (order matters: LiteSpeed, then Cloudflare)
Get-Content "$TEMP/opencode/ls-purge.php" -Raw | ssh milesweb "tr -d '\r' > ~/ls-purge.php && wp --path=`$HOME/public_html eval-file ~/ls-purge.php --user=sunil"
node D:/project/website/agent/publish/purge-cache.mjs --urls "https://saralhelp.com/news/"

# local static preview of wp/ for route-based testing
node "$TEMP/opencode/srv.js"   # http://127.0.0.1:4199
```

Env var NAMES used by the tooling: `CF_API_TOKEN` (purge only), R2 credentials read by `agent/lib/r2.mjs`. No values recorded here.
