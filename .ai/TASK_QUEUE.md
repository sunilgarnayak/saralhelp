# Task Queue

Status values: `todo`, `doing`, `blocked`, `done`, `dropped`. Keep ordered by priority. Update as work progresses; record files and acceptance criteria.

| ID | Status | Priority | Task | Owner | Files | Acceptance criteria |
|---|---|---|---|---|---|---|
| T-12 | doing | P0 | Infrastructure setup per Blueprint §1/§10: GitHub repo + secrets, Cloudflare zone/cache rules/token, MilesWeb WordPress (clean install, LiteSpeed, Editor Application Password, REST check) | main agent + user | `README.md`, `.env.example`, `.gitignore`, `.ai/PROJECT_STATE.md` | GitHub repo created and pushed; Cloudflare cache rules applied; WP REST + Application Password verified; secrets only in `.env`/GitHub Secrets |
| T-01 | superseded | P0 | Choose stack and rendering strategy (e.g. Next.js vs Astro) for multi-section site: News, Finance, Local, Education | principal-architect → user | `.ai/ARCHITECTURE.md`, `.ai/DECISIONS.md` | Decision recorded with trade-offs; supports SSR/SSG, metadata API, image optimisation, sitemaps |
| T-02 | done | P0 | Research product/audience + choose distinct art direction and token system — Fluent 2 web foundations (D-003/D-004) extended into the editorial "ink and Fluent blue" world (D-005); production brand/audience still T-03 | design-director / product-ux-designer / ui-visual-designer | `.ai/DECISIONS.md`, `.ai/ARCHITECTURE.md`, `PRODUCT.md` | Direction, type/colour/spacing/grid tokens documented; anti-slop review |
| T-11 | done | P1 | Build Fluent 2 front-page preview: 3 photo-led news cards in a row at ≥1024px; 2 cards + wide third card at 768–1023px; 1 column below 768px; ink masthead, serif display type, sample stories, demo labels, light/dark tokens, skip link, no dead links (rebuilt under D-005 after the first wireframe-like build was rejected) | main agent (senior-frontend-engineer scope); independent review of the D-005 build still pending | `index.html`, `styles.css`, `assets/*`, `PRODUCT.md`, `.ai/*` | 3 equal cards at ≥1024px; 768px tablet row not cramped; single column at 375/320; no overflow 320–1920; light/dark rendered review findings fixed; axe 0 violations, keyboard, contrast, console clean; demo content visibly labelled |
| T-03 | todo | P0 | Confirm content/data sources and real vs placeholder content policy for each section | user → product-ux-designer | `.ai/PROJECT_STATE.md` | Data source per section, fields, author/business/programme data ownership documented |
| T-04 | todo | P1 | Scaffold app, SEO infrastructure (metadata, canonicals, sitemap, robots, base JSON-LD), design tokens | senior-frontend-engineer / backend-engineer | project files | Build passes; base pages render; robots.txt + sitemap generated from indexable URLs only |
| T-05 | todo | P1 | Build home + shared layout, navigation (responsive, keyboard accessible), footer | senior-frontend-engineer | project files | Rendered pass at 1440/768/375; frontend-quality-gate clean |
| T-06 | todo | P1 | Build News section (index, article, author/hub) | senior-frontend-engineer + news-seo-specialist review | project files | SEO checklist + NewsArticle JSON-LD with real/placeholder-marked data |
| T-07 | todo | P1 | Build Finance section (hubs, articles, calculator/comparison pages) | senior-frontend-engineer + finance-seo-specialist review | project files | Trust/E-E-A-T elements, timestamped data, no fake schema |
| T-08 | todo | P1 | Build Local section (locations, services, contact/hours/map) | senior-frontend-engineer + local-seo-specialist review | project files | NAP consistency, LocalBusiness schema only with real data |
| T-09 | todo | P1 | Build Education section (programmes/courses, institution info) | senior-frontend-engineer + education-seo-specialist review | project files | Course/EducationalOrganization schema only with real data |
| T-10 | todo | P2 | Full QA: frontend-quality-gate at desktop/tablet/mobile, a11y audit, CWV audit, code review | testing-qa-engineer, accessibility-engineer, performance-engineer, code-reviewer | QA reports | All critical findings fixed and re-tested; residual issues listed |

Notes (2026-12-17): T-11 was rebuilt under D-005 after the user rejected the first wireframe-like preview; the pre-D-005 `ui-visual-designer` review applies to the old build. Fresh independent review of the D-005 build and a real-browser forced-colors check are outstanding (see `.ai/PROJECT_STATE.md`). Sample stories/photos and the "Newsroom." name are demo placeholders pending T-03.

## News masthead follow-ups (D-017..D-024, 2026-12-17/18)

- **doing** — Local masthead refinement on the standalone preview `http://127.0.0.1:4174/masthead.html` (masthead only, demo data, Light/Dark toggle). Iterate there with `wp/news-masthead.css|.js` + `wp/saralhelp-news-masthead.html`; rebuild via `%TEMP%\opencode\build_masthead_preview.mjs`; no deploys unless the user asks.
- **done** — Deploy the news masthead (D-019..D-024): Sports (29) and Economy (30) categories created, category art WebPs on R2, `media/site/news-masthead.v6.css|.js` uploaded, page 15 on v6, Cloudflare purged; live verified 1440/1176/768/375 with test-intercepted posts.
- **todo** — Publish the first real news posts; each category's newest post then fills its arc card automatically. Until then the arc and position slider stay hidden.
- **todo** — Verify the arc/slider on live once posts exist (featured image, headline, side-card click, reduced motion/no-GPU).
- **todo** — Hide the stock theme `.is-style-sticky-bottom` search widget site-wide in `liquid-glass.css` (currently hidden only on pages containing `.sh-masthead`; bump to `liquid-glass.v10.*`, update WPCode #29).
- **todo** — Supply `/favicon.ico` (site icon) — currently 404 site-wide, logged as a console error on every page.
- **todo** — Add a meta description to `/news/` (theme prints none) and set `noindex` while the page is blank or replace with a real news index once articles exist.

## Education masthead follow-ups (D-026, 2026-12-18)

- **done** — Local Education masthead v1 + page shell: `wp/education-masthead.css`, `wp/saralhelp-education-masthead.html` (News plate system, policy-navy accent, static hero/search/cards, DESIGN_SPEC §3 shell classes); preview `http://127.0.0.1:4174/education.html`; verified 1440/1176/768/375/320; handoff `2026-12-18-0100-education-masthead-local.md`. Not deployed.
- **todo** — Dedupe DESIGN_SPEC §3 shell tokens/classes into `wp/liquid-glass.css` when its owning session lands the sitewide tokens; remove the carried copy from `education-masthead.css`.
- **done** — Deploy `/education/` masthead (user request, 2026-12-18): R2 `education-masthead.v1.css` 200 text/css, page 19 content set (was empty), Cloudflare purged, live `/education/` 200 with masthead + visible H1; rendered 1440 plate 1200 / 375 plate 299 (site-wide theme-margin inset, same as `/schemes/`), no overflow. See handoff §7.
- **todo** — Add a meta description to `/education/` and set `noindex` while the page has no real Education content (thin hub; same policy already logged for `/news/`).

## Backlog / ideas

- Search page (must be `noindex`; never index empty/search results).
- RSS/JSON feed for News.
- Analytics/Search Console integration only when real credentials are provided.



