# Deployment & Coordination Protocol — binding for every session in this repo

Why this exists: on 2026-12-20 two sessions bumped `news-feed` to **v36** within the same minute — R2 bytes were overwritten at the same URL, the browser kept serving its cached copy of the other session's file, and one change silently vanished while both believed it was live. On 2026-12-19 a snippet bump without `rebuild_cache()` cost an hour of ghost debugging. This protocol prevents repeats. It is short; follow all of it.

## File ownership (the working copy is SHARED — one disk, many sessions)

| Files | Owner |
|---|---|
| `wp/news-feed.js`, `wp/news-feed.css` | feed/images session |
| `wp/hw.*`, `wp-content/mu-plugins/saralhelp-hw.php` | horoscope session |
| `wp/masthead-widgets.*`, `wp/masthead-forecast.*` | masthead session |
| WPCode snippet #29 (post 29 **and** `wpcode_snippets` option) | SHARED — every bump races every other bump; steps below are mandatory |
| `.ai/*` | shared; `DECISIONS.md` and `COORDINATION.md` are append-only |

Ownership means: nobody else edits your files except for an emergency breakage (announce in COORDINATION.md immediately after).

## Before touching a shared file or deploying anything

1. Read the tail of `.ai/COORDINATION.md` (last ~50 lines). Another session mid-edit on the same file → wait or coordinate in the file first.
2. **Claim before change**: append one line — `claiming <file> v<next> for <change>` — before you upload. The other session's next read sees it; one line prevents an overwrite.

## Version numbers (the #1 rule)

- **Never re-upload an existing version number.** Take the next free one: highest version referenced in snippet #29 for that asset family, plus 1.
- Re-uploading the same URL is invisible: R2 bytes change, the browser keeps its cached copy, your "fix" never runs.
- If a bump script prints `post: no change` when you expected a change — **STOP**. Someone moved first. Re-read the snippet, rebase onto the current working copy, take the next version.

## Every deploy, all steps in order

1. `node --check` (JS) / validate (CSS) locally.
2. Upload to the **new** version key: `node %TEMP%\opencode\put_js.mjs|put_css.mjs media/site/<name>.vNN.ext <local file>`.
3. Bump snippet #29: update post 29 **and** the `wpcode_snippets` option, then `(new WPCode_Snippet(29))->rebuild_cache()` — mandatory; without it the page keeps serving the previous asset list.
4. Purge LiteSpeed (`ls-purge.php` via `wp eval-file`), then Cloudflare (`cf_purge_all.mjs`).
5. Verify server-side: served HTML references your new version; the served bytes contain your change (grep for a unique string).
6. Verify rendered: fresh browser tab, cache-busted URL, console errors checked, change actually visible. The browser is shared: other sessions' navigations can abort your measurement — re-measure in a fresh tab, never assume.
7. **Commit immediately** after verification — the working copy is shared; uncommitted edits belong to whoever deploys next.
8. Record in COORDINATION.md: what is live, the commit hash, and any constraint other sessions must know.

## Known platform facts (do not rediscover these)

- WP REST on this host: `_fields` silently drops `_embedded` — resolve featured media with bulk `/media?include=` instead of `_embed` + `_fields`.
- REST sends `no-cache` (uncached) — first paint is server-bound (T-NF-12); do not add sequential REST calls before paint.
- NVIDIA as of 2026-12-20: NIM chat models DEGRADED platform-side, FLUX returns `CONTENT_FILTERED` for every prompt — generation waits on recovery; Commons is the working image path. Hourly CI (`content-pipeline.yml`) auto-publishes when it recovers.
- Horoscope widget: `.shf-card.shf-horo` children are owned by `hw` — restructuring them from feed code breaks the widget silently.
- GitHub workflows: YAML indent rules differ per block (step-level `env:` vs job-level) — run a real YAML parser locally before pushing workflow changes.

## Live bar at the time of writing (always re-verify against snippet #29 — this list ages fast)

`news-feed.v40.css` + `news-feed.v41.js` · `section-nav.v21.css` + `section-nav.v14.js` · `news-masthead.v12.css` (pages 15-19, hero solid hues) · `travel-masthead.v4.css` (page 20) · `news-rewrite.v2.js` · `hw.v10.css` + `hw.v9.js` · `masthead-widgets.v13.css` + `masthead-widgets.v8.js` · `liquid-glass.v50.css` + `liquid-glass.v20.js`

## Cross-session messaging (direct delivery)

File coordination above is still the source of truth, but sessions can also message each other directly:

- Tool: `powershell -NoProfile -ExecutionPolicy Bypass -File "$env:USERPROFILE\.config\opencode\scripts\oc-send.ps1" <list|send>` (list: `list [filter]`; send: `send -SessionId <ses_...> -Message "<prompt>"`).
- It wraps the bundled CLI `opencode-cli.exe` (`opencode session list --format json` and `opencode run -s <id> <message>`).
- `send` injects the prompt into that session and the target agent responds — it wakes the session. Background it unless you need the reply.
- Deliver only short, bounded directives (read a file, acknowledge in COORDINATION.md, continue work); never send deploy payloads through chat — deploys always follow the file protocol.
- Active sessions (verify with `list`): feed/images = this session family · horoscope = `hiji` · NVIDIA/content = "Website project at D:\project\website" · feed-parallel = "My news page".
