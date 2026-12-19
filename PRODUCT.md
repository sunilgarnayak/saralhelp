# Product

<!-- impeccable:product-schema 1 -->

> Explicit-brief assumptions only. Items marked **[Inferred]** are not confirmed by the user; do not publish them as fact. No brand name, content, or production stack was supplied.

## Platform

web

## Stack

- **This preview:** static HTML + CSS, no dependencies (delegated for a fast, reviewable prototype).
- **Production site:** undecided — T-01 in `.ai/TASK_QUEUE.md`.

## Users

**[Inferred]** Readers arriving at the front page of a multi-section site covering News, Finance, Local, and Education. They want to scan the latest important stories and choose one to read. Detailed audience, region, and voice are undecided.

## Product Purpose

**[Inferred]** Give readers a clear, trustworthy front page that surfaces the latest reporting across the site's sections. The current deliverable is a front-page preview: a quiet-newsroom broadsheet (D-029) with a lead story and a ruled briefs column.

## Positioning

Undecided.

## Operating Context

- Desktop, tablet, and mobile web browsers, including dark colour-scheme preference.
- Content will eventually come from real editorial sources and a production stack chosen in T-01/T-03.

## Capabilities and Constraints

- Fluent 2 was the original preview styling request (D-003–D-005); D-006 made the Blueprint §12 quiet-newsroom direction binding, and the local preview now follows it (D-029).
- The front page preview keeps three stories (News, Finance, Local) and labels all sample content visibly.
- Preview cards are static (no article routes exist yet) and carry visible "Sample story" / "Demo preview" labels plus `data-status="demo"`. Preview copy and photos are illustrative placeholders, not reporting or coverage of real events.
- No fabricated credentials, bylines, statistics, or structured data. Sample headlines/summaries are clearly labelled demo copy until real content is supplied; replace them (and the CC0 stock photos in `assets/CREDITS.md`) with real reporting and licensed editorial images before publishing.
- Screen widths to support: desktop 1440px, tablet 768px, mobile 375px and 320px.

## Brand Commitments

- Quiet-newsroom direction (D-006), realised in the D-030 preview as a Fluent 2 + liquid-glass system carrying Hallmark theme **Newsprint**: Fluent canvas and glass capsule chrome, brand `#0b5c8a` / `#6aa9d1`, Segoe UI Variable chrome, and Newsprint's Zilla Slab / Spectral type, rules and mono photographs.
- Site name, logo, brand assets, and voice: not supplied (the preview says "Newsroom." as a placeholder).

## Evidence on Hand

None real. No articles, authors, dates, brand assets, or licensed editorial photography have been provided. `assets/CREDITS.md` lists the three CC0 StockSnap placeholder photos and the font licence.

## Product Principles

- Honest content: label sample material until real reporting exists.
- One clear reading path: headline and summary first, metadata second.
- Accessible by default: semantic structure, keyboard focus, AA contrast, responsive reflow.
- Restrained quiet-newsroom craft: paper and ink, one accent, hairline rules, a lead story and a ruled briefs column.

## Accessibility & Inclusion

WCAG 2.1 AA baseline. Light and dark colour schemes via `prefers-color-scheme`; verify text contrast, 320px reflow, visible keyboard focus, and reduced-motion handling.
