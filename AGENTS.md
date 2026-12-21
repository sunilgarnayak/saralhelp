# Website Project Instructions

This project is a multi-section website covering **News, Finance, Local, and Education**. It lives in `D:\project\website` and is currently a greenfield project: the stack and visual direction have not been chosen yet. These instructions extend the global `~/.config/opencode/AGENTS.md` (all global standards apply unless explicitly overridden here).

## 1. Start every session here

1. Read `.ai/PROJECT_STATE.md`, `.ai/ARCHITECTURE.md`, `.ai/DECISIONS.md`, `.ai/TASK_QUEUE.md`, and the latest `.ai/handoffs/*.md`.
2. Verify the files on disk match what those documents claim before continuing.
3. **Deploying or editing any shared file (WPCode snippet #29, `wp/*`, R2 assets, workflows): read `.ai/DEPLOY-PROTOCOL.md` first and follow every step** — it exists because of real collisions (v36 same-URL overwrite, snippet-bump ghost caching). Claim your change in `.ai/COORDINATION.md` before you edit, take the next version number, and commit immediately after a verified deploy.
4. Keep `.ai/` updated as you work — not only at the end. Use `context-handoff-manager` when context usage grows or work pauses; write a full handoff using `.ai/handoffs/HANDOFF_TEMPLATE.md`.

## 2. Project shape (real content only)

- Sections: **News**, **Finance**, **Local**, **Education** (plus shared home, search only if implemented, about/contact, legal pages).
- Never fabricate news articles, authors, bylines, publication dates, financial rates/returns, business names, addresses, phone numbers, opening hours, reviews, accreditations, course fees, intake dates, statistics, testimonials, or official profiles. Until real content/data is supplied, use clearly labelled placeholder/demo data marked `data-status="demo"` in dev, and never ship fake facts or fake structured data to production.
- No mass-generated thin pages (auto "city + service", "year + course", empty search results, arbitrary filter/sort URLs). Index only pages with genuine value.

## 3. Visual direction (mandatory automatic skill loading)

- Before any design, frontend, layout, styling, or visual-refinement work, **actually load** `design-director`, `ui-ux-pro-max`, and `impeccable` with the `skill` tool (all three), and call `skill` with `frontend-design` when creating a new direction. Merely mentioning them or claiming use without a successful `skill` call is not acceptable.
- For any design review (including the post-implementation review), load `frontend-design-review` (Microsoft, from `microsoft/skills`, MIT) and `impeccable`.
- Load `fluent-design-system` only when the requested direction is genuinely Fluent 2 / Microsoft-styled — never force it.
- Research the product and audience, choose and record a distinct art direction in `.ai/DECISIONS.md`, define type/colour/spacing/grid/tokens/components, and follow the anti-slop rules in the global instructions.
- The site is a multi-section content site: each section should be recognisably part of the same brand system while giving its content type the right layout (e.g. editorial news vs. finance data/tools vs. local directory vs. education programme discovery). Do not use one generic card grid for everything.
- Before implementation the design direction must exist; after implementation run an actual rendered visual review (Playwright at 1440/768/375), list concrete issues, fix them, and re-inspect. A passing build is never proof of completion.

## 4. SEO (automatic on every page, route, and content change)

- Use `seo-autopilot` and the category playbooks for every section:
  - **News:** accurate headlines/slugs, real bylines/author pages, visible published/updated dates, article structure, `NewsArticle` schema only with true data, topic hubs, no thin date/tag archives.
  - **Finance:** genuine trust/E-E-A-T, verified authors/credentials only if real, sourced data with truthful last-updated timestamps, clear disclaimers, substantive calculator/comparison pages, `noindex` for endless value combos, no fake review/rating schema.
  - **Local:** real business/location data, consistent NAP, `LocalBusiness` schema with true address/phone/hours/geo, unique local content, no city doorway pages, click-to-call and directions on mobile.
  - **Education:** one quality page per real programme/course, real provider/institution schema (`EducationalOrganization`, `Course`, `CourseInstance`, `Event` with true dates), admissions content, no auto year-swapped or "course in city" variants.
- Every route needs unique title/description, canonical, robots policy, Open Graph tags, semantic headings, crawlable internal links, optimized images; site needs `robots.txt`, XML sitemaps of indexable canonical URLs only, valid JSON-LD describing visible true content, and noindex for private/search/filter/empty states.
- AI-search readiness: server-rendered answer-first content, clear entities, quotable facts, real dates; never hidden/cloaked text.

## 5. Engineering and quality

- Stack not chosen yet: evaluate options with `principal-architect` (consider a content-friendly framework with SSR/SSG, image optimization, metadata API, and strong Core Web Vitals, e.g. Next.js or Astro) and record the decision in `.ai/DECISIONS.md` before scaffolding.
- Use semantic HTML, reusable components, design tokens, accessible interactions (keyboard, focus, labels, contrast AA), responsive layouts tested at 1440/768/375 (and 320 overflow), and fast pages targeting LCP ≤ 2.5s, INP ≤ 200ms, CLS ≤ 0.1.
- Playwright MCP (`playwright`) is configured in `opencode.json` for headless Chrome; use it for the mandatory `frontend-quality-gate` before declaring any frontend work done, and fix what it finds before reporting results.
- No secrets in the repo or `.ai/` files; env var names only. Ask before adding dependencies, changing config/permissions, or any destructive step.

## 6. Delegation for this project

Use global subagents selectively: `principal-architect` for stack/architecture; `product-ux-designer` + `ui-visual-designer` for direction; `seo-architect` + `news-seo-specialist` / `finance-seo-specialist` / `local-seo-specialist` / `education-seo-specialist` for section SEO plans; `senior-frontend-engineer` / `backend-engineer` for disjoint implementation; `accessibility-engineer`, `performance-engineer`, `code-reviewer`, `testing-qa-engineer` for independent verification (never the sole author's own sign-off).

## 7. Reporting

Report only verified facts: what was built, files changed, commands run/results, viewports/pages inspected, and known gaps. Build success ≠ done; unverified checks must be listed as unverified.

## Travel desks: one chip = one desk (hard rule, set by the owner 2026-12-22)

The /travel/ chip bar is a tab bar, not a table of contents. Each chip shows **only its own desk** and nothing else:

| Chip | Shows | Never shows |
|---|---|---|
| Train | `#train` + its own tools (`#rail-tools`) | flight, bus, find routes, destinations |
| Flight | `#flight` | train, bus, find routes, destinations |
| Bus | `#bus` | train, flight, find routes, destinations |
| Find Routes | `#find-routes` | anything else |
| Destinations | `#destinations` (not built yet - chip stays hidden until it exists) | anything else |

Scrolling inside a desk must never reveal another desk. A section reaches readers only through its own chip or its own URL (`/travel/#bus`).

**Owner:** `wp/travel-tabs.js` (live: `media/site/travel-tabs.v5.js`, ref on page 20, not in snippet #29). It hides every panel that is not the active desk, and hides any chip whose section does not exist or whose href another chip already owns. Consequence for sessions: a new travel section must be a top-level `<section id="...">` whose id matches a chip's hash, and its chip must point at that id - **never** at another desk's id. A section without a chip of its own will not be shown on /travel/.

Before touching /travel/ markup, chip config (`section-nav.js` `'/travel/'`) or `travel-tabs.js`, read `.ai/COORDINATION.md` and claim the file.
