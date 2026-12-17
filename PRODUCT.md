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

**[Inferred]** Give readers a clear, trustworthy front page that surfaces the latest reporting across the site's sections. The current deliverable is a front-page preview: an editorial "ink and Fluent blue" front page with three photo-led news cards in a row on desktop.

## Positioning

Undecided.

## Operating Context

- Desktop, tablet, and mobile web browsers, including dark colour-scheme preference.
- Content will eventually come from real editorial sources and a production stack chosen in T-01/T-03.

## Capabilities and Constraints

- User explicitly requested Fluent 2 styling and three news cards in a row on the front page.
- Preview cards are static (no article routes exist yet) and carry visible "Sample story" / "Demo preview" labels plus `data-status="demo"`. Preview copy and photos are illustrative placeholders, not reporting or coverage of real events.
- No fabricated credentials, bylines, statistics, or structured data. Sample headlines/summaries are clearly labelled demo copy until real content is supplied; replace them (and the CC0 stock photos in `assets/CREDITS.md`) with real reporting and licensed editorial images before publishing.
- Screen widths to support: desktop 1440px, tablet 768px, mobile 375px and 320px.

## Brand Commitments

- Fluent 2 foundations (official `@fluentui/tokens` values; Segoe UI base stack), extended in D-005 with an editorial ink masthead and a self-hosted serif display face (Source Serif 4, OFL) for the wordmark and headlines.
- Site name, logo, brand assets, and voice: not supplied.

## Evidence on Hand

None real. No articles, authors, dates, brand assets, or licensed editorial photography have been provided. `assets/CREDITS.md` lists the three CC0 StockSnap placeholder photos and the font licence.

## Product Principles

- Honest content: label sample material until real reporting exists.
- One clear reading path: headline and summary first, metadata second.
- Accessible by default: semantic structure, keyboard focus, AA contrast, responsive reflow.
- Restrained Fluent craft: ink masthead, neutral surfaces, one brand accent, photographic cards, purposeful elevation and spacing.

## Accessibility & Inclusion

WCAG 2.1 AA baseline. Light and dark colour schemes via `prefers-color-scheme`; verify text contrast, 320px reflow, visible keyboard focus, and reduced-motion handling.
