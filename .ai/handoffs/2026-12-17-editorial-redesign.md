# Handoff: Editorial "ink and Fluent blue" front-page redesign (D-005)

- **Date/time:** 2026-12-17 02:20 (local)
- **Session ID:** unavailable
- **Agent/model:** main agent (opencode, deepseek-v4.1-flash-free) + Playwright MCP + in-app browser
- **Context used:** unavailable (no context stats retrieved)

## 1. Original objective

Give the user a front page they like, using three news cards in a row on desktop (Fluent 2 direction chosen earlier). The first preview was technically compliant but the user rejected how it looked ("you had skills, still why this looks ugly"). The follow-up objective was to diagnose why it read as a wireframe and replace the visual world while keeping the 3-cards-in-a-row requirement, Fluent 2 foundations, demo honesty labels, and all prior constraints (no fabricated reporting, no secrets, accessibility, responsive, no dead links).

## 2. Work completed

- **Diagnosis of the old build:** generic white cards with no imagery, text-only placeholders describing the prototype itself, repeated "pending" labels, no ink/anchor/hero, Segoe-only type with weak hierarchy, brand presence limited to pale tags.
- **D-005 redesign shipped** (supersedes D-003 visuals; keeps D-004 grid/surface rules):
  - `index.html` — ink masthead with serif "Newsroom." wordmark, desk list (News, Finance, Local, Education), one "Demo preview" chip; page head with h1 "Latest news", editorial dek, dateline "Thursday, 17 December 2026" + "Sample content for design preview"; 3 photo-led `<article class="news-card" data-status="demo">` cards with sample headlines/decks (bus trial, office-to-flats, bookshop move), "Sample story" label, "Byline and date to be added" footer; footer disclaimer; `noindex, nofollow`; font preload; inline `data:,` favicon.
  - `styles.css` — Fluent light/dark tokens + ink masthead tokens; Source Serif 4 display type (wordmark, h1 `clamp(2.25rem … 3.5rem)`, card titles 24→26px); Segoe UI base stack; responsive grid 1 / 2+wide / 3; note alignment fix (left at 768–1023px, right ≥1024px); focus/skip-link/selection styles.
  - `assets/` — `news-bus.jpg`, `finance-office.jpg`, `local-bookshop.jpg` (960×640 JPEG, q82, from CC0 StockSnap photos), `CREDITS.md`, `fonts/source-serif-4-latin.woff2` (OFL, ~120KB), `fonts/LICENSE-SourceSerif4.md`.
- **QA completed on the final build** (Playwright MCP headless Chrome; details in `.ai/PROJECT_STATE.md`): contrast, axe (light 1440 + dark 375), keyboard, console/network, overflow sweep, screenshots, performance diagnostic, Impeccable detector.
- **Preview live:** Node static server at `http://127.0.0.1:4173/` (PID 30364, script `%TEMP%\website-preview-server.js`); in-app browser tab `tab_b75adc57-e6f4-41f2-bf18-c4f33ca3bf37` reloaded and showing the redesign.
- **Docs updated:** `.ai/DECISIONS.md` (D-005 + post-QA refinement), `.ai/ARCHITECTURE.md`, `.ai/PROJECT_STATE.md`, `.ai/TASK_QUEUE.md`, `PRODUCT.md`, `assets/CREDITS.md`, this handoff.

## 3. Files changed

| Path | Change | Notes |
|---|---|---|
| `index.html` | rewritten | Editorial front page; demo labels; no dead links; `noindex, nofollow` |
| `styles.css` | rewritten (+2 follow-up edits) | Ink masthead, serif display type, photo cards, note alignment fix |
| `assets/news-bus.jpg` | created | 960×640 CC0 (StockSnap "Bus Transportation", Matthew Henry) |
| `assets/finance-office.jpg` | created | 960×640 CC0 (StockSnap "Building Architecture", Vladimir Kudinov) |
| `assets/local-bookshop.jpg` | created | 960×640 CC0 (StockSnap "Books Bookshop", Suzy Hazelwood) |
| `assets/CREDITS.md` | created | Sources, creators, CDN URLs, processing, font licence |
| `assets/fonts/source-serif-4-latin.woff2` | created | Source Serif 4 variable Latin subset, OFL |
| `assets/fonts/LICENSE-SourceSerif4.md` | created | SIL OFL 1.1 licence text |
| `PRODUCT.md` | modified | Demo content/photo policy, D-005 brand commitments, evidence |
| `.ai/DECISIONS.md` | modified | Appended D-005 + post-QA refinement |
| `.ai/ARCHITECTURE.md` | rewritten | Current stack, assets, design system, SEO, perf |
| `.ai/PROJECT_STATE.md` | rewritten | Status, layout, verified evidence, open items, how to run |
| `.ai/TASK_QUEUE.md` | modified | T-02/T-11 updated for D-005; review/forced-colors notes |
| `.ai/handoffs/2026-12-17-editorial-redesign.md` | created | This handoff |

## 4. Technical decisions

- **Decision:** Editorial "ink and Fluent blue" direction on Fluent 2 tokens — ink masthead `#061724`, Source Serif 4 for wordmark/h1/card headlines, Segoe UI base, CC0 photos at 3:2 on cards, brandWeb accent confined to desk tags + wordmark dot; sample stories written as readable front-page copy (now labelled "Sample story", "Demo preview", "Sample content for design preview", `data-status="demo"`, footer disclaimer).
  - **Why:** the prior build read as a wireframe (no imagery, placeholder-only copy, no anchor); this gives a real masthead, typographic hierarchy, and photographic leads.
  - **Alternatives rejected:** polishing the text-only wireframe; AI-generated imagery (`generate_image` failed — OpenCode API balance empty); random Wikimedia CC0 photos (poor art direction); Unsplash search (401 Unauthorized).
  - **Reversible?** Yes — all visual; content/assets swappable.
- **Decision:** Keep 3-card layout/token rules from D-004 (equal 3-up ≥1024, 2 + wide third 768–1023, 1 col <768; `colorNeutralBackground1` + `shadow4`). **Why:** known working responsive contract, independent review fixes preserved.
- **Decision:** At 768–1023px the page-head note is left-aligned (it wraps under the dek at ~768–880px), right-aligned at ≥1024px. **Why:** right-aligned text in a wrapped left-positioned block looked ragged; media query separates the two ranges where wrapping never occurs ≥1024.

## 5. Research findings

- **Fluent tokens (already verified earlier, reused):** light `colorNeutralBackground1 #ffffff`, `colorNeutralBackground3 #f5f5f5`, `colorNeutralForeground1 #242424`, `#424242`, `#616161`, `colorNeutralStroke2 #e0e0e0`; dark `#292929`, `#141414`, `#ffffff`, `#d6d6d6`, `#adadad`, `#525252`; light desk tag `#115ea3` on `#ebf3fc`, dark `#62abf5` on `#082338`; `shadow4 = 0 0 2px ambient, 0 2px 4px key`.
- **Source Serif 4:** served by Google Fonts as variable woff2 (Latin subset at `https://fonts.gstatic.com/s/sourceserif4/v15/vEFI2_tTDB4M7-auWDN0ahZJW1gb8tc.woff2`), licence text from `https://raw.githubusercontent.com/adobe-fonts/source-serif/release/LICENSE.md` (SIL OFL 1.1). Self-hosted.
- **Photos:** Openverse API `https://api.openverse.org/v1/images/?source=stocksnap&q=…&aspect_ratio=wide` returns StockSnap CC0 results; CDN thumbs `https://cdn.stocksnap.io/img-thumbs/960w/<ID>.jpg` downloadable. Chosen after viewing candidates: bus2 `887B49FEB7` (Matthew Henry, "Bus Transportation"), office2 `ONN4Z188GF` (Vladimir Kudinov, "Building Architecture"), bookshop `K4BCIJPVOE` (Suzy Hazelwood, "Books Bookshop").
- **Sizes:** source thumbs 960w; resized to 960×640 with System.Drawing HighQualityBicubic, JPEG quality 82 → 72 / 135 / 106KB.

## 6. Errors and unresolved issues

- **`generate_image` failed:** "This model is from OpenCode API, which is billed from your balance, not your Go subscription. Your balance is empty." → used CC0 stock photos instead. Do not retry unless balance/tool changes.
- **Unsplash search:** 401 Unauthorized (not used).
- **Forced-colors rendering NOT verified:** `browser_emulate_media({ forcedColors: "active" })` makes `matchMedia('(forced-colors: active)')` true but screenshots keep the normal light palette (PNG masthead pixel `6,23,36`); no `forced-color-adjust: none` or background-image UI exists, but real High Contrast rendering is unverified.
- **Impeccable `concept-seed`** asked for a first-run telemetry preference (not answered; skill not needed for the redesign) — no telemetry choice saved.
- **Tablet note wrap at 768–880px** — fixed alignment (left) but note still wraps below the dek; acceptable.
- **Fixture imagery is illustrative** and soft at 2× on the 348px tablet cards (960px source); optional 1200×800 export/srcset.
- **D-005 has no fresh independent subagent design review yet** (the earlier `ui-visual-designer` review was for the old build).
- **No git** (not a repo; git not installed) — no commits/PRs.

## 7. Tests performed

| Check | Command / method | Result | Evidence |
|---|---|---|---|
| Rendered review | Playwright MCP screenshots, full page | Pass (visual) | `.playwright-mcp/editorial-news-{1440,1024,900,768,375,320}-light.png`, `-{1440,1024,768,375,320}-dark.png`, `-1440-focus-skip.png`, `-1440-focus-brand.png` (in `C:\Users\sunil\OneDrive\ドキュメント\Default Project\.playwright-mcp\`) |
| Overflow / grid sweep | `browser_resize` + `browser_evaluate` at 320/375/600/767/768/900/1023/1024/1440/1920 | Pass | `scrollWidth == innerWidth` all; cards 1 col <768; 2 + wide 768–1023; 3 equal 309px @1024, 384px @1440/1920; images natural 960×640; no clipped text |
| Contrast | In-page computation, alpha-composited fg/bg for all 27 text nodes, light + dark | Pass | Light min 5.68:1 (footer); dark min 6.48:1 (sample/footer); 0 fails |
| Axe-core 4.10.3 | Injected via jsDelivr in `browser_evaluate`; tags wcag2a/2aa/21a/21aa + best-practice | Pass | 1440×900 light: 0 violations, 35 passes, 0 incomplete. 375×812 dark: 0 violations, 35 passes, 0 incomplete |
| Keyboard | `browser_press_key` Tab/Enter/Tab ×2 fresh loads | Pass | Tab 1 skip link at y=16 with 2px black outline; Enter → MAIN focused, hash `#main-content`; 2× Tab → brand link 2px white outline offset 4px |
| Console / network | Fresh navigate, `browser_console_messages({level:"warning"})`, `browser_network_requests({static:true})` | Pass | 0 messages; 6 requests all 200 (/, styles.css, woff2, 3 JPGs) |
| Performance diagnostic | `performance` API + PerformanceObserver (buffered LCP/layout-shift) after fresh load, 1.2s wait; local unthrottled Chrome | Informational | LCP ≈ 48ms (IMG, first card), CLS 0, DCL 11ms, load 13ms, TTFB 2ms; ≈450KB transfer |
| Impeccable detector | `impeccable.cmd detect --json index.html styles.css` | Pass | `[]`, exit 0 |
| Forced colors | `browser_emulate_media` + PNG pixel probe | **Not verified** | Media query true, paint unchanged (emulation limitation) |
| In-app browser | `browser.reload` + full-page screenshot of tab `tab_b75adc57-e6f4-41f2-bf18-c4f33ca3bf37` | Pass | New design showing at `http://127.0.0.1:4173/` |

## 8. Exact next actions

1. **Get the user's reaction to the redesign** in the open tab; ask whether the editorial ink/serif direction is right or which parts still feel off (and whether they have real brand name, logo, copy, or imagery).
2. If direction approved: swap sample stories, "Newsroom." name, and CC0 photos for real content/brand/assets when T-03 supplies them; remove demo labels at that point only; add stretched title links + hover/focus when real article routes exist.
3. Run a fresh independent `ui-visual-designer` review on the D-005 screenshots (first impression, distinctiveness, hierarchy, dark mode), fix findings, re-inspect.
4. Verify forced colors on a real Windows High Contrast profile or another Chrome build; optionally add `@media (forced-colors: active)` tweaks only if issues appear.
5. Optional: export 1200×800 / 2× image variants or `<picture>`/srcset for tablet retina sharpness; consider a subtle dark-masthead bottom border if the `#061724` band looks lost on `#141414` in real displays.
6. T-01 stack decision + T-04..T-10 remain open (see `.ai/TASK_QUEUE.md`).

## 9. Commands to resume

```powershell
# Preview server (currently PID 30364 on port 4173)
Start-Process -FilePath "C:\Program Files\nodejs\node.exe" -ArgumentList "$env:TEMP\website-preview-server.js" -WorkingDirectory "D:\project\website" -WindowStyle Hidden -PassThru
Invoke-WebRequest http://127.0.0.1:4173/ -UseBasicParsing | Select-Object StatusCode
Stop-Process -Id 30364 -Force   # only when done showing the preview

# QA helpers
& 'C:\Users\sunil\.config\opencode\skills\impeccable\scripts\impeccable.cmd' detect --json index.html styles.css
# Playwright MCP: browser_navigate http://127.0.0.1:4173/ ; browser_resize {width,height} ; browser_emulate_media {colorScheme:"light"|"dark"} ;
# browser_take_screenshot {filename:".playwright-mcp/<name>.png", fullPage:true, scale:"css"} ; axe via browser_evaluate (jsDelivr axe-core@4.10.3)
# In-app browser: tools.browser.reload({tabID:"tab_b75adc57-e6f4-41f2-bf18-c4f33ca3bf37"})
```
