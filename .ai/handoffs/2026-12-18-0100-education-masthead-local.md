# Handoff: Education masthead + page shell — local v1, **deployed live 2026-12-18 ~01:45 IST**

- **Date/time:** 2026-12-18 01:04 (+05:30)
- **Agent/model:** OpenCode main agent (this session)
- **Task:** apply the News masthead/plate system to the Education pages per `.ai/DESIGN_SPEC.md` (1200px outer / 1120px content, 40px inner padding desktop, 14px gutters + 18px inner padding phones). Local work in `D:\project\website` only — **nothing deployed, live untouched**, other sessions' files untouched (`wp/news-masthead.*`, `wp/liquid-glass.css`, Finance files, `.ai/PROJECT_STATE.md` all read-only here).

## 1. Pages

- **Local preview:** `http://127.0.0.1:4174/education.html` (`%TEMP%\opencode\news-preview\education.html`) — Education masthead (hero + search + 3 topic cards + topic links) plus a demo header/footer shell aligned to the 1200/1120 column and three anchored placeholder sections (`#exams-results`, `#courses-admissions`, `#jobs-skills`). Light/Dark toggle, "Local demo" badge.
- **Repo deliverables (page content for `/education/` when deployed):** `wp/saralhelp-education-masthead.html` (WP Custom HTML block; references `news-masthead.v6.css` + `education-masthead.v1.css` on R2) and `wp/education-masthead.css` (scoped overrides).
- No arc/carousel JS: the site has 0 published posts, so a News-style latest-posts arc would render nothing — static topic cards instead (same call as Finance v1, D-025/D-026).
- Accent: policy-navy `#1C3F63` light / `#8FB3D6` dark (from `agent/config/categories.yaml` `education-jobs` theme); hero gradient pair reused from the schemes-policy set (D-021).
- Content honesty: no courses, institutions, fees, dates or `Course`/`EducationalOrganization` schema — no real Education data exists (T-03 open). Disclaimer line tells readers to confirm on official notices.

## 2. Measured widths (Playwright MCP headless Chrome, local 4174; `scrollWidth == innerWidth` at every width)

| Viewport | Plate (outer 1200 max) | Plate pad | Plate content | Shell container / content | Search | Cards |
|---|---|---|---|---|---|---|
| 1440 | **1200** @x=120 | 40px | 1118–1120 @x=161 | 1200 / **1120** @x=160 | 300 | 365 ×3 (3-across) |
| 1176 | 1136 @x=20 (viewport−40) | 40px | 1054 @x=61 | 1136 / 1056 @x=60 | 300 | 343 ×3 |
| 768 | 728 @x=20 | 40px | 646 @x=61 | 728 / 648 @x=60 | 300 | 207 ×3 |
| 375 | 347 @x=14 (viewport−28) | 18px | 309 @x=33 | 347 / 311 @x=32 | 300 | 309 stacked |
| 320 | 292 @x=14 | 18px | 254 @x=33 | 292 / 256 @x=32 | 254 | 254 stacked |

- Plate content vs shell content column align within 1–2px (plate's 1px border + rounding) — header wordmark, plate copy, page sections and footer all share the 1120 column at 1440.
- One `h1` per page; no horizontal overflow at any width including 320.

## 3. Files changed (mine only)

| Path | Change |
|---|---|
| `wp/education-masthead.css` | **new** — Education overrides (accent tokens, note, cards, topics) + DESIGN_SPEC §3 `.sh-page-shell` / `.sh-page-container` carried until the sitewide tokens land in `liquid-glass.css` |
| `wp/saralhelp-education-masthead.html` | **new** — `/education/` page content block (v1 asset URLs) |
| `%TEMP%\opencode\news-preview\education.html` + `education-masthead.css` | **new (temp)** — local preview page + copied stylesheet |
| `.ai/DECISIONS.md` | appended **D-026** (uncommitted — file already carries another session's uncommitted edits) |
| `.ai/TASK_QUEUE.md` | appended "Education masthead follow-ups" |
| `%TEMP%\opencode\shots-live\education-{1440,1440-dark,768,375}.png` | screenshots (kept out of the repo) |

## 4. Verification (frontend-quality-gate + frontend-design-review + impeccable)

- Screenshots inspected at 1440, 768, 375 light + 1440 dark: masthead identical to News plate system, cards/topics legible, dark tokens apply (`rgb(143,179,214)` accents), no clipping.
- **axe-core 4.10.3** on the masthead (WCAG 2.x A/AA): **0 violations, 20 passes**, `color-contrast` incomplete only (gradient hero text over glass — same as News; palette hand-checked per D-019/D-021).
- Keyboard: focus search input → Tab reaches the visible 44px Search submit button; card/topic links have `:focus-visible` outlines.
- Console: **0 errors**; network: 5 requests, all 200 (page, 2 CSS, plate art WebP, font).
- Impeccable `detect`: 1 warning — `border-accent-on-rounded` on `.edu-cards a` (3px accent top border + 6px radius). **Accepted deviation:** it is the exact card treatment News (D-022) and Finance (D-025) already ship; consistency wins.
- Found + fixed during review: preview theme bar covered the demo header wordmark → preview-only padding fix (temp file; repo files unaffected).

## 5. Remaining deviations / not done

- **Live site header capsule is still 1080/980px** (DESIGN_SPEC §4 audit item) — sitewide fix belongs to the `wp/liquid-glass.css` owner; this task demonstrates alignment in the local shell only. Shared change needed there: capsule 1200/1120, keep the 34px search-spotlight gap.
- DESIGN_SPEC §3 shell tokens/classes are **duplicated** in `education-masthead.css` until `liquid-glass.css` lands them sitewide (that file is dirty with another session's work — not edited).
- No Education-specific plate art — uses the base Parliament wash; supply an illustration to add `media/site/education-art.webp` later.
- Live work not done (deploy only on request): R2 upload `media/site/education-masthead.v1.css`, set `/education/` page content, Cloudflare purge, live verification; `/education/` also needs a meta description and `noindex` while it has no real content (same policy already logged for `/news/`).
- Commit: my new repo files + `.ai/TASK_QUEUE.md` are committed; **D-026 in `.ai/DECISIONS.md` is left uncommitted** because that file also holds another session's uncommitted edits — do not commit it piecemeal.
- Not re-run: Lighthouse/CWV (static local page, same assets as verified News plate), forced-colors emulation, full-page axe outside the masthead.

## 7. Deploy record (2026-12-18, user requested)

- **R2:** `media/site/education-masthead.v1.css` uploaded via `agent/lib/r2.mjs` `putR2Object` (3387 B) → **https://saralhelp.com/media/site/education-masthead.v1.css = 200 `text/css; charset=utf-8`**, contains `.sh-education-masthead`.
- **WordPress page 19** (`/education/`, slug confirmed before write; was empty `rawLen:0`): content set to the `wp:html` block (raw 3495 chars, css + H1 markers present), status publish, POST 200. Script: `%TEMP%\opencode\deploy_education_masthead.mjs` (R2 + REST + purge + verify in one pass).
- **Cloudflare purge:** targeted files purge `{status:200, success:true}` (CSS + `/education/`).
- **Live page https://saralhelp.com/education/ = 200**, `x-litespeed-cache: miss` (fresh render), contains `sh-education-masthead`, H1 "India Education, Explained Simply", both CSS refs.
- **Rendered (Playwright, live):** 1440 — no overflow, plate **1200 @x=120**, cards 365×3, education CSS loaded. 375 — no overflow, plate **299 @x=38**, cards 261 stacked. H1 check: stock WP "Education" title hidden (`display:none` via news-masthead.v6.css `body:has(.sh-masthead)` rule), the visible H1 is the masthead's — same pattern as News/Schemes. Console: only the pre-existing site-wide `/favicon.ico` 404.
- **375 plate inset is the known site-wide deviation** (theme margins + scrollbar, DESIGN_SPEC §1): the live `/schemes/` page measures the identical 299 @x=38 — Education matches the deployed sections exactly; not an Education bug.
- **Commit:** wp files + handoff committed after deploy; `.ai/DECISIONS.md` (D-026) deliberately left unstaged per instruction — it still carries another session's uncommitted edits.

## 6. Commands


```powershell
# Preview server already listening on 127.0.0.1:4174 (news-preview-server.mjs)
# Local page: http://127.0.0.1:4174/education.html
# Deploy (only when the user asks): upload education-masthead.v1.css to R2, set /education/ page content, purge CF
```

Env var names only: `WP_BASE_URL`, `WP_USER`, `WP_APP_PASSWORD`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY`, `R2_SECRET_KEY`, `R2_BUCKET`, `CF_API_TOKEN`, `CF_ZONE_ID`, `MEDIA_BASE_URL` — values in `D:\project\website\.env`, never in docs/chat.
