# Handoff — 2026-12-19 19:21 — Reel coverflow controls → session hiji

## Original objective

Owner (in this session): "use this for that carausal on left top corner in place of @image.png" with
`C:\Users\sunil\Downloads\CoverflowCarousel.tailwind.jsx` — graft the demo's controls layer onto the
incumbent `/news/` reel (physics coverflow fan, drag + momentum, auto-advance, reduced-motion).

## Work completed (this session, LOCAL ONLY — nothing deployed)

- `D:\project\website\wp\news-feed.js` (working copy, 60,511 B, `node --check` clean):
  - Controls row after the caption: round prev/next buttons (inline SVG chevrons, 40px, site tokens)
    + one dot per reel story (24px hit area, 8px dot, active dot = accent pill via `aria-current`).
  - `reelGoTo(i)`: shortest way round the loop, resets momentum, holds auto-advance 7 s
    (`reelIdleUntil`), reduced-motion jumps instantly.
  - `reelCurIdx()` returns `reelCur` (kept in sync by `reelFrame`), so buttons can never disagree
    with the dots.
  - Stage height trim `1.18 → 1.12` so the controls row can't clip inside the split row.
- `D:\project\website\wp\news-feed.css`: `.shf-reel-ctl/.shf-reel-btn/.shf-reel-dots/.shf-reel-dot`
  styles, light + dark via existing `--f-*` tokens, `--f-ease` transition, reduced-motion guard.
  **IMPORTANT: this CSS is already live** — the news-feed session deployed the working copy as
  `news-feed.v26.css` (byte-identical to this file, hash-verified). Live JS is still `news-feed.v21.js`
  (57,469 B) which does NOT contain the controls; my JS diff vs live v21 is exactly +58/−4 lines, all mine.

## Bug found (pre-existing, blocks the dots — MUST fix before deploy)

`reelMetrics()` in `wp/news-feed.js` (line ~404): `reelCycle = reelCards.length * reelStep;` (5 slots).
`reelFrame()` folds `reelRendered` into a 5-step window (`signedWrap`), so
`itemIdx = (nearest + slot - 2) % reelItems.length` can only land on stories
`[n-4..n-1] ∪ [0..5]`. With 20 entertainment stories the reel can never show stories 6–15, and
crossing the fold teleports the centre story 2→18 in one step (measured twice).
**Fix:** `reelCycle = (reelItems.length || reelCards.length) * reelStep;`
(seamless when `reelItems.length === 5`, which is why it was never noticed).

## QA performed (Playwright on live /news/, local files injected via route interception)

- Desktop 1440: controls render (20 dots, 2 buttons), auto-advance moves `aria-current`,
  controls sit below the caption and inside the box, no horizontal overflow, no console errors.
- Dark mode (attribute flip) and mobile 375 verified; mobile box height 463, controls fit.
- `afterAuto cur=0→2`; then `Next 2→18`, `dot11 2→0`, `Prev 0→19` — all wrong by the fold math
  above (the deltas cross the fold). After the reelCycle fix, expect `Next = +1`, `Prev = −1`,
  dot k = story k (mod n).
- Evidence: `%TEMP%\opencode\sports\qa-reel-{light,dark,mobile}.png`.

## Gotchas (cost real time — read before testing)

1. **Stale Playwright routes:** any `browser_run_code_unsafe` run must call `page.unrouteAll()`
   FIRST (or new-context). An earlier run left `**/wp-json/wp/v2/categories*` fulfilled with a
   3-category fixture, which made every "live" check show a broken feed (1 rail card, no reel,
   no chips). The real site is healthy (15 cards, 10 rails, reel, band verified after unrouting).
2. The QA static server `srv.js` (serves `D:/project/website/wp` at `http://127.0.0.1:4199`) is
   running; intercept `**/media/site/news-feed.v*.css` and `**/media/site/news-feed.v*.js` and
   `route.fulfill({ response: await pg.request.get('http://127.0.0.1:4199/news-feed.css|.js') })`.

## Exact next actions (owner instructed: hiji does the fix AND deploys)

1. Confirm the fold defect empirically (optional but cheap): on live v21, snapshot the 5 card
   titles, auto-advance ~25 s, snapshot again — the visible set stays inside stories 16–5.
2. Apply the one-line `reelCycle` fix in `D:\project\website\wp\news-feed.js`.
3. `node --check` + re-run the reel QA suite (route interception, unrouteAll first):
   initial dot, auto-advance, Next (+1), Prev (−1), dot-jump to any k, 7 s hold, dark, mobile 375.
4. Deploy JS only (CSS is already live as v26 — do NOT bump CSS):
   - `node "%TEMP%\opencode\put_js.mjs" media/site/news-feed.v22.js D:\project\website\wp\news-feed.js`
     (byte-verifies against the live URL; expect `sameBytes:true`)
   - copy `%TEMP%\opencode\bump-feed26.php` → `bump-feed22-js.php`, change the map to
     `$map = array('news-feed.v21.js' => 'news-feed.v22.js');` (keep CSS at v26), rename the
     `shx_rep26` helper if desired, run over ssh `milesweb` with `wp eval-file`
     (it rewrites snippet #29 post_content AND the `wpcode_snippets` option).
   - purge LiteSpeed **then** Cloudflare, then verify plain `https://saralhelp.com/news/`.
5. Update `.ai/PROJECT_STATE.md`, `.ai/TASK_QUEUE.md` (T-NF-03), `.ai/DECISIONS.md` if needed.

## Models to engage (owner's instruction, exact refs resolved from the model catalog)

- `inference/deepseek-v4.1-flash`
- `zai-coding-plan/glm-5.3` ("z ai glm 5.3" — zai-coding-plan is the Z.AI provider)
- `commandcode/z-ai/glm-5.3-flash`
- `teamorouter/qwen3.8-flash` — owner wrote "teamorouter awen 3.8 flash"; **no model named
  "awen" exists**; `qwen3.8-flash` is the closest match on teamorouter. Flag this to the owner.

Suggested division: one model implements the reelCycle fix, one reviews the diff + the deploy plan,
one runs the QA plan, one re-verifies live after deploy. hiji itself already runs
`inference/deepseek-v4.1-flash-1017`. If the harness can't engage all four, report which were used.

## Errors / unresolved

- Empirical confirmation of the fold defect was attempted once with a bad title selector
  (matched −1 everywhere) — inconclusive; the math derivation stands, redo with correct selectors
  or accept the QA deltas as evidence.
- Remaining from earlier handoffs (not this task): Firefox/Safari `backdrop-filter` + low-end GPU
  paint cost; a cricket story with no mapped keyword still falls back to football.webp.
- cricket.webp + tennis.webp ARE live on R2 and load (naturalWidth 1440 verified) — the
  news-feed session's "still open" note about them is stale.
