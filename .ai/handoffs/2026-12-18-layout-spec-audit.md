# Layout spec audit — site-wide 1200/1120 column (local only, not deployed)

- **Date:** 2026-12-18
- **Spec:** `.ai/DESIGN_SPEC.md` (binding) · **Reference:** `/news/` masthead plate (`wp/news-masthead.css`, untouched)
- **Decision:** D-026 in `.ai/DECISIONS.md`
- **Deploy:** none — repo source only. Live site still serves `liquid-glass.v9.*` (capsule 1080/980) until a version-bumped deploy is approved.

## Pages / surfaces checked

| Surface | How checked |
|---|---|
| `/news/` masthead reference plate | Standalone preview `http://127.0.0.1:4174/masthead.html` (existing server), rendered measurements |
| Site chrome (header capsule, footer) | TEMP harness assembling the real `wp/saralhelp-liquid-glass-header.html` + `…-footer.html` snippets with repo `wp/liquid-glass.css/.js` inlined, served on 127.0.0.1:4185 |
| Ordinary page container | Same harness: `.sh-page-shell > .sh-page-container` sample section |
| Article column | Same harness: `.sh-article` (`wp/quiet-newsroom.css`) sample |
| Legacy static preview `index.html`/`styles.css` | Source inspection (1248px token); not rendered this pass |
| Finance masthead (`wp/finance-masthead.css`, D-025) | **Not audited** — untracked other-session work, left untouched |

Harness caveat: the harness has the browser-default 8px body margin (WP themes reset it), so chrome fluid widths sit 16px narrower than the masthead preview at the same viewport; relative alignment is exact and the capped 1440px values are identical.

## Measured widths (rendered, headless Chrome)

Reference masthead plate (`wp/news-masthead.css`, unchanged):

| Viewport | Plate outer | Content (plate − padding − borders) | Overflow |
|---|---|---|---|
| 1440 | 1200 @ left 120 | 1118 | 0 |
| 1176 | 1136 @ left 20 | 1054 | 0 |
| 768 | 728 @ left 20 | 646 | 0 |
| 375 | 347 @ left 14 | 309 | 0 |
| 320 | 292 @ left 14 | 254 | 0 |

Site chrome after this change (harness; capsule / container / footer-split all share the same left edge and width at every viewport):

| Viewport | Outer (capsule = container = footer split) | Content column | Overflow |
|---|---|---|---|
| 1440 | 1200 @ left 120 | 1120 | 0 |
| 1176 | 1120 @ left 28 | 1040 | 0 |
| 768 | 712 @ left 28 | 632 | 0 |
| 375 | 331 @ left 22 | 295 (outer − 36) | 0 |
| 320 | 276 @ left 22 | 240 (outer − 36) | 0 (was +13px from header actions; fixed) |

Article column (`.sh-article`, 68ch measure): 655px wide, centred — under the 1120 cap at every viewport; full-width minus its own padding on phones.

Scrolled header capsule measured 1200px (width shrink removed; height/type shrink kept, 34px search-spotlight gap untouched). Console: 0 errors/warnings on both harnesses. Screenshots: `.ai/qa/layout-spec-2026-12-18/` (chrome 1440/375, masthead 1440).

## Files changed

- `wp/liquid-glass.css` — spec tokens (`--sh-page-max`, `--sh-content-max`, `--sh-gutter`, `--sh-page-pad`, `-sm` variants); `.sh-page-shell`/`.sh-page-container`; scoped WP neutralisers (`body:has(.sh-page-shell)` / `:has(.sh-masthead)`: `.wp-site-blocks` padding-inline 0, post-content max-width/padding 0, `.alignfull` margins 0); header shell padding → gutter tokens (20px desktop / 14px ≤720px), capsule `min(100%, var(--sh-page-max))` in both states; footer restructured CSS-only to shell + capped container (`.f3-split` 1200 max, 40px/18px inner padding); ≤480px capsule spacing so actions fit at 320px.
- `.ai/DECISIONS.md` — D-026.
- `.ai/PROJECT_STATE.md` — layout-spec line updated (deviation now fixed in source, not deployed).
- `.ai/qa/layout-spec-2026-12-18/*.png` — evidence screenshots (new).
- This report.

Not changed: `wp/news-masthead.css/.js`, `wp/saralhelp-news-masthead.html` (reference intact), legacy preview, all other-session files (`assets/logo/`, `state/nvidia-image-keys.json`, finance masthead D-025). Nothing committed.

## Deploy state (updated 2026-12-18, "commit publish" run)

1. **Committed here:** `wp/liquid-glass.css` (v10 source), `wp/saralhelp-liquid-glass-styles.html` (v10 URLs), `.ai/DECISIONS.md` (D-026), `.ai/PROJECT_STATE.md`, this report. `wp/liquid-glass.js` unchanged (still v10 bytes = v9 bytes).
2. **R2:** `media/site/liquid-glass.v10.css` (30,993 B) + `.v10.js` (15,311 B) uploaded, both fetch 200.
3. **Blocked step — WPCode #29 "SaralHelp Liquid Glass Styles":** still contains the two v9 URLs. The editor Application Password has no WPCode REST route (`/wp-json/wpcode/v1/*` → 404, plugins 403), and the logged-in admin Chrome on CDP 9222 was closed mid-run. **Finish one of two ways:**
   - Reopen the admin Chrome with `--remote-debugging-port=9222`, then run `%TEMP%\opencode\wpcode_update_29_v10.mjs` (replaces v9→v10 in snippet #29 and saves), or
   - In wp-admin → Code Snippets → #29, replace `liquid-glass.v9.css` → `liquid-glass.v10.css` and `liquid-glass.v9.js` → `liquid-glass.v10.js`, Update.
4. **Then:** `%TEMP%\opencode\cf_purge_all.mjs`, and verify live (`/news/` HTML references v10; Playwright capsule = 1200 @1440, plate 1200/1118, overflow 0).

## Remaining deviations

1. **Live still on v9** — capsule 1080/980 and footer 1240 online until an approved deploy bumps `liquid-glass` to v10 (R2 upload + WPCode #29/#30/#31 URL updates + Cloudflare purge). Not done here per instructions.
2. **Stock WP pages not yet wrapped** — ordinary pages whose content lives in WP (legal/about/contact) still get theme constrained widths; the neutralisers are scoped to shell/masthead pages so nothing breaks unwrapped. Wrapping that content in `.sh-page-shell > .sh-page-container` is deploy-time content work.
3. **Legacy preview** (`index.html`/`styles.css`) still uses the 1248px container — left per DESIGN_SPEC §4 ("not the live reference; ignore it for live pages").
4. **Article measure** is 68ch centred, not the full 1120 column — compliant as a ≤1120 cap (spec §5), intentional editorial measure.
5. **Capsule inner padding** remains 16/10px (outer edges align to the plate; the capsule's own content does not inset 40px). If "1120 content" is meant literally inside the capsule, its side padding would need to become 40px — flagged for user decision, not assumed.
6. **Footer island text** insets a further 28px (island padding) inside the 1120 split — card edges align to the content column, text does not; by design.
7. **Live rendered widths unverified** — all measurements are local repo CSS; WP theme scrollbar (~15px) and theme spacing variables on the live site can only be checked after deploy.
