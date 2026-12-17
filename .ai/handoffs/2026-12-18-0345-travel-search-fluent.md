# Handoff: Travel search — Fluent pop + blur + combobox dropdown (deployed)

- **Date/time:** 2026-12-18 03:45 (+05:30)
- **Session:** Travel section owner (GLM-5.3-Flash). Builds on `2026-12-18-0112-travel-masthead-deploy.md` (masthead v1 live, commit `e03d078`).

## 1. What was asked

"Clicking the search bar should pop it and blur the entire background; typing shows recommendations in a dropdown; exactly like Microsoft Fluent, extremely premium, no AI slop — on every page's search bar. Ask all sessions; deploy multi-agents."

## 2. What shipped (Travel = reference implementation, live)

- **Interaction:** focusing the masthead search pops the bar (scale 1.02 + Fluent-lift shadow, 200ms `cubic-bezier(0.1,0.9,0.2,1)`) while two acrylic layers blur the page: a fixed viewport scrim (blur 12px saturate 140%, z 84, mechanics of the D-012 site spotlight) and an in-plate scrim (blur 10px, z 30) that recedes the plate's art/guides/topics; hero + search + dropdown stay crisp. The plate elevates to z 86 and unclips so the dropdown passes its edge; the aurora (inset −18%) leaves layout while open; the tricolour beam pauses its spin and the focus ring recolours to the rail-teal accent — one halo owns the moment.
- **Dropdown:** APG combobox (`role=combobox`/`aria-expanded`/`aria-activedescendant`, `role=listbox` of `tabindex="-1"` options in `role="group"` groups with labelled headers). Catalog = the page's own guides + real routes only (no fabricated entries); free text → `/?s=…&post_type=post`. ArrowUp/Down + Enter pick (Enter with no pick submits), Escape/outside-click/focusout close. Background (guides, topics, page shell, site header/footer) is `inert` while open (D-012 mechanism).
- **Fallbacks:** no-GPU (D-016) swaps backdrop-filters for opaque tints; reduced-motion is instant; phone panel anchors to the bar's edges; exit uses the Fluent accelerate curve.
- **R2:** `media/site/travel-masthead.v2.css` (9,552 B, 200 text/css) + `media/site/travel-masthead.v1.js` (6,347 B, 200 application/javascript).
- **Page 20:** REST POST 200 (content links v2/v1, combobox + scrim markup present); CF files-purge of `/travel/` only (no purge-everything).

## 3. Live verification (headless Chrome, after deploy)

- 1440: open state — scrim 1/blur, plate z 86, dropdown 6 items in 2 groups, site header `inert` ✓, no overflow; typed "tatkal" → filtered (Rail Guide + news search); Escape closes and un-inerts; 0 console errors.
- 375: no overflow closed/open; dropdown 261×276 anchored to the bar; panel behaviours identical.
- Multi-agent reviews ran before deploy (read-only): ui-visual-designer + fluent2-specialist. Fixed from them: z-cap specificity bug (News' (0,4,0) plate-child rule was beating my scrim/layer rules — the cause of the "dropdown under cards" captures), `position:absolute` collapse of the in-plate scrim, single-halo open state, disclaimer fade, glyph colour unification, one-word metas, phone edge anchoring, `tabindex="-1"` options, `inert` background, `role=group` labels, teal focus ring, accelerating exit. Deferred (rationale in coordination): Material→Fluent icon swap (site-wide family job), tricolour ring stays as pinned identity device (now paused).

## 4. Files (repo)

- `wp/travel-masthead.css` (v2 — scrims/pop/elevation/fallbacks + carried §3 shell tokens), `wp/travel-masthead.js` (v1 — combobox + inert), `wp/saralhelp-travel-masthead.html` (v2 — scrims, dropdown, combobox attrs, script tag). `.ai/handoffs/2026-12-18-0345-travel-search-fluent.md` (this file).
- Not staged: `.ai/DECISIONS.md`/`PROJECT_STATE.md`/`COORDINATION.md` (shared), other sessions' files.

## 5. Shared items reported (not patched by me)

1. **Chrome/layout session (v10):** neutralisers cover `.wp-site-blocks` + post-content but not the theme's **`main` (24px padding-inline)** → masthead plates still measure **299px @375** (expect 347) on `/travel/` with v10 live; desktop 1440 unaffected. Suggest adding `main` to the `body:has(.sh-masthead)` neutraliser block, then re-measure all masthead pages.
2. **News session:** `wp/news-masthead.css:183` `.unified-plate > .v2-top { z-index: 5 }` is (0,3,0) and loses to the (0,4,0) cap at :182 — once the arc populates, News' dropdown will sit under cards exactly as Travel did. Raise it into a (0,4,0)+ selector and give the same treatment to the search layer while open.
3. **All masthead sessions:** search glyphs (magnifier/chevron) are Material paths shared across the header + every masthead — swap to Fluent System Icons in ONE site-wide pass so the family stays uniform (deferred from this change deliberately).
4. Recipes for applying this search pattern to Finance/Schemes/Education (and News' dropdown upgrade): see `.ai/COORDINATION.md`, Travel entry 2026-12-18 ~03:40 + the update appended at deploy.

## 6. Env names only

`WP_BASE_URL`, `WP_USER`, `WP_APP_PASSWORD`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY`, `R2_SECRET_KEY`, `R2_BUCKET`, `CF_API_TOKEN`, `CF_ZONE_ID` (values in `.env`, never printed). Deploy scripts: `%TEMP%\opencode\upload_travel_search.mjs`, `deploy_travel_search.mjs`; local preview server port 4175.
