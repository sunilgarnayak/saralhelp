# Handoff: News masthead — local iteration surface

- **Date/time:** 2026-12-18 00:05 (+05:30)
- **Session ID:** `ses_d7f5ce65fffe5bOh9AaRfTD2OS`
- **Agent/model:** OpenCode main agent · DeepSeek V4.1 Flash 1017 (`teamorouter/deepseek-flash-1017`)
- **Context used:** unavailable (no context stats endpoint/CLI in this session)

## 1. Original objective

Build and refine the SaralHelp `/news/` masthead: three-line hero, news-only search, a latest-news-per-category card arc with category art backgrounds, slider, elegant transitions. Live V6 was deployed at the user's request. The user then said: **"done, now we will work on local"**, and asked to work on the **local masthead page**. Nothing is to be deployed unless the user explicitly asks.

## 2. Work completed

- **Live V6 on `https://saralhelp.com/news/`** (deployed 2026-12-17):
  - Hero line 1 constant `India News, Explained Simply`; line 2 category gradient + line 3 dek follow the focused card.
  - News-only search: 300px wide (261 phones), 17 news-category suggestions, free text → `/?s=...&post_type=post`.
  - 3-card carousel parked right (1 card on phones); all 8 categories cycle through the front; slider sits under the front card.
  - Cards 262px tall (10% taller), stage 290px, 40px gap under search, slider 37px above plate bottom (33 phones); bright centred category labels.
  - Category illustrations crossfade (1.05s) with a 1.9s slow zoom; art only fades in after the WebP has loaded; card glide 640ms silk; hero text 175ms handover; reduced-motion/no-GPU instant.
  - Category art WebPs on R2: `media/site/news-art.<slug>.v2.webp`, 1672×941 q90, 68–91KB (sources 1.3–1.4MB PNGs, ~94% smaller); all 200 `image/webp`.
- **Local standalone masthead preview** built at `%TEMP%\opencode\news-preview\masthead.html`, served at `http://127.0.0.1:4174/masthead.html` — masthead only (no site header/nav/footer), demo API, Light/Dark toggle, local demo badge. The in-app tab is focused on it.
- Old full-page preview (copy of live `/news/`) remains at `http://127.0.0.1:4174/` (`index.html`) but is not the working surface.

## 3. Files changed

| Path | Change | Notes |
|---|---|---|
| `wp/news-masthead.css` | modified | V6: plate-art layers, 3-card layout, 262px cards, brighter centred labels, vivid gradients, spacing, motion tokens |
| `wp/news-masthead.js` | modified | V6: 3-card layout, art map + crossfade preload, hero copy handover, slider alignment, news-only search, `orderby=date&order=desc` |
| `wp/saralhelp-news-masthead.html` | modified | V6 markup: `.plate-art` layers, hero copy, v6 asset URLs |
| `.ai/DECISIONS.md` | modified | D-019..D-024 (slider/search, hero, labels, art + 3-card layout + motion) |
| `.ai/PROJECT_STATE.md` | modified | V6 live + local standalone preview surface |
| `.ai/TASK_QUEUE.md` | modified | deploy done, local refinement in progress, post-publish verification pending |
| `%TEMP%\opencode\build_masthead_preview.mjs` | created (temp, not repo) | builds the standalone local page from the repo masthead HTML |
| `%TEMP%\opencode\news-preview\masthead.html` | created (temp) | standalone local masthead page |
| `%TEMP%\opencode\news-preview\{news-masthead.css,news-masthead.js,art\*.webp,source-serif-4.woff2}` | created (temp) | local assets |
| `%TEMP%\opencode\news-preview-server.mjs` | existing (temp) | serves 4174 with `/demo-api`, `/art` |

Repo commits: V6 `9bf333c`; docs renumber/cleanup `79d2ec7`, `297e684`; pushed to `origin/main`.

## 4. Technical decisions

- **Standalone local preview instead of a copied live page** — the user objected to seeing the live site's News header/nav. **Why:** unambiguous masthead-only surface. **Alternative rejected:** embedding the live `/news/` page. **Reversible:** yes.
- **3 cards parked right** — leaves the left plate free for the category art; prev/next wrap so all categories still appear. Off-window cards get `aria-hidden` + `tabindex=-1`; phones show the front card only. **Alternative rejected:** 5-card fan (art was covered).
- **Art as a two-layer crossfade** — `.plate-art` with two `.plate-shot` layers + `.plate-veil`; the image only fades in after load. **Why:** no blank plate, smooth 1.05s handover. **Alternative rejected:** CSS `background-image` swap (not animatable).
- **WebP q90 + smartSubsample** — keeps quality while cutting ~94%; v2 keys avoid immutable-cache staleness.
- Decisions recorded in `.ai/DECISIONS.md` D-019..D-024.

## 5. Research findings

- Live REST is public and returns 200: 18 categories (Sports id **29**, Economy id **30**); `/wp-json/wp/v2/posts?categories=…&per_page=1&orderby=date&order=desc&_embed=1` returns `[]` while the site has 0 posts. CORS is same-origin on live.
- Live `/news/` HTML references `news-masthead.v6.css/.js`; assets 200 (`text/css`, `application/javascript`).
- Category art mappings by filename: opinion (head/crowd), india-civic (inked finger), politics (pencil/crowd), schemes-policy (justice statue), international (globe), entertainment (celebrity), sports (sneaker). Tech-cyber has no supplied image → base Parliament wash.
- Live still has **0 published posts**, so arc/slider/art are hidden there by design; verified cards with test-intercepted posts only.
- `state/nvidia-image-keys.json` and `assets/logo/` are untracked files owned by another session — leave them alone; do not commit, do not read secrets.

## 6. Errors and unresolved issues

- **0 published posts** — live masthead is hero-only; cannot verify real card images/side clicks until content exists.
- **Tech & Cyber has no category art** — falls back to the Parliament plate; needs an illustration if wanted.
- **`/favicon.ico` 404** site-wide (pre-existing console error).
- **Tablet card headlines** clamp with an ellipsis because cards are 190px wide at 768–900.
- **Theme toggle on the standalone page** is local only; it sets `html[data-theme]` and does not persist.
- **Full axe/Lighthouse** was not re-run after the V6 art/3-card changes (earlier V4 audit was clean); art is `aria-hidden`, hidden cards removed from tab order, but a fresh audit is pending.
- **Preload** of art starts only when cards exist; with 0 posts no art is downloaded (by design).

## 7. Tests performed

| Check | Command / method | Result | Evidence |
|---|---|---|---|
| Live assets/page | fetch `/news/`, v6 CSS/JS | pass | 200, markers `height:262px`, `height:290px`, `.plate-shot`, `text-align:center`, art v2 refs |
| Live layout with test posts | headless Chrome 1440/1176/768/375, light/dark | pass | 3 cards / 1 on 375; card 262, stage 290, search gap 40, rail gap 37/33; slider centred; politics→sports art; no page errors |
| Live real page (0 posts) | headless 1440 | pass | hero-only, arc/ctrl `display:none`, no art requests, 1 pre-existing favicon 404 |
| WebP serving | fetch all 7 v2 URLs | pass | 200 `image/webp`, RIFF/WEBP, 1672×941, 68–91KB |
| Local preview (standalone) | in-app tab | pass | 8 cards, 1 slider, no site header, Light/Dark, art switches |
| Motion | headless sampling | pass | art crossfade mid-states 0.37/0.63 at 300ms; hero opacity 0.39 at 60ms; rapid scrub settles; reduced motion ~0ms |
| Screenshots | `%TEMP%\opencode\shots-live\v6-*.png`, `v6-live-*.png`, `v6g-*.png` | captured | local + live, light/dark, 375 |

## 8. Exact next actions

1. **Start/switch to the new session** in `D:\project\website` and read this handoff, `.ai/PROJECT_STATE.md`, `.ai/DESIGN_SPEC.md` and `.ai/DECISIONS.md` D-019..D-024. Apply the **1200px outer / 1120px content** spec to every page (header/footer included) so the site is uniform.
2. Confirm the preview server is listening on `127.0.0.1:4174` (`Get-NetTCPConnection -LocalPort 4174 -State Listen`). If not, start it (command below) and open **`http://127.0.0.1:4174/masthead.html`** in the in-app browser.
3. Ask the user what masthead change they want. Edit `wp/news-masthead.css` / `.js` / `saralhelp-news-masthead.html` in the repo.
4. Rebuild the standalone preview: `node "$env:TEMP\opencode\build_masthead_preview.mjs"`; for the old full-page preview use `build_news_preview.mjs`.
5. Verify rendered at 1440, 1176, 768, 375 (and 320) with screenshots/measurements; re-run axe if the change touches structure/interaction. Show the user the local page.
6. **Do not deploy** unless the user explicitly says so. Live stays V6. If deploying later: bump to `v7`, upload with `upload_news_masthead.mjs v7`, update both URLs in the HTML, run `deploy_news_masthead.mjs`, purge Cloudflare, verify, then commit/push only own files (leave other-session files untouched).
7. If content work starts: publish the first real posts; each category's newest post then fills its card/art automatically.

## 9. Commands to resume

```powershell
# Preview server (background)
$env:PATH = "C:\Program Files\nodejs;$env:PATH"
Start-Process -FilePath "C:\Program Files\nodejs\node.exe" -ArgumentList "$env:TEMP\opencode\news-preview-server.mjs" -WindowStyle Hidden
# Rebuild standalone masthead page
& "C:\Program Files\nodejs\node.exe" "$env:TEMP\opencode\build_masthead_preview.mjs"
# Open local page
# http://127.0.0.1:4174/masthead.html

# Repo / deploy helpers (do NOT run without approval)
# %TEMP%\opencode\upload_news_masthead.mjs vN
# %TEMP%\opencode\deploy_news_masthead.mjs
# %TEMP%\opencode\cf_purge_all.mjs
```

Env var **names** only: `WP_BASE_URL`, `WP_USER`, `WP_APP_PASSWORD`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY`, `R2_SECRET_KEY`, `R2_BUCKET`, `CF_API_TOKEN`, `CF_ZONE_ID`, `MEDIA_BASE_URL`. Values live in `D:\project\website\.env`; never copy them into docs or chat.

Git: `origin/main` @ `297e684` before this handoff; V6 live commit `9bf333c`. Untracked other-session files: `assets/logo/`, `state/nvidia-image-keys.json`.
