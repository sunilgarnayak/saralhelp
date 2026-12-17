# Decisions Log

Append-only: add new decisions at the bottom with a stable ID. Supersede older entries by referencing their ID; do not delete history.

---

## D-001 — 2026-12-17 — Initialize project with V2 native skills/subagents and `.ai/` memory

- **Context:** Project starts empty; global agent environment was set up for persistent multi-agent website development.
- **Decision:** This project inherits global instructions and 16 specialist subagents from `~/.config/opencode/`. Project rules live in `AGENTS.md`; durable state in `.ai/`; Playwright MCP is configured in `opencode.json`.
- **Alternatives rejected:** Per-project copies of global skills (duplication); installing Oh My OpenCode plugin (not active on OpenCode V2).
- **Consequences:** Changes to global skills/agents affect this project. Keep project-specific overrides in this repo.
- **Status:** Accepted

---

### D-002 — 2026-12-17 — Mandatory automatic skill selection + Microsoft `frontend-design-review`

- **Context:** User requires skills to be loaded automatically (not merely mentioned) for design/frontend and SEO work, and requires Microsoft's `frontend-design-review` for design reviews.
- **Finding:** `frontend-design-review` is not in `microsoft/agent-academy`; it is in `microsoft/skills` at `.github/skills/frontend-design-review/` (MIT).
- **Decision:** Installed `frontend-design-review` (SKILL.md + 4 references + LICENSE) into `~/.config/opencode/skills/frontend-design-review/`. Updated global `AGENTS.md`, project `AGENTS.md`, `design-director`, `frontend-quality-gate`, and relevant agent prompts to make loading mandatory: design/frontend work → `design-director` + `ui-ux-pro-max` + `impeccable`; design review → `frontend-design-review` + `impeccable`; SEO/page/route changes → `seo-autopilot` + relevant SEO skills; Fluent 2 only when appropriate. Direction must be established before implementation; rendered visual review required after implementation.
- **Verified:** API reports 72 skills; `frontend-design-review` discoverable. Smoke session `ses_d7f8bac34ffeLnpF6F3XnopOii` (prompt did not name skills) auto-loaded `design-director`, `ui-ux-pro-max`, `impeccable`, `frontend-design`, `seo-autopilot`, `seo-title-optimization`, and correctly deferred `frontend-design-review`/`frontend-quality-gate` until a rendered page/review exists.
- **Status:** Accepted

---

---

## D-003 — 2026-12-17 — Fluent 2 front-page preview with a 3-up news card row

- **Context:** User is interested in Fluent 2 and asked for three news cards that sit in a row on the front page. The project is still greenfield: no brand name, real content, or production stack exists (T-01/T-03 open).
- **Decision:** Use **Fluent 2 (web)** for this front-page preview. Build a dependency-free static prototype (`index.html`, `styles.css`) from official `@fluentui/tokens@1.0.0-alpha.25` values mapped to CSS custom properties (light default; dark via `prefers-color-scheme`). Direction: neutral editorial canvas (`colorNeutralBackground3`), white cards on `colorNeutralBackground1`, subtle Fluent stroke + `shadow2`, 6px card radius, Segoe UI type ramp, brandWeb accent used only for section tags (`brandBackground2` + `brandForeground2`), 12-column max-width 1200px container with 24px gaps, split section header, 3 equal cards in one row at ≥768px and a single column below. Card order: News / Finance / Local (three of the site's desks). Cards are non-interactive until real article routes exist. All copy is visible demo placeholder content (`data-status="demo"`, "Sample" label); no schema, no fake links.
- **Rejected:** Scaffolding React + `@fluentui/react-components` before the production stack decision (T-01); gradient/glass/3-icon-feature-card styling (anti-slop); linking cards to non-existent routes.
- **Consequences:** The prototype is disposable and should be ported into the chosen framework. Production stack decision remains open. Dark theme currently follows OS preference only (no manual toggle).
- **Status:** Accepted

---

## D-004 — 2026-12-17 — Amend D-003 preview layout, card surface, and labels after rendered review

- **Context:** An independent `ui-visual-designer` review of rendered screenshots (light/dark at 1440, 768, 375, 320) found the 3-up row cramped at 768px (~174px text column), light cards flat (`#fafafa` on `#f5f5f5`), the 20px Regular intro off Fluent's type ramp, a mid-header floating demo note, and repetitive "pending" footers.
- **Decision (amends D-003; the rest of D-003 stands):**
  - **Layout:** 3 equal cards in one row at **≥1024px**; at **768–1023px**, two cards in the first row and the third as a full-width horizontal card (title + summary side by side); single column **<768px**. Breakpoint checks at 320/375/600/767/768/900/1023/1024/1440/1920 show no overflow.
  - **Card surface:** cards use `colorNeutralBackground1` (**#ffffff** light on `#f5f5f5` canvas; **#292929** dark on `#141414` canvas) + `shadow4`; the official `colorNeutralCardBackground` alias (#fafafa / #333333) is noted in `styles.css` but not used, for legibility of card boundaries in light mode.
  - **Type:** section intro is Fluent `body2` (16/22 Regular); h1 stays 40/52 at ≥1024px and 32/40 below.
  - **Labels:** demo note is top-aligned with the heading row; card footer is one left-aligned muted line ("Byline and date to be added"); every card retains "Sample story" and `data-status="demo"`.
  - **Tokens:** section paddings, 64px header height, and 1248px container are named CSS variables in 8px multiples beyond Fluent's 32px alias scale; negative heading tracking is documented as editorial. Cards remain non-interactive.
- **Alternatives rejected:** 3-up at 768px (too cramped); 1 column at 768px (loses the row); keeping `colorNeutralCardBackground` + `shadow2` (cards blended into the canvas in light mode).
- **Consequences:** D-003's "3 equal cards in one row at ≥768px" is superseded by the 768/1024 split above. Production port should restore interactive link/focus/hover states once real article routes exist.
- **Status:** Accepted

## D-005 — 2026-12-17 — Replace the wireframe look with an editorial "ink and Fluent blue" front page

- **Context:** The first preview was compliant but read as a wireframe: the heading and summaries described the prototype itself ("Three sample stories, arranged as a responsive Fluent 2 card row…"), cards were text-only identical boxes, and "pending" labels repeated on every card. User feedback: "you had skills, still why this looks ugly."
- **Decision:** Replace the visual presentation while keeping Fluent 2 as the foundation and the 3-cards-in-a-row requirement:
  - **Direction:** editorial newsroom in ink and Fluent blue. Deep brandWeb ink masthead (`#061724`) with a serif wordmark, desk list (News, Finance, Local, Education), and one "Demo preview" chip.
  - **Type:** self-hosted **Source Serif 4** (OFL, variable 400–800, Latin woff2 in `assets/fonts/`) for the wordmark, page title, and card headlines; Segoe UI (Fluent base stack) for decks, summaries, labels, and metadata. Supersedes the "Segoe UI only" detail of D-003.
  - **Cards:** 3:2 editorial photos on top (real CC0 StockSnap photos downloaded into `assets/`, credits in `assets/CREDITS.md`), rounded 8px card, white surface + `shadow4` in light, `#292929` in dark; desk tag, "Sample story" label, serif headline, sans deck, single muted meta line.
  - **Content:** three illustrative sample stories (News: overnight bus trial; Finance: office-to-flats conversions; Local: bookshop moving next door) that read like a real front page. Clearly labelled demo content, not real reporting: "Demo preview" chip, "Sample story" on every card, `data-status="demo"`, footer disclaimer, `noindex, nofollow`.
  - **Layout:** 3 equal cards ≥1024px; 2 cards + full-width horizontal (image-left) third card at 768–1023px; single column <768px. Section header pairs the page title + a real editorial dek with the date and a sample-content note.
- **Rejected:** keeping placeholder-only copy and polishing the wireframe; AI image generation (tool failed: OpenCode API balance empty); random Wikimedia CC0 photos (poor art direction); invented benchmarks/stats/authors (none included).
- **Consequences:** Light/dark, axe, keyboard, contrast, and overflow checks must be re-run on the new page; production port should replace sample photos and copy with real reporting. D-004 layout/token rules not contradicted here still apply.
- **Post-QA refinement (2026-12-17):** the dateline/sample-content note is left-aligned at 768–1023px so the date stays flush inside its 199px block when the note wraps below the dek at ~768–880px; right-aligned at ≥1024px, where it fits on the dek row.
- **Status:** Accepted

## D-006 — 2026-12-17 — Adopt the SaralHelp Master Blueprint v2 as the binding operating manual

- **Context:** User supplied `SaralHelp Master Blueprint v2 (AI Agent Edition).md` (also saved as `.docx` in the repo root) and confirmed the project lives at `D:\project\website`. Existing files (`index.html`, `styles.css`, `assets/`, `.ai/`) are a legacy generic four-section "Newsroom." preview with no real brand or content.
- **Decision:** The blueprint is the binding operating manual for this repository. It supersedes the earlier product scope and visual direction:
  - Brand **SaralHelp**; six pillars (`/news/` with 15 fixed category slugs, `/finance/`, `/schemes/`, `/education/`, `/local/`, `/travel/`); no standalone Tools page.
  - Stack fixed by Blueprint §1: WordPress + LiteSpeed Cache on MilesWeb, Cloudflare edge, GitHub + GitHub Actions automation, jsDelivr static JSON over this repo, NVIDIA NIM (6 rotating keys), OpenCode locally.
  - Visual direction: Blueprint §12 "quiet newsroom" (flat, typographic, one accent `#0b5c8a`, radius ≤4 px, no shadows/gradients/pills, text-first homepage, Source Serif 4 headlines) — overrides D-003/D-005 visuals. Section 12 wins over every other section, including the old preview.
  - Repo layout per Blueprint §1.1; `state/editorial-lock.json` enforces max 1 Opinion & Editorial per IST day; §13 image policy replaces the old photo-card approach.
- **Alternatives rejected:** continuing the generic News/Finance/Local/Education site; keeping the Fluent 2 photo-card preview as production direction (conflicts with §12); choosing a JS framework first (blueprint already fixes the stack).
- **Consequences:** T-01 (framework choice) is resolved by the blueprint (WordPress + static data, no app framework). `AGENTS.md`, `PRODUCT.md`, `.ai/ARCHITECTURE.md`, `.ai/PROJECT_STATE.md` still describe the legacy preview and must be rewritten to the blueprint. Legacy `index.html`, `styles.css`, `assets/` are kept until the quiet-newsroom front page replaces them. Old D-003/D-005 remain as history only.

## D-007 — 2026-12-17 — Image catalogue pipeline: NVIDIA NIM planner/QA + Arena.ai generator + sharp encoder

- **Context:** Blueprint §13 requires an owned, India-first image catalogue (`data/images/catalogue.json`, 19 categories / 117 subjects, ≥4 variants per subject). NVIDIA NIM (already in `.env` as `NVIDIA_KEY_1..6`) has no image-generation endpoint (flux endpoint 410 Gone) but does serve `nvidia/nemotron-3-ultra-550b-a55b`, `nvidia/nemotron-3.5-super-vl-120b-a12b`, `nvidia/nemotron-3.5-embed-1b`. Arena.ai (logged-in Chrome via CDP 9222) generates images with `gpt-image-2.6-flare (medium)` → 1672×941 PNG.
- **Decision:**
  - **Generation:** Arena.ai image tab on the user's Chrome via a CDP driver kept outside the repo (`%TEMP%\opencode\arena-gen.mjs`, `arena-batch.mjs`). One tab sequentially (parallel same-account tabs cross-contaminate); every image starts a fresh `/image/direct` conversation; generator `gpt-image-2.6-flare (medium)`.
  - **Planning:** `agent/images/plan-batch.mjs` asks the NIM ultra model for the top 10 gap subjects × 4 descriptors (never more), using the §13.5 prompt template verbatim from `agent/images/prompts.mjs`; writes `data/images/requests/batch-NNN.json` and `inbox/queue/batch-NNN/p_XXXX.txt`.
  - **Cataloguing:** `agent/images/catalogue.mjs` (`sharp@0.35.6` pinned in `package.json`, `"type": "module"`, private): intake checks (PNG/JPG/WebP, width ≥1600, ratio 1.6–1.9) → SHA-256 + 64-bit DCT perceptual hash (Hamming ≤6 = duplicate) → master archived untouched to `$MASTERS_DIR/<category>/<subject>/<utc-ts>-<id>.png` → crop 4% each edge + 1600×900 → NIM vision QA `nvidia/nemotron-3.5-super-vl-120b-a12b` (reject score <0.75, text/logo, flag/emblem, recognisable person, minor, defects, style issues, generator mark; the boilerplate "staged stock cliche" flag only counts when people are described) → metadata from the same call (title ≤8 words, alt ≤125 chars, tags incl. Hindi transliterations) → encode hero 1600×900 WebP q78→60 ≤150 KB, thumb 400×225 WebP q72→60 ≤25 KB, og 1200×630 JPEG q82→60 ≤150 KB (reject if still over at q60) → processed files staged in `$MEDIA_LOCAL_DIR/catalogue/...` (default `D:/saralhelp-media`; URLs `/media/catalogue/...` built with `MEDIA_BASE_URL`) → append record (incl. `caption_default: "Illustration (AI-generated)"`, license `owned`, status `active`, usage counters) to `data/images/catalogue.json` → embed `title + description + tags + entities_ok_for` with `nvidia/nemotron-3.5-embed-1b` into `data/images/embeddings.json` → accepted inbox files move to `inbox/done/`, rejects to `inbox/rejected/<name>-<ts>/reason.txt`.
  - **Commands:** `node agent/images/catalogue.mjs gaps|stats|ingest-batch <N>|ingest ...|recheck`.
- **Alternatives rejected:** Arena "Agent" mode / NVIDIA NIM image generation (no selectable model; NIM has no image-gen endpoint); word/PDF-local image tools (Python/ImageMagick/ffmpeg not installed — sharp is the encoder); parallel Arena tabs (cross-contamination); storing images in git (Blueprint: masters private on server/R2).
- **Consequences:** Generated files and masters stay out of git (`data/images/requests/`, `inbox/` are staging; catalogue.json + embeddings.json are the tracked index). Upload to R2/SFTP and `MEDIA_BASE_URL` remain open, so catalogue `files` URLs are relative until then. Upload path and media host must be filled in `.env`. Two sessions were briefly working on the catalogue with different layouts — incident logged in `%TEMP%\opencode\COORDINATION.md`; one owner must be chosen before more generation.
- **Status:** Accepted

## D-008 — 2026-12-17 — Generate catalogue images with NVIDIA `flux-3-image-klein`, not Arena/Gemini (AGENTS.md §9)

- **Context:** Global `AGENTS.md` gained §9 (user preference, 2026-12-17): generate images through the user's NVIDIA account, never Gemini, do not automate arena.ai login. Verified endpoint `POST https://ai.api.nvidia.com/v1/genai/black-forest-labs/flux-3-image-klein` `{prompt,width,height}` → JPEG in `artifacts[0].base64`, ~6–10 s. Limits: sides 512–1568 (multiple of 16), area ≤ 1,062,400, prompt ≤ 2000 chars. Arena.ai (D-007) also cross-contaminated across parallel tabs and produced 1672×941 PNGs ~2 MB.
- **Decision:**
  - New `agent/images/generate-nvidia.mjs <batch> [requestIdCsv]`: one worker per key `NVIDIA_KEY_1..6` from `.env`, calls the endpoint at **1280×720** (16:9, the size AGENTS.md documents; 1376×768 and 1344×768 came back pillarboxed with white bars for some prompts), retries 429/5xx, rejects outputs with white letterbox bars (bar detector, retried), writes `inbox/images/<category>/<subject>/<request_id>.jpg` and stamps `generator: "flux-3-image-klein (NVIDIA)"` on the manifest request. Skips requests already in `inbox/images` or `inbox/done`.
  - `catalogue.mjs`: intake minimum width lowered 1600 → **1280** (native flux size); ratio 1.6–1.9 unchanged; hero still encoded 1600×900 after the 4% edge crop (Lanczos upscale from ~1178×663, ~1.36×); default `generator` label for new records `flux-3-image-klein (NVIDIA)` (the 5 Arena-made records keep `gpt-image-2.6-flare (medium)`).
  - Arena.ai generation is retired for this repo: no more Arena automation, tabs or `arena-gen.mjs` runs. `%TEMP%\opencode\arena-*.mjs` stay as scratch only.
- **Alternatives rejected:** Arena.ai gpt-image-2.6-flare (violates §9; cross-contamination); Gemini (forbidden by §9); keeping 1600-wide masters (impossible under the endpoint's area cap).
- **Consequences:** Masters are 1280×720 JPEGs; hero variant is a 1.36× upscale (soft at 1600 wide, acceptable at card/thumbnail sizes; revisit if NVIDIA exposes larger outputs). Pillarboxed outputs are dropped automatically. Per-request `generator` is recorded in the manifest and copied to the catalogue record.
- **Status:** Accepted

## D-009 — 2026-12-17 — Image pipeline throughput & text-free prompt hygiene

- **Context:** Serial QA (~20 s/image) + strict VL QA (any text/logo/flag/emblem → reject) made batch-001 yield 13/38. Flux paints Indian street scenes with signage, posters, stamps and printed currency unless told otherwise. Content filter also deterministically refuses the word "brick" in prompts.
- **Decision:**
  - `catalogue.mjs`: `ingest` split into `prepare` (intake, dup check, master archive, 4 % crop, VL QA, metadata checks) and `commit` (re-check dup vs fresh catalogue, encode, write variants, index + embedding). `ingest-batch` runs `prepare` with a worker pool (`QA_CONCURRENCY`, default 4, 6 NIM keys available) and serialises commits through a promise-chain lock. QA request `max_tokens` 4000 with 3 parse/empty retries.
  - `plan-batch.mjs`: planner prompt adds explicit text-hygiene rules (bare walls/plain surfaces; blank papers, unmarked bars, plain-faced coins; no boards/posters/labels/displays; "screen with no letters"). Request ids are offset per batch: batch N starts at `p_{(N-1)*40+1}`.
  - `gaps`: `next_batch` round-robins across categories (10 subjects) instead of taking taxonomy order, so each batch spreads coverage on alphabetical ties.
  - `generate-nvidia.mjs`: skips requests already in `data/images/catalogue.json` (`generator_prompt_id`) or sitting in `inbox/images`; never run it concurrently with `ingest-batch` (both move files in/out of `inbox/images`).
  - Prompt wording that works: "plain unmarked gold bar with no stamping", "plain unbranded grey fuel dispenser with a blank face and no lettering", "unmarked wooden box", "stone" in place of "brick", "plain paper notes and plain metal coins".
- **Alternatives rejected:** loosening QA flags (violates §13.1 hard rules); raising the hero quality floor (violates §13.6 q-step to floor 60); serial ingestion (too slow: ~3.5 h for 500 images).
- **Consequences:** `embeddings.json` entries stay one per record; parallel prepare may archive a master for an item later rejected at commit (rare dup race) — acceptable. Extra accepted duplicates can occur if generate-nvidia is re-run mid-ingest (happened once in batch-001: +9 extra variants, all QA-passed and kept).
- **Status:** Accepted

## D-010 — 2026-12-17 — Probe-before-patch for stubborn image rejects (scratch tooling)

- **Context:** Re-rolling a failed prompt (content filter, pillarbox, VL-QA text/defect/mismatch) is slow through generate→ingest because ingest needs ~20 s of QA per file and moves files; batches 3–6 had 30–50 % first-pass rejects.
- **Decision:** Keep batch prompt fixes in `%TEMP%\opencode\nv\` scratch scripts (not in repo): `flux-batch-probe.mjs <variants.json> <outDir>` generates candidate prompts outside the inbox and prints contentBox (full-bleed 0,0,1279,719 = usable), and `qa-multi.mjs <file>|<category>|<subject> ...` runs the exact QA prompt in parallel to confirm `match=true` + clean flags before patching `data/images/requests/batch-00N.json` + `inbox/queue/batch-00N/<id>.txt` and regenerating only those ids (`generate-nvidia.mjs N <idCsv>`).
- **Wording rules that emerged (flux-3-image-klein + nemotron VL):**
  - Content-filter triggers: "brick" (use "stone"); "hand-truck" in a loading bay; "diplomatic…flag(s)" wording. Generation filter is flaky on ordinary prompts too (classroom, chair, mandi, EV) — simple short rewording usually passes.
  - Pillarbox/letterbox: prompts mentioning "tall window" + side view, "seen from the back of the room"+morning, or overhead layouts of a classroom tend to come back framed; keep the planner-style wording that worked (e.g. "camera raised at the back, looking down the rows toward the board" + "soft afternoon light from the side windows" was full-bleed).
  - Text/logos: jute sacks, silver bars, loan documents, film reels/clapperboards, fuel nozzles, EV chargers, brass flag stands, paper passbooks → say "plain unmarked … with no printing / no stamping / no labels / no writing / blank cover / unbranded … with no lettering". A "passbook" without "bank/fixed deposit … dark blue cover" gets QA-detected as a notebook.
  - Hero >150 KB at q60: fine textures (jute weave, loose coins, powder rangoli, gravel, paddy) — simplify to smooth surfaces / single object / fewer elements.
  - Subject `international/diplomatic-table-flags-neutral`: any visible flag → QA `contains_flag_or_emblem` (blueprint §13.1 forbids flags), so depict a table with **empty** brass table-flag stands / flagpoles ("small empty brass flag stands … no flags"). QA then matches the subject cleanly.
- **Alternatives rejected:** committing probe scripts to the repo (scratch only, batch-specific); loosening QA thresholds (violates §13.1/§13.6).
- **Consequences:** Faster convergence (~1–3 probe rounds per stubborn image), QA stochasticity still causes occasional re-roll. Probe outputs stay in `%TEMP%` only.
- **Status:** Accepted

<!-- Add D-011+ below. Include: date, decision, context, alternatives, consequences. -->

## D-011 — Liquid Glass header/footer externalised + Aurora search spotlight (2026-12-17)
- **Decision:** Site-wide Floating Capsule Nav header (WPCode #31, Site Wide Body) and Split Two-Island footer (WPCode #30, Site Wide Footer) load CSS/JS from R2 (`https://saralhelp.com/media/site/liquid-glass.v2.css|.js`, served by Worker `saralhelp-media` with 1-year immutable cache) via a small head snippet (#29, Site Wide Header). Sources live in `wp/`. Search opens a centred conic-beam spotlight bar (`#shSearchLayer`, max 33vw desktop, `clamp(240px, 33vw, 640px)`) over a blurred fixed scrim (`#shSearchScrim`, `backdrop-filter: blur(16px) saturate(140%)`); closes on Esc, scrim click, or close button and restores focus.
- **Context:** Inline 20–36KB WPCode snippets returned HTTP 444 from Cloudflare on save; external assets keep snippets small. R2 route serves any key under `media/`.
- **Alternatives rejected:** inline WPCode HTML/CSS/JS (HTTP 444 on save); separate search panel inside the capsule (too narrow for long bar; does not blur the page).
- **Consequences:** Any CSS/JS change must bump the versioned R2 filenames (`v3`, ...) and update snippet #29, because R2 responses are cached immutable for a year. Verified live at 1440/768/375/320 in light/dark: 33% width desktop (475px/1440), centred under header at top 104px, blurred scrim, Esc/scrim/close all dismiss, focus returns to search button.
- **Status:** Accepted

## D-012 — Search spotlight v2: smooth rotation, full-page blur + blurred header/footer (2026-12-17)
- **Decision:** (1) The conic beam ring now rotates a 104%-wide square gradient `::before` via `transform: rotate()` (composited; `will-change: transform`) instead of animating an `@property --sh-angle` gradient (per-frame repaint). (2) The blur scrim sits at `z-index: 84` (above the sticky header 80, below the search layer 86) so the header and footer blur with the rest of the page; while search is open the header is `inert` (not tabbable/clickable), focus goes to the input and returns to the search button on close. (3) The scrim has no opacity fade (fading a full-viewport `backdrop-filter` re-blurs every frame); blur reduced to `blur(12px) saturate(140%)`; the opaque inner pill drops its unused `backdrop-filter`. (4) `openSearch` compensates the removed scrollbar with body `padding-right` so the page does not shift. (5) Assets bumped to `liquid-glass.v5.css/.js`; snippet #29 updated; LiteSpeed + Cloudflare purged.
- **Context:** User feedback: search animation/transition not smooth, background not visibly blurred, header/footer should blur too.
- **Evidence:** Live headless Chrome (1440/768/375/320, light/dark): scrim covers 1440x900 at z 84 and is hit-tested over the header; header+footer+page content visibly blurred in screenshots `shots-live/v3-search-open-content*.png`; beam-only spin frame cost in software rendering dropped 18.1ms → 6.2ms median; Esc/scrim click/close restore focus and clear `inert`; 33% width & centring unchanged.
- **Consequences:** Bump the asset version on every CSS/JS change (immutable R2 cache). Headless software rendering still shows ~30ms frames while the full-viewport blur is composited over content; real GPU browsers were not measured.
- **Status:** Accepted

## D-013 — Header shrinks on scroll, rolling emergency numbers, colourful sun/moon (2026-12-17)
- **Decision:** (1) `liquid-glass.js` toggles `is-scrolled` on `.sh-lg-header` + `sh-head-shrink` on body from a rAF-throttled passive scroll listener with hysteresis (shrink at y>40, restore at y<16). CSS eases the capsule 56→44px high, 1080→980px wide, top padding 14→8px, pills 36→30px, logo 19→17px, icons 34→30px over 420ms `--e-spr`; the search spotlight top moves 104→86px (88→76, 82→72 on phones) to stay 34px under the capsule. `syncLens()` re-runs at toggle and after 460ms, and snaps the lens exactly onto the active link 340ms after each sync (guards against a stalled width transition seen in headless Chromium). (2) Emergency pill shows only a rolling number — 112 (all-in-one) → 100 (police) → 108 (ambulance), every 2.6s, gliding vertically through a fixed-width slot; `href` always `tel:<shown number>`; pauses on hover/focus, stops when the tab is hidden, static 112 under `prefers-reduced-motion`; no "Emergency" text visible (aria-label still describes it). Header + drawer pills animate in sync. (3) Theme toggle uses gradient-filled SVG symbols (`#sh-g-sun`, `#sh-g-moon`, `#sh-g-star`): golden crescent with blue sparkle (light → switch to dark) and amber sun with rays (dark → switch to light); 19px, slight rotate/scale on hover.
- **Evidence:** live headless Chrome 1440: capsule 56→45→44 during transition and back to 56 at top; lens width 59→54 matching active link 54.1; px 398→425.8→398; shrunk search gap 34px; pill reads 100→108→112 with matching tel: hrefs, stays put on hover; icons swap `#sh-ic-moon`/`#sh-ic-sun`; mobile 375: 54→44 capsule, no overflow, drawer pill rolls in sync; reduced motion stays 112. Screenshots `shots-live/v6-*.png`. Assets `liquid-glass.v7.css/.js` (snippet #29 + #31 updated, caches purged).
- **Status:** Accepted

## D-014 — Fix search-bar gap when logged in + scrolled (2026-12-17)
- **Issue found in the real browser:** with the WP admin bar (32px, 46px ≤782px) the header sits lower, but the `body.sh-head-shrink .sh-lg.sh-search-layer { top: 86px }` rule overrode the admin-bar rule, leaving a 2px gap under the compact capsule.
- **Fix:** added `body.admin-bar.sh-head-shrink .sh-lg.sh-search-layer` at 118px (122px ≤782px, 118px ≤480px) so the gap stays 34px. Assets bumped to `liquid-glass.v8.css/.js`; snippet #29 updated; caches purged.
- **Real-browser evidence (user's Chrome 159, RTX 5070, 1707×898 @1.5x, GPU compositing):** scroll burst 45 frames median 6.1ms / max 12.2ms / 0 frames >25ms; capsule 56→44 and back to 56 at top with lens 59→54→59; search open (full-page 12px blur + spinning beam) median 12.1ms / max 18.5ms; open animation max 24.2ms; rolling pill 112→100→108→112 with matching `tel:` hrefs; moon ↔ sun icon swaps. Search gap 34px both with admin bar (layerTop 118) and logged-out (86).
- **Status:** Accepted

## D-017 — News masthead: V2 "Centered Editorial & Horizontal Arc Ribbon" integrated on /news/ (2026-12-17)
- **Request:** user supplied `SaralHelp V2 — Centered Editorial & Horizontal Arc Ribbon.html` ("use this as mast head in news deploy"). The pinned demo overrides the quiet-newsroom blueprint §12 anti-slop rules (gradient H1 phrase, translucent plate, drifting aurora orbs, 24px radius, layered shadows); deliberate, brief-driven deviation recorded here.
- **How it ships:** `wp/news-masthead.css` + `.js` uploaded to R2 as `media/site/news-masthead.v2.css/.js` (immutable; bump version per change) and referenced from a `wp:html` block in page 15 content (`wp/saralhelp-news-masthead.html`), so it loads only on /news/. No WPCode snippet; no CDP needed for updates.
- **Integration choices:** demo `.util-header`, theme button and toast dropped (site header/spotlight and `#shToast` already do those jobs); all V2 tokens scoped to `.sh-masthead`, dark mode via `html[data-theme="dark"] .sh-masthead` so the site toggle drives it; fonts reuse loaded Source Serif 4 + Segoe UI/Noto Sans; WP title group (`.wp-block-post-title` wrapper) and stock `.is-style-sticky-bottom` search widget hidden via `body:has(.sh-masthead)` so the masthead owns the single visible `<h1>`; beam uses the transform-rotated conic `::before` (no per-frame repaint); no-GPU (`html.sh-no-gpu`) switches plate/dropdown to opaque tints, stops orbs/beam/phrase/gradient anims, instant card moves, hides the rotation toggle; `prefers-reduced-motion` stops the same anims and the phrase cycling + auto-advance.
- **Content honesty (blank News page):** no demo figures. Arc cards are static pillar links (Finance, Schemes, Local, Education, Travel) with real section names and honest topic copy; no sparkline/fake deltas; `<h1>` hero → sr-only `<h2>` → card `<h3>` titles. Search catalog = 6 pillar pages + 15 real WP category slugs (all 20 return 200), keyword-matched, plus a "Search SaralHelp for …" item; Enter with no active option submits `/?s=`. Auto-advance needs WCAG 2.2.2 → "Pause rotation / Play rotation" button (44px, hidden under reduced motion / no-GPU where nothing auto-advances).
- **Fixes found in rendered review (v1 → v2):** mobile front card was clipped by the plate (84vw wider than the nested content box → `min(326px, 100%)`); stock sticky-bottom search widget overlapped the masthead on mobile → hidden on /news/; clear button 36 → 44px; narrow-screen placeholder shortened via JS ("Search SaralHelp...") so the prompt is not cut mid-word; arc starts on card 0.
- **Verified live (headless Chrome 159, GPU flags, v2):** 1440/768/375/320 `scrollWidth == innerWidth`, card inside plate at all four widths, one visible h1, no failed requests except site-wide `/favicon.ico` 404 (pre-existing); theme toggle flips masthead tokens (plate `rgba(255,255,255,.62)` ↔ `rgba(14,29,46,.62)`); combobox open/filter/ArrowDown/active-descendant/Escape/clear/Enter→`/?s=xyzzy` and option click→`/schemes/`; arc side-card click + Tab focus bring the card to front (3px solid accent ring), hover/focus pause, Pause/Play button holds and resumes, front-card click → `/finance/`; header spotlight scrim z 84 paints over masthead; reduced motion: orbs/phrase/beam anim `none`, rotation held, control hidden; no-GPU: `html.sh-no-gpu`, plate bg `rgba(255,255,255,0.88)` + `backdrop-filter: none`, dropdown solid, anims none, rotation held, control hidden; axe-core 4.10.2: 0 violations, 26 passes (colour-contrast "incomplete" over glass — checked by hand: muted 5.5:1 light / 6.7:1 dark on card surface, kickers ≥ 4.7:1 light, ≥ 6.5:1 dark). Screenshots `shots-live/news-v2-*.png`.
- **Follow-ups (not in scope):** `/favicon.ico` 404 site-wide; stock `.is-style-sticky-bottom` still shows on non-News pages (pre-existing, hide in liquid-glass); `/news/` has no meta description (theme supplies none); page is indexable while blank.
- **Status:** Accepted
