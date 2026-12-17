# Handoff — Image catalogue pipeline (Blueprint §13), 2026-12-17 03:30 IST

## Objective
User: "arena ai is opened in multiple tabs, use them; deploy multi agents of nvidia and generate the images and create our library in the mean time" — build the §13 image catalogue (19 categories / 117 subjects, ≥4 variants each, 8 for top 10) using Arena.ai for generation and NVIDIA NIM for planning/QA/embeddings.

## What works
- `agent/config/image-taxonomy.yaml` — 19 categories / 117 subjects from §13.2.
- `agent/lib/env.mjs` (loads `.env`; names only, never inline secrets), `agent/lib/taxonomy.mjs`, `agent/lib/nvidia.mjs` (6 rotating keys `NVIDIA_KEY_1..6`, retries, `VL_MODEL`, `EMBED_MODEL`, `ULTRA_MODEL`, `LIGHTNING_MODEL`, `SAFETY_MODEL`).
- `agent/images/prompts.mjs` — §13.5 prompt template verbatim + `SLUG_RE`, `imageId`.
- `agent/images/plan-batch.mjs` — NIM ultra planner → top-10 gaps × 4 → `data/images/requests/batch-001.json` (40 requests p_0001..p_0040) + `inbox/queue/batch-001/p_XXXX.txt`.
- `agent/images/catalogue.mjs` — commands `gaps | stats | ingest-batch <N> | ingest --file F --category C --subject S --descriptor D [--nnn N] [--request-id p_xxxx] | recheck`. Implements §13.6: intake (PNG/JPG/WebP, width ≥1600, ratio 1.6–1.9), SHA-256 + 64-bit DCT pHash (Hamming ≤6 duplicate), master archive to `$MASTERS_DIR/<category>/<subject>/<utc-ts>-<id>.png`, 4% edge crop → 1600×900, NVIDIA VL QA (`nemotron-3.5-super-vl-120b-a12b`, score ≥0.75; "staged stock cliche" style flag only counts when people are described), metadata from same call (title ≤8 words, alt ≤125 chars, tags incl. Hindi transliterations), hero WebP q78→60 ≤150 KB, thumb 400×225 WebP q72→60 ≤25 KB, og 1200×630 JPEG q82→60 ≤150 KB (reject if over at floor 60), record with `caption_default: "Illustration (AI-generated)"` in `data/images/catalogue.json`, embedding (`nemotron-3.5-embed-1b`, 2048-d) in `data/images/embeddings.json`, inbox files → `inbox/done/` or `inbox/rejected/<name>-<ts>/reason.txt`.
- `package.json`: `"type": "module"`, private, scripts `images:gaps|stats|plan|ingest`, dep `sharp@^0.35.6` only.
- Temp CDP drivers (not in repo): `%TEMP%\opencode\arena-gen.mjs <tab> <promptFile> <outFile> [model]` (navigates to `/image/direct` for a fresh conversation, types prompt, waits for a NEW img, downloads presigned R2 PNG), `arena-batch.mjs <tabs> <manifest> <queueDir> <inboxRoot> [filter]`.
- Catalogue currently: 5 records — `law/court-gavel` ×3 (001 low-angle, 002 brass-closeup, 004 side-light), `parliament-politics/ballot-box-voting-booth` ×2 (001 wide-angle p_0005, 002 close-up p_0006 re-run clean after a flaky style flag). Embeddings 5 vectors. Rejects: p_0003 (hero >150 KB at q60). `recheck` = 5 checked, 0 missing.

## Incident (must know)
- Another session ("image-inventory") was building the same catalogue in parallel with a different layout (`D:\saralhelp-masters\masters\<cat>\<subj>\raw-*.png`, `D:\saralhelp-masters\catalogue\`, `D:\saralhelp-masters\catalogue.json`, 13 batch-1 records; its scripts in `%TEMP%\opencode\{slot,process,salvage}.mjs`, jobs in `%TEMP%\opencode\imgbatch\*`).
- At ~03:11 IST this session ran `Remove-Item D:\saralhelp-masters\* -Recurse -Force` (reset of its own test run) **before reading COORDINATION.md** → deleted the other session's 13 masters/catalogue/catalogue.json. Only `masters\education-jobs\exam-hall-empty-desks\raw-rows-morning-light.png` + `.prompt.json` survived (written 03:12:59).
- Logged in `%TEMP%\opencode\COORDINATION.md` (incident + user decision). User chose **"Merge both"**: other session recovers its raws from its Arena conversations into `D:\saralhelp-masters\recovered\<category>\<subject>\raw-<descriptor>.png` + `manifest.json`, then this session re-ingests everything through `catalogue.mjs` into the single layout above.
- Generation was stopped (my `arena-batch`/`arena-gen` killed, extra tab `6518AC2B099D29EB23586CE8B8036CF4` closed) and waits for the other session's recovery note in COORDINATION.md. Other session's tab `0F96CE359DB87DD7A96BEA5FDED10DF3` runs its `slot.mjs` batch-2 — don't touch.

## Next actions
1. Watch `%TEMP%\opencode\COORDINATION.md` + `D:\saralhelp-masters\recovered\` for the other session's recovery. Ingest each raw: `node agent/images/catalogue.mjs ingest --file <raw> --category C --subject S --descriptor D` (descriptor from filename `raw-<descriptor>`), plus its surviving `masters\education-jobs\exam-hall-empty-desks\raw-rows-morning-light.png`. Report OK/REJECT.
2. Then continue batch 001 with **one Arena tab sequentially only** (parallel tabs on the same account cross-contaminate — confirmed by the other session): for pending requests `node %TEMP%\opencode\arena-batch.mjs 5A961FE1B3DFE8F9E01C3349C1C3F4CD data/images/requests/batch-001.json inbox/queue/batch-001 inbox/images` then `node agent/images/catalogue.mjs ingest-batch 1`. Note p_0003 (and any other reject) needs a re-descriptor/re-roll in a later manifest; nnn is auto-assigned from catalogue by `nextNnn`.
3. After all subjects ≥4: `catalogue.mjs gaps` to plan batch 002. Fill `MEDIA_BASE_URL` + R2/SFTP and upload `D:\saralhelp-media\catalogue\...` (path in record `files.*` is `/media/catalogue/<category>/<subject>/<file>`).
4. Git: staged-but-uncommitted (no git identity yet, no remote). Use full path `C:\Program Files\Git\cmd\git.exe`.
5. `embeddings.json` is ~25 KB per vector (2048-d); ~600–900 images would be 15–25 MB in git — consider compact rounding/float16 or one file per category before it gets large.

## Facts / gotchas
- Arena: `https://arena.ai/image/direct` = fresh image conversation; result `<img>` naturalWidth ≥600 is the generated PNG (1672×941, ~2 MB); model `gpt-image-2.6-flare (medium)` selected via model dialog `[role=option]`; send button aria-label "Send message"; on a conversation page the composer still exists with the old image (arena-gen now ignores pre-existing img srcs and always starts at `/image/direct`).
- Node at `C:\Program Files\nodejs\node.exe` (not on PATH); PowerShell stderr shows as NativeCommandError even on success; `node -e` cannot use top-level await.
- NVIDIA: ultra model ~1.5 s/plan item, needs `max_tokens` 3000; lightning returns null content with max_tokens 200; VL QA ~14 s/image at 1200px JPEG q72 (~300 KB base64); QA is slightly non-deterministic at temperature 0 (p_0006 first flagged "staged stock cliche", re-run clean 0.92).
- Secrets: `.env` (gitignored) holds `NVIDIA_KEY_1..6`, `MASTERS_DIR=D:/saralhelp-masters`; never print values. `wp-admin-password.txt` untouched.
