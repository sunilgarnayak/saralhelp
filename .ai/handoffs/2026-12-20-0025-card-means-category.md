# Handoff — 2026-12-20 00:25 — Card anatomy + per-category "What it means" system (T-NF-14, D-050, D-051)

## 1. Original objective

Owner, verbatim: headlines 2 lines centred, summary 3 lines, then "What it means for you" with 3 points each in 1 line; the means section is not for sports and entertainment; remove reading time and the "Yesterday"-style label. Later the same evening: the "What it means for you" label must be **different for each category**, points must be **highly significant for the common citizen**, and the NVIDIA APIs must be set so this happens automatically and beautifully.

## 2. Work completed

- Card rewrite in `wp/news-feed.js` (live `news-feed.v38.js`): meta row is category chip + date only (fake "N min read" deleted); footer is desk only (relative-time label deleted from cards; `timeLabel()` kept for the sports band); headline centred with 2-line clamp; summary 3-line clamp; a means block between summary and footer rendering `means_for_you`-backed label + exactly 3 one-line points from `_sh_card` meta; sports/entertainment never render the block (both generator skip and renderer guard `MEANS_SKIP`).
- Per-category labels (v38): `MEANS_LABEL` bucket map — money desks → "What it means for your money", politics/schemes/civic → "What it changes for you", education-jobs → "What it means for your career", tech → "What it means for your data", world desks → "What it means for India", climate → "Why it matters to you", travel-weather → "What to watch out for", horoscope → "For your day", opinion → "The takeaway", default "What it means for you". Label = first mapped slug in `story.cats` (NOT `cats[0]` — WP lists `top-stories` first, but the chip skips unresolvable slugs; the label must match what the chip shows).
- NVIDIA generation: `agent/prompts/prompt-m-means.md` (STRICT JSON, per-category impact-lens table, 5–7 words per point, 42 hard max, grounding + advice-safety rules) and `agent/generate/means-backfill.mjs` (resumable backfill over WP REST: `--selftest`, `--dry`, `--limit N`, `--force`, `--ids=a,b`, concurrency 4, `chat_template_kwargs:{thinking:false}`, model chain lightning → super-vl → ultra).
- Backfill result: **223/223 eligible posts** carry valid `_sh_card` (3 points ≤42 chars single line, `means_for_you` ≤110, `dek`/`headline_seo` filled from post fields); all 40 sports/entertainment posts correctly have no card data (REST audit: 0 problems).
- Automation for the future: `card.schema.json` points `maxLength` 85→42; `prompt-b-card.md` (draft pipeline) carries the one-line + citizen-impact rules; `publish.mjs` and `editorial/run.mjs` already write `_sh_card` at publish — every future post is covered without another backfill.
- `wp/news-rewrite.js` (live `news-rewrite.v2.js`): card means rendering moved into `news-feed.js`; the rewrite layer keeps only the UPSC BITS widget (no second meta fetch).
- Deploys: R2 `news-feed.v36.css`, `v37.js` (superseded same session), `v38.js` (etag-verified), `news-rewrite.v2.js`; WPCode #29 bump mapped v34/v35→v36→v37→v38 (post content + `wpcode_snippets` option) + `rebuild_cache()`; LiteSpeed purge + Cloudflare `/news/` purge after each bump.

## 3. Files changed (all in `D:\project\website`)

- `wp/news-feed.js` — card builders, REST `_fields` (+`meta`), `MEANS_SKIP`, `MEANS_LABEL`, `meansEl()`
- `wp/news-feed.css` — centred/clamped title, 3-line summary, `.shf-means*` styles (live as v36.css; no further CSS change for v38)
- `wp/news-rewrite.js` — card part removed, UPSC widget only (v2)
- `agent/prompts/prompt-m-means.md` — new prompt (lens table + one-line rules)
- `agent/generate/means-backfill.mjs` — new generator (lens injection, validation, REST writes, flags)
- `agent/schemas/card.schema.json` — points maxLength 42
- `agent/prompts/prompt-b-card.md` — draft-pipeline card rules aligned (lens pointer, 5–7 words/42 chars)
- `.ai/DECISIONS.md` (D-050, D-051), `.ai/PROJECT_STATE.md`, `.ai/TASK_QUEUE.md` (T-NF-14 done)

## 4. Technical decisions

- Points length is a visual constraint, so the validator (not just the prompt) enforces 42 chars — the model was given 5–7-word guidance after char-count instructions failed (43–54-char points).
- The block never invents content client-side: no `_sh_card` ⇒ section hidden.
- Buckets are duplicated in three places by design (browser label map, generator lens, prompt table) — each carries a "keep in sync" comment; the browser cannot fetch the config without an extra request.
- Deploy bumps follow the house pattern (immutable R2 URLs + WPCode rebuild + LiteSpeed/CF purge). v37 was deployed then superseded by v38 within minutes — v37 stays on R2, unreferenced.

## 5. Research findings

- All 263 published posts are layout-preview stubs ("This section holds placeholder text…"); the generator strips the stub filler and grounds points in the real lede only. **Point quality is untested against real articles** — when real articles replace stubs, rerun `node agent/generate/means-backfill.mjs --force` (or rely on the publish pipeline for new posts).
- NIM 2026-12-20: `nvidia/nemotron-3-ultra-550b-a55b` answers 400 "DEGRADED function cannot be invoked" (transient; the pipeline's article generation is blocked by the same issue — see T-NF-13). Lightning-30b + super-vl work with thinking disabled.
- Concurrency 6 caused throttling (many `finish=length`/failed posts that succeeded at 4); error aggregation (`model#attempt: reason`) was added so failures are diagnosable.
- Node fetch/undici cannot decompress zstd — R2 upload verification must use the ETag (md5), not byte comparison of the fetched body.
- `$wpdb->update` does not bump `post_modified`; post 29's timestamp is a stale 14:39 UTC — verify deploys by checking refs, not modification time.

## 6. Errors hit and resolutions

- `finish=length` token burn: reasoning trace ate `max_tokens` → solved by the house pattern `chat_template_kwargs:{thinking:false}` (`/no_think` suffix is unreliable on longer prompts).
- Ultra 400 DEGRADED: reordered the chain (lightning first, ultra last) and left a comment; retry when NIM recovers.
- Points wrapping to 2 lines at 1440: first runs wrote 45–85-char points → retargeted to 5–7 words + 42 hard cap + `--force` rewrite.
- Labels stuck on the default: `cats[0]` vs the chip's resolvable slug + missing `politics` → label now scans all slugs; politics added to the rules bucket in renderer, generator, and prompt.
- Playwright check quirks: `waitForSelector` needs `state:'attached'` for reel cards; the site's own theme toggle persists in localStorage (`sh-lg-headers-theme`), so dark/light must be switched via the header control, not only `emulateMedia`.

## 7. Tests performed (all real, all passing)

- Generator selftest (parse/validation/stripping): pass.
- REST audit: 263 posts → 223 eligible & valid, 40 sports/ent with no card, 0 problems.
- Live rendered checks: 1440 light + dark, 768 light, 375 dark — labels match categories, all rendered points exactly 1 line (375/320 kept on a 2-line clamp as safety net), 0 horizontal overflow, 0 console errors.
- Skip check: `#feed/entertainment` and `#feed/sports` — 14 cards each, **0** means blocks.
- R2 uploads verified by etag match (v36 css/js, v37/v38 js, rewrite v2).
- Screenshots: `%TEMP%\opencode\means-dark-cards.png`, `means-light-cards.png` (means block on a real card, both themes).

## 8. Unresolved / risks

- Sports band (D-043–D-045 design) still shows its own desk/date/"5 min read" — deliberately untouched; flag to the owner if they want it aligned.
- The 320px edge: a full 40-char point can wrap to the 2-line clamp; the `title` tooltip holds the full text. If the owner wants strictly 1 line at 320, either shorten the cap (~36 chars) or accept the clamp.
- `means_for_you` (≤110 chars) is written for every post but not rendered anywhere yet — available for article pages; `dek` IS used (replaces the WP excerpt when present).
- The 4-post failure class (lightning "point too long") is fixed by the word-based prompt, but if NIM degrades further, failures will reappear — rerun `--force --ids=...` for stragglers (the flag exists for exactly this).

## 9. Exact next actions

1. Optional: when real articles replace the placeholder stubs, run `node agent/generate/means-backfill.mjs --force` once to regenerate all card data from real content.
2. When ultra-550b recovers on NIM, the pipeline's article generation (T-15 pilot) resumes — nothing to change; the means chain already prefers it last.
3. If the owner wants the means block's label/points on the sports band's own design, open a new task (sports band is a separate surface with its own D-043–D-045 design).
4. Frontend-quality-gate note: rendered review done by the implementing agent this session; an independent reviewer pass (`ui-visual-designer`/`testing-qa-engineer`) is still recommended per the global rules for large UI tasks.

## 10. Addendum — 2026-12-20 ~00:45 — Lead card overflow + missing summary (T-NF-15, D-052)

Owner reported the first card (the India & Civic story in the Top Stories lead slot) had no summary and its height crossed the carousel. Root cause: D-036's trim rule hid the lead summary (`display:none`), and D-041's `aspect-ratio: auto` on the lead art made `.shf-media img` (height:100% against an indefinite parent) fall back to its natural portrait ratio (768×1152 → ~502px), so the intrinsic card grew to 764px; the means block's ~116px turned the previously-accepted 656px row into a visible 112px-per-side overflow of the 539px reel. Fixed in `news-feed.v37.css`: art gets a definite `aspect-ratio: 5/3` base with img/svg absolutely filled (object-fit: cover), summary un-hidden (3-line clamp). Verified live: card = reel exactly at 1440 (539=539) and 1100 (530=530), tops/bottoms within 2px, means intact, 0 overflow, points still one line, 375 unchanged (split off). Lesson recorded in D-052: always give media boxes a definite ratio when children use percentage heights.
