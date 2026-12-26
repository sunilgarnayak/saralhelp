/* Tax studio — FY 2026-27 old vs new regime, Form 16 helper, GST tools, salary & capital gains calculators.
   Rules loaded from R2 data/tax-fy-2026-27.v2.json. Source: wp/dash-tax.js. R2: media/site/dash-tax.vN.js.
   v12: all five PDFs unified on the shared SHCore chrome — computation sheet, pre-filing summary and
   CTC breakdown rebuilt on pdfOpen/pdfSection/pdfTable/pdfLine/pdfFoot; rent receipts and tax invoice
   keep their formal document layout and gain the uniform SaralHelp footer band (pdfFoot). PDF text uses
   "Rs " (₹ is not in jsPDF's WinAnsi set); receipt now prints true amount-in-words via numWords.
   v4: surcharge (10/15/25 both regimes, 37% >5cr old only) + surcharge marginal relief, age-based old-regime
   exemption slabs, KPI verdict strip + effective rate + take-home, CA computation-sheet PDF, Chart.js slab
   staircase + break-even deduction curve, advance-tax 234B/234C scheduler, hike what-if simulator,
   deduction-gap planner (income-tax sub), TDS refund reconciler + rent-receipt PDF generator (form-16 sub),
   visible FAQ + WebApplication/FAQPage JSON-LD (mirrors rendered text).
   Not built by design: pdfjs/papaparse document parsing (regex across issuer PDF formats risks silently
   wrong autofill on YMYL numbers), React/ECharts port. */
(function (root) {
  'use strict';
  root.SHDashboards = root.SHDashboards || {};
  var RULES_URL = 'https://saralhelp.com/media/site/data/tax-fy-2026-27.v2.json';
  var DEFAULT_SC_OLD = [{ over: 5000000, pct: 10 }, { over: 10000000, pct: 15 }, { over: 20000000, pct: 25 }, { over: 50000000, pct: 37 }];
  var DEFAULT_SC_NEW = [{ over: 5000000, pct: 10 }, { over: 10000000, pct: 15 }, { over: 20000000, pct: 25 }];
  var ICON_L = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>';
  var ICON_R = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>';

  var TAX_APPLE_CSS = `
[data-tax] {
  --ab-canvas: #F5F5F7; --ab-card: #FFFFFF; --ab-glass: #FFFFFF;
  --ab-border: rgba(0, 0, 0, 0.085); --ab-border-strong: rgba(0, 0, 0, 0.14);
  --ab-text: #1D1D1F; --ab-muted: #6E6E73;
  --ab-indigo: #0071E3; --ab-teal: #0071E3; --ab-amber: #B45309; --ab-rose: #C9252B; --ab-pos: #0B7A3E; --ab-neg: #C9252B;
  --ab-indigo-soft: rgba(0, 113, 227, 0.10); --ab-teal-soft: rgba(0, 113, 227, 0.10);
  --ab-amber-soft: rgba(180, 83, 9, 0.10); --ab-rose-soft: rgba(201, 37, 43, 0.10);
  --ab-ink-indigo: #0059B3; --ab-ink-teal: #0059B3; --ab-ink-amber: #8A4207; --ab-ink-rose: #9B1C22;
  --ab-sans: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", system-ui, sans-serif;
  --ab-serif: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", system-ui, sans-serif;
  --ab-mono: "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  --ab-shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.04), 0 10px 24px -16px rgba(0, 0, 0, 0.20);
  --ab-shadow-md: 0 1px 2px rgba(0, 0, 0, 0.04), 0 24px 60px -36px rgba(0, 0, 0, 0.22);
  --ab-shadow-glass: 0 1px 2px rgba(0, 0, 0, 0.04), 0 24px 60px -36px rgba(0, 0, 0, 0.22);
  --ab-radius: 16px; --ab-radius-lg: 24px;
  --ab-blur: none;
  --tx-inktile: #1D1D1F; --tx-inktile-fg: #FFFFFF;
  font-family: var(--ab-sans);
  color: var(--ab-text);
}
html[data-theme="dark"] [data-tax] {
  --ab-canvas: #000000; --ab-card: #1C1C1E; --ab-glass: #1C1C1E;
  --ab-border: rgba(255, 255, 255, 0.11); --ab-border-strong: rgba(255, 255, 255, 0.20);
  --ab-text: #F5F5F7; --ab-muted: #A1A1A6;
  --ab-indigo: #0A84FF; --ab-teal: #0A84FF; --ab-amber: #FF9F0A; --ab-rose: #FF453A; --ab-pos: #30D158; --ab-neg: #FF453A;
  --ab-indigo-soft: rgba(10, 132, 255, 0.18); --ab-teal-soft: rgba(10, 132, 255, 0.18);
  --ab-amber-soft: rgba(255, 159, 10, 0.16); --ab-rose-soft: rgba(255, 69, 58, 0.16);
  --ab-ink-indigo: #6CB6FF; --ab-ink-teal: #6CB6FF; --ab-ink-amber: #FFD60A; --ab-ink-rose: #FF6961;
  --tx-inktile: #F5F5F7; --tx-inktile-fg: #1D1D1F;
  --ab-shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.4), 0 10px 24px -16px rgba(0, 0, 0, 0.8);
  --ab-shadow-md: 0 1px 2px rgba(0, 0, 0, 0.4), 0 24px 60px -36px rgba(0, 0, 0, 0.9);
  --ab-shadow-glass: 0 1px 2px rgba(0, 0, 0, 0.4), 0 24px 60px -36px rgba(0, 0, 0, 0.9);
}
[data-tax] :focus-visible { outline: 2px solid var(--ab-indigo); outline-offset: 2px; }

/* header */
#bankingDash [data-tax] .ab-head { align-items: flex-end; gap: 12px 28px; margin: 4px 0 26px; padding-bottom: 20px; border-bottom: 1px solid var(--ab-border); }
#bankingDash [data-tax] .ab-head.is-center { align-items: center; justify-content: center; text-align: center; gap: 8px; margin: 6px 0 22px; }
#bankingDash [data-tax] .ab-kicker { display: inline-flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 600; letter-spacing: 0; color: var(--ab-indigo); margin-bottom: 10px; }
#bankingDash [data-tax] .ab-kicker::before { display: none; }
#bankingDash [data-tax] .ab-title { font-family: var(--ab-sans); font-size: clamp(32px, 4vw, 44px); font-weight: 600; line-height: 1.06; letter-spacing: -0.032em; color: var(--ab-text); text-wrap: balance; }
#bankingDash [data-tax] .ab-sub { margin-top: 10px; max-width: 64ch; color: var(--ab-muted); font-size: 15px; line-height: 1.55; }
#bankingDash [data-tax] .ab-badge { padding: 4px 10px; border-radius: 999px; background: transparent; border: 1px solid var(--ab-border); color: var(--ab-muted); font-size: 11.5px; font-weight: 600; }

/* pills & tabs */
#bankingDash [data-tax] .ab-pill { border-radius: 999px; border-color: var(--ab-border); color: var(--ab-muted); background: var(--ab-card); min-height: 34px; font-size: 12.5px; font-weight: 600; }
#bankingDash [data-tax] .ab-pill:hover { color: var(--ab-text); border-color: var(--ab-border-strong); }
#bankingDash [data-tax] .ab-pill.active, #bankingDash [data-tax] .ab-pill.is-active, #bankingDash [data-tax] .ab-pill[aria-pressed="true"] { background: var(--tx-inktile); border-color: var(--tx-inktile); color: var(--tx-inktile-fg); }

/* cards / surfaces */
#bankingDash [data-tax] .ab-card, #bankingDash [data-tax] .f16-card {
  border-radius: 24px; border: 1px solid var(--ab-border); background: var(--ab-card);
  box-shadow: var(--ab-shadow-sm); -webkit-backdrop-filter: none; backdrop-filter: none;
}
#bankingDash [data-tax] .f16-card { padding: 22px; gap: 14px; }
#bankingDash [data-tax] #txBody .ab-card { border-radius: 24px; background: var(--ab-card); padding: 22px; box-shadow: var(--ab-shadow-sm); -webkit-backdrop-filter: none; backdrop-filter: none; }
#bankingDash [data-tax] #txBody .ab-card .ab-card, #bankingDash [data-tax] .f16-card .ab-card { background: var(--ab-canvas); box-shadow: none; border-radius: 16px; }
#bankingDash [data-tax] .ab-card-title { font-family: var(--ab-sans); font-size: 17px; font-weight: 600; letter-spacing: -0.015em; color: var(--ab-text); }
#bankingDash [data-tax] .ab-card-note, #bankingDash [data-tax] .ab-small { font-size: 12.5px; line-height: 1.5; color: var(--ab-muted); }
#bankingDash [data-tax] .ab-section { margin-top: 34px; }

/* KPIs */
#bankingDash [data-tax] .ab-kpi { padding: 20px 20px 18px; border-radius: 20px; background: var(--ab-card); border: 1px solid var(--ab-border); box-shadow: var(--ab-shadow-sm); }
#bankingDash [data-tax] .ab-kpi::before { display: none; }
#bankingDash [data-tax] .ab-kpi-k { font-size: 12px; font-weight: 600; color: var(--ab-muted); }
#bankingDash [data-tax] .ab-kpi-k::before { background: var(--ab-indigo); }
#bankingDash [data-tax] .ab-kpi-v { font-family: var(--ab-sans); font-size: clamp(24px, 2.6vw, 34px); font-weight: 600; letter-spacing: -0.035em; line-height: 1.08; color: var(--ab-text); font-variant-numeric: tabular-nums; }
#bankingDash [data-tax] #txBody .ab-kpi-v { font-size: 19px; }
#bankingDash [data-tax] .ab-kpi[data-accent="teal"] { background: var(--ab-indigo); border-color: var(--ab-indigo); }
#bankingDash [data-tax] .ab-kpi[data-accent="teal"] .ab-kpi-v, #bankingDash [data-tax] .ab-kpi[data-accent="teal"] .ab-kpi-k, #bankingDash [data-tax] .ab-kpi[data-accent="teal"] .ab-kpi-sub { color: #FFFFFF; }
#bankingDash [data-tax] .ab-kpi[data-accent="amber"] { background: var(--tx-inktile); border-color: var(--tx-inktile); }
#bankingDash [data-tax] .ab-kpi[data-accent="amber"] .ab-kpi-v, #bankingDash [data-tax] .ab-kpi[data-accent="amber"] .ab-kpi-k, #bankingDash [data-tax] .ab-kpi[data-accent="amber"] .ab-kpi-sub { color: var(--tx-inktile-fg); }

/* forms & buttons */
#bankingDash [data-tax] .ab-field label { font-size: 12.5px; font-weight: 500; color: var(--ab-muted); }
#bankingDash [data-tax] .ab-input, #bankingDash [data-tax] .ab-select, #bankingDash [data-tax] .ab-input-group { border-radius: 12px; }
#bankingDash [data-tax] .ab-input { background: var(--ab-card); color: var(--ab-text); border: 1px solid var(--ab-border); font-family: var(--ab-sans); }
#bankingDash [data-tax] .ab-input:focus { border-color: var(--ab-indigo); box-shadow: 0 0 0 3px color-mix(in srgb, var(--ab-indigo) 20%, transparent); outline: 0; }
#bankingDash [data-tax] .ab-btn { border-radius: 999px; border-color: var(--ab-border); background: var(--ab-card); color: var(--ab-text); font-weight: 600; font-size: 13px; }
#bankingDash [data-tax] .ab-btn:hover { border-color: var(--ab-border-strong); color: var(--ab-text); }
#bankingDash [data-tax] .ab-btn-primary { background: var(--ab-indigo); border-color: var(--ab-indigo); color: #fff; }
#bankingDash [data-tax] .ab-btn-primary:hover { background: var(--ab-ink-indigo); border-color: var(--ab-ink-indigo); color: #fff; }

/* tables */
#bankingDash [data-tax] .ab-table th { background: transparent; color: var(--ab-muted); font-size: 11px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; border-bottom: 1px solid var(--ab-border); }
#bankingDash [data-tax] .ab-table th, #bankingDash [data-tax] .ab-table td { border-bottom-color: var(--ab-border); padding-top: 11px; padding-bottom: 11px; }
#bankingDash [data-tax] .ab-table tbody tr:hover td { background: color-mix(in srgb, var(--ab-indigo) 5%, transparent); }
#bankingDash [data-tax] .ab-table td:last-child, #bankingDash [data-tax] .ab-table th:last-child { font-variant-numeric: tabular-nums; }
#bankingDash [data-tax] .ab-verdict { padding: 14px 16px; border-radius: 16px; color: var(--ab-text); border-left-width: 3px; border-left-style: solid; }
#bankingDash [data-tax] .ab-alert { border-radius: 14px; font-size: 12.5px; line-height: 1.5; }
#bankingDash [data-tax] .ab-disclaimer, #bankingDash [data-tax] .ab-note { color: var(--ab-muted); font-size: 12px; line-height: 1.55; }

/* Form 16 workspace - Apple/Google segmented + cards */
#bankingDash [data-tax] .f16-topbar { margin: 0 0 20px; }
#bankingDash [data-tax] .f16-tabs { display: inline-flex; gap: 2px; padding: 3px; border: 0; border-radius: 14px; background: #E9E9ED; box-shadow: none; }
html[data-theme="dark"] #bankingDash [data-tax] .f16-tabs { background: #2C2C2E; }
#bankingDash [data-tax] .f16-tab { appearance: none; border: 0; border-radius: 11px; background: transparent; color: var(--ab-muted); font-family: var(--ab-sans); font-size: 13px; font-weight: 600; padding: 7px 15px; min-height: 36px; cursor: pointer; transition: background-color .18s ease, color .18s ease, box-shadow .18s ease; }
#bankingDash [data-tax] .f16-tab:hover { color: var(--ab-text); }
#bankingDash [data-tax] .f16-tab[aria-selected="true"] { background: var(--ab-card); border: 0; color: var(--ab-text); box-shadow: 0 1px 2px rgba(0, 0, 0, .10), 0 2px 8px -2px rgba(0, 0, 0, .12); }
html[data-theme="dark"] #bankingDash [data-tax] .f16-tab[aria-selected="true"] { background: #636366; color: #FFFFFF; }
#bankingDash [data-tax] .f16-hero { justify-content: flex-start; border: 1px solid rgba(255, 255, 255, .08); background: #1D1D1F; color: #F5F5F7; box-shadow: var(--ab-shadow-sm); }
html[data-theme="dark"] #bankingDash [data-tax] .f16-hero { background: #1C1C1E; }
#bankingDash [data-tax] .f16-hero-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
#bankingDash [data-tax] .f16-hero-badge { display: inline-flex; align-items: center; padding: 4px 11px; border-radius: 999px; background: rgba(255, 255, 255, .12); color: #FFFFFF; font-size: 11px; font-weight: 600; letter-spacing: 0; text-transform: none; }
#bankingDash [data-tax] .f16-hero-badge.is-refund { color: #30D158; }
#bankingDash [data-tax] .f16-hero-badge.is-due { color: #FF6961; }
#bankingDash [data-tax] .f16-hero-win { font-size: 12.5px; font-weight: 500; color: rgba(255, 255, 255, .72); }
#bankingDash [data-tax] .f16-hero-amt { font-family: var(--ab-sans); font-size: clamp(34px, 3.8vw, 52px); font-weight: 600; line-height: 1.02; letter-spacing: -0.04em; color: #FFFFFF; font-variant-numeric: tabular-nums; }
#bankingDash [data-tax] .f16-hero-sub { font-size: 13.5px; line-height: 1.55; color: rgba(255, 255, 255, .72); }
#bankingDash [data-tax] .f16-hero-foot { display: flex; margin-top: auto; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding-top: 16px; border-top: 1px solid rgba(255, 255, 255, .14); }
#bankingDash [data-tax] .f16-hero-k { display: block; font-size: 11px; letter-spacing: 0; text-transform: none; color: rgba(255, 255, 255, .55); }
#bankingDash [data-tax] .f16-hero-save { font-size: 18px; font-weight: 600; color: #30D158; font-variant-numeric: tabular-nums; }
#bankingDash [data-tax] .f16-hero-btn { appearance: none; border: 0; border-radius: 999px; background: #FFFFFF; color: #1D1D1F; font-family: var(--ab-sans); font-size: 12.5px; font-weight: 600; padding: 10px 16px; min-height: 38px; cursor: pointer; transition: background-color .18s ease; }
#bankingDash [data-tax] .f16-hero-btn:hover { background: #E8E8ED; }
#bankingDash [data-tax] .f16-stat { padding: 13px 15px; border: 1px solid var(--ab-border); border-radius: 16px; background: var(--ab-canvas); }
#bankingDash [data-tax] .f16-stat-k { font-size: 11.5px; font-weight: 500; color: var(--ab-muted); }
#bankingDash [data-tax] .f16-stat-v { margin-top: 4px; font-size: 22px; font-weight: 600; letter-spacing: -0.02em; color: var(--ab-text); font-variant-numeric: tabular-nums; }
#bankingDash [data-tax] .f16-stat-s { font-size: 11.5px; color: var(--ab-muted); }
#bankingDash [data-tax] .f16-stat--indigo { border-color: transparent; background: var(--ab-indigo-soft); }
#bankingDash [data-tax] .f16-stat--indigo .f16-stat-k, #bankingDash [data-tax] .f16-stat--indigo .f16-stat-v { color: var(--ab-ink-indigo); }
#bankingDash [data-tax] .f16-where { display: grid; gap: 10px; margin: 0; padding: 0; list-style: none; }
#bankingDash [data-tax] .f16-where li { display: grid; gap: 1px; padding-left: 12px; border-left: 2px solid var(--ab-border-strong); }
#bankingDash [data-tax] .f16-where b { font-size: 12.5px; font-weight: 600; color: var(--ab-text); }
#bankingDash [data-tax] .f16-where span { font-size: 12px; line-height: 1.5; color: var(--ab-muted); }
#bankingDash [data-tax] .f16-verdict { padding: 12px 14px; border: 1px solid color-mix(in srgb, var(--ab-pos) 24%, transparent); border-radius: 14px; background: color-mix(in srgb, var(--ab-pos) 8%, transparent); font-size: 13px; font-weight: 600; color: var(--ab-text); }

/* Form 16 upload & analysis */
#bankingDash [data-tax] .tx-up { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr); gap: 18px; align-items: start; }
#bankingDash [data-tax] .tx-up-drop { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; padding: 26px 20px; text-align: center; border: 1.5px dashed var(--ab-border-strong); border-radius: 18px; background: var(--ab-canvas); cursor: pointer; transition: border-color .18s ease, background-color .18s ease; }
#bankingDash [data-tax] .tx-up-drop:hover, #bankingDash [data-tax] .tx-up-drop.is-over { border-color: var(--ab-indigo); background: color-mix(in srgb, var(--ab-indigo) 5%, var(--ab-canvas)); }
#bankingDash [data-tax] .tx-up-drop input[type="file"] { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
#bankingDash [data-tax] .tx-up-ic { display: inline-flex; align-items: center; justify-content: center; width: 42px; height: 42px; border-radius: 12px; background: var(--ab-indigo); color: #fff; }
#bankingDash [data-tax] .tx-up-t { font-size: 14.5px; font-weight: 600; color: var(--ab-text); }
#bankingDash [data-tax] .tx-up-s { font-size: 12px; color: var(--ab-muted); line-height: 1.5; max-width: 42ch; }
#bankingDash [data-tax] .tx-up-priv { display: inline-flex; align-items: center; gap: 6px; font-size: 11.5px; color: var(--ab-muted); margin-top: 10px; }
#bankingDash [data-tax] .tx-up-priv i { width: 6px; height: 6px; border-radius: 50%; background: var(--ab-pos); }
#bankingDash [data-tax] .tx-up-out { display: grid; gap: 10px; min-height: 84px; align-content: start; }
#bankingDash [data-tax] .tx-up-msg { font-size: 12.5px; line-height: 1.55; color: var(--ab-muted); }
#bankingDash [data-tax] .tx-up-msg.is-err { color: var(--ab-neg); }
#bankingDash [data-tax] .tx-up-file { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 11px 14px; border: 1px solid var(--ab-border); border-radius: 14px; background: var(--ab-canvas); font-size: 12.5px; color: var(--ab-text); }
#bankingDash [data-tax] .tx-up-file b { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#bankingDash [data-tax] .tx-up-file span { flex: none; color: var(--ab-muted); font-variant-numeric: tabular-nums; }
#bankingDash [data-tax] .tx-up-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
#bankingDash [data-tax] .tx-up-kv { padding: 12px 14px; border: 1px solid var(--ab-border); border-radius: 14px; background: var(--ab-card); }
#bankingDash [data-tax] .tx-up-kv span { display: block; font-size: 11.5px; color: var(--ab-muted); }
#bankingDash [data-tax] .tx-up-kv b { display: block; margin-top: 3px; font-size: 16px; font-weight: 600; color: var(--ab-text); font-variant-numeric: tabular-nums; }
#bankingDash [data-tax] .tx-up-note { font-size: 12px; line-height: 1.55; color: var(--ab-muted); }
#bankingDash [data-tax] .tx-up-flags { margin: 0; padding: 0; list-style: none; display: grid; gap: 6px; }
#bankingDash [data-tax] .tx-up-flags li { display: flex; gap: 8px; font-size: 12px; line-height: 1.5; color: var(--ab-text); }
#bankingDash [data-tax] .tx-up-flags li::before { content: ""; flex: none; width: 6px; height: 6px; margin-top: 6px; border-radius: 50%; background: var(--ab-indigo); }
#bankingDash [data-tax] .tx-up-flags li.is-warn::before { background: var(--ab-amber); }
#bankingDash [data-tax] .tx-up-actions { display: flex; flex-wrap: wrap; gap: 8px; }

@media (max-width: 900px) {
  #bankingDash [data-tax] .tx-up { grid-template-columns: 1fr; }
}
@media (max-width: 560px) {
  #bankingDash [data-tax] .ab-title { font-size: 30px; }
  #bankingDash [data-tax] .tx-up-grid { grid-template-columns: 1fr; }
  #bankingDash [data-tax] .ab-kpi-v { font-size: 26px; }
}

/* ----- v2 premium layer: grouped canvas, Apple controls, step cards ----- */
[data-tax] { background: var(--ab-canvas); border-radius: 28px; padding: 30px 30px 40px; }
#bankingDash [data-tax] .ab-title { font-size: clamp(34px, 4.2vw, 48px); line-height: 1.03; letter-spacing: -0.036em; }
#bankingDash [data-tax] .ab-kicker { font-size: 12.5px; margin-bottom: 12px; }
#bankingDash [data-tax] .ab-sub { font-size: 15.5px; line-height: 1.5; margin-top: 12px; }
#bankingDash [data-tax] .ab-head { margin: 0 0 30px; padding-bottom: 24px; }
#bankingDash [data-tax] .ab-card, #bankingDash [data-tax] .f16-card { padding: 24px; border-radius: 26px; box-shadow: 0 1px 2px rgba(0, 0, 0, .04), 0 16px 36px -26px rgba(0, 0, 0, .24); }
#bankingDash [data-tax] .ab-card-title { font-size: 18px; letter-spacing: -0.022em; }
#bankingDash [data-tax] .ab-field { display: flex; flex-direction: column; justify-content: flex-end; min-width: 0; }
#bankingDash [data-tax] .ab-field label { display: flex; align-items: center; gap: 6px; margin-bottom: 6px; font-size: 12.5px; font-weight: 600; color: var(--ab-text); line-height: 1.35; }
#bankingDash [data-tax] .ab-field label .ab-tip { display: inline-flex; align-items: center; gap: 5px; }
#bankingDash [data-tax] .ab-info { display: inline-flex; align-items: center; justify-content: center; width: 14px; height: 14px; border-radius: 50%; background: var(--ab-canvas); border: 1px solid var(--ab-border); color: var(--ab-muted); font-style: normal; font-size: 9px; font-weight: 700; flex: none; }
#bankingDash [data-tax] .ab-input-group { min-height: 46px; border-radius: 14px; border: 1px solid transparent; background: var(--ab-canvas); transition: background-color .15s ease, border-color .15s ease, box-shadow .15s ease; overflow: hidden; }
#bankingDash [data-tax] .ab-input-group:focus-within { background: var(--ab-card); border-color: var(--ab-indigo); box-shadow: 0 0 0 4px color-mix(in srgb, var(--ab-indigo) 16%, transparent); }
#bankingDash [data-tax] .ab-input-group .ab-input { border: 0; box-shadow: none; background: transparent; min-height: 44px; padding: 0 14px; font-size: 15px; font-weight: 500; color: var(--ab-text); font-variant-numeric: tabular-nums; }
#bankingDash [data-tax] .ab-input-group .ab-input:focus { border: 0; box-shadow: none; }
#bankingDash [data-tax] .ab-input-group .ab-prefix, #bankingDash [data-tax] .ab-input-group .ab-suffix { color: var(--ab-muted); font-size: 13px; padding: 0 12px; background: transparent; }
#bankingDash [data-tax] .ab-input:not(.ab-input-group .ab-input), #bankingDash [data-tax] .ab-select { min-height: 46px; border-radius: 14px; border: 1px solid transparent; background: var(--ab-canvas); padding: 0 14px; font-size: 14.5px; font-weight: 500; color: var(--ab-text); }
#bankingDash [data-tax] .ab-input:not(.ab-input-group .ab-input):focus, #bankingDash [data-tax] .ab-select:focus { background: var(--ab-card); border-color: var(--ab-indigo); box-shadow: 0 0 0 4px color-mix(in srgb, var(--ab-indigo) 16%, transparent); outline: 0; }
#bankingDash [data-tax] .ab-compare-toggle { display: inline-flex; align-items: center; gap: 9px; min-height: 40px; padding: 8px 13px; border-radius: 13px; background: var(--ab-card); border: 1px solid var(--ab-border); font-size: 13px; font-weight: 500; color: var(--ab-text); cursor: pointer; transition: border-color .15s ease, background-color .15s ease; }
#bankingDash [data-tax] #txBody .ab-compare-toggle { background: var(--ab-canvas); border-color: transparent; }
#bankingDash [data-tax] .ab-compare-toggle:hover { border-color: var(--ab-border-strong); }
#bankingDash [data-tax] .ab-compare-toggle:has(input:checked) { background: color-mix(in srgb, var(--ab-indigo) 10%, var(--ab-card)); border-color: color-mix(in srgb, var(--ab-indigo) 45%, transparent); color: var(--ab-text); }
#bankingDash [data-tax] .ab-compare-toggle input { width: 16px; height: 16px; margin: 0; accent-color: var(--ab-indigo); flex: none; }
#bankingDash [data-tax] #f16Checklist .ab-compare-toggle { width: 100%; align-items: flex-start; padding: 12px 14px; border-radius: 14px; background: var(--ab-canvas); border-color: transparent; font-size: 13px; line-height: 1.45; }
#bankingDash [data-tax] #f16Checklist .ab-compare-toggle:has(input:checked) { background: color-mix(in srgb, var(--ab-indigo) 8%, var(--ab-card)); }
#bankingDash [data-tax] #f16Checklist .ab-compare-toggle input { margin-top: 2px; }
#bankingDash [data-tax] .ab-pill { background: var(--ab-card); border: 1px solid transparent; box-shadow: 0 1px 1px rgba(0, 0, 0, .04); color: var(--ab-text); }
html[data-theme="dark"] #bankingDash [data-tax] .ab-pill { background: var(--ab-card); }
#bankingDash [data-tax] .ab-pill:hover { border-color: var(--ab-border-strong); }
#bankingDash [data-tax] .ab-pill.active, #bankingDash [data-tax] .ab-pill.is-active, #bankingDash [data-tax] .ab-pill[aria-pressed="true"] { background: var(--tx-inktile); color: var(--tx-inktile-fg); box-shadow: none; }
#bankingDash [data-tax] .f16-where { counter-reset: f16w; gap: 13px; }
#bankingDash [data-tax] .f16-where li { counter-increment: f16w; position: relative; padding-left: 40px; border-left: 0; min-height: 32px; }
#bankingDash [data-tax] .f16-where li::before { content: counter(f16w); position: absolute; left: 0; top: 0; width: 28px; height: 28px; border-radius: 50%; background: var(--ab-canvas); border: 1px solid var(--ab-border); display: flex; align-items: center; justify-content: center; font-size: 11.5px; font-weight: 600; color: var(--ab-muted); }
#bankingDash [data-tax] .f16-where b { font-size: 13.5px; }
#bankingDash [data-tax] .f16-where span { font-size: 12.5px; line-height: 1.5; }
#bankingDash [data-tax] .f16-stat { padding: 14px 16px; border-radius: 18px; border-color: transparent; background: var(--ab-canvas); }
#bankingDash [data-tax] .f16-stat-k { font-size: 12px; font-weight: 600; }
#bankingDash [data-tax] .f16-stat-v { font-size: 24px; letter-spacing: -0.03em; margin-top: 5px; }
#bankingDash [data-tax] .f16-stat-s { margin-top: 2px; font-size: 12px; }
#bankingDash [data-tax] .f16-verdict { border-radius: 16px; padding: 14px 16px; }
#bankingDash [data-tax] .f16-step { display: flex; flex-direction: column; gap: 8px; padding: 20px !important; border-radius: 20px !important; background: var(--ab-card) !important; border: 1px solid var(--ab-border) !important; box-shadow: 0 1px 2px rgba(0, 0, 0, .04), 0 12px 26px -20px rgba(0, 0, 0, .22) !important; }
#bankingDash [data-tax] .f16-step-n { display: inline-flex; align-items: center; justify-content: center; width: 30px; height: 30px; border-radius: 50%; background: var(--ab-indigo); color: #fff; font-size: 12.5px; font-weight: 600; margin-bottom: 4px; }
#bankingDash [data-tax] .f16-step-t { font-size: 15.5px; font-weight: 600; letter-spacing: -0.015em; color: var(--ab-text); line-height: 1.3; }
#bankingDash [data-tax] .f16-step-d { flex: 1; font-size: 12.5px; line-height: 1.55; color: var(--ab-muted); }
#bankingDash [data-tax] .f16-step-l { display: inline-flex; align-items: center; gap: 5px; margin-top: 6px; color: var(--ab-indigo); font-size: 13px; font-weight: 600; text-decoration: none; }
#bankingDash [data-tax] .f16-step-l:hover { text-decoration: underline; text-underline-offset: 3px; }
#bankingDash [data-tax] #f16Ring { width: 56px !important; height: 56px !important; flex: 0 0 56px !important; font-size: 12px !important; }
#bankingDash [data-tax] a { color: var(--ab-indigo); }
#bankingDash [data-tax] .ab-alert { border-radius: 16px; }
#bankingDash [data-tax] .ab-disclaimer, #bankingDash [data-tax] .ab-note { font-size: 12px; line-height: 1.6; }
@media (max-width: 720px) {
  [data-tax] { padding: 18px 14px 26px; border-radius: 22px; }
  #bankingDash [data-tax] .ab-head { padding-bottom: 18px; margin-bottom: 20px; }
  #bankingDash [data-tax] .ab-card, #bankingDash [data-tax] .f16-card { padding: 18px; border-radius: 22px; }
  #bankingDash [data-tax] .ab-title { font-size: 32px; }
}
`;

  function mount(el, ctx) {
    var C = root.SHCore; var esc = C.esc;
    el.setAttribute('data-tax', '');
    if (!document.getElementById('txAppleCss')) { var _ts = document.createElement('style'); _ts.id = 'txAppleCss'; _ts.textContent = TAX_APPLE_CSS; document.head.appendChild(_ts); }
    var rules = null, loadP = null, activeSub = 'income-tax', charts = {};
    el.innerHTML = '<div class="ab-head"><div><p class="ab-kicker">Tax · FY 2026-27 (AY 2027-28)</p><h2 class="ab-title" id="txTitle">Income Tax</h2><p class="ab-sub" id="txSub">Compare the old and new regimes with slab-wise tax, rebate and cess.</p></div><span class="ab-badge ab-badge-amber">Indicative calculator · verify before filing</span></div><div id="txBody"><div class="ab-card" aria-busy="true"><div class="ab-skel" style="height:140px"></div></div></div>';
    var $ = function (s) { return el.querySelector(s); };
    function ensure() {
      if (rules) return Promise.resolve(rules);
      if (loadP) return loadP;
      loadP = C.fetchJSON(RULES_URL).then(function (j) { rules = j; return j; }).catch(function (e) { loadP = null; throw e; });
      return loadP;
    }
    function money(n, d) { return isFinite(n) ? '₹' + Math.round(n).toLocaleString('en-IN') : '—'; }
    function rmoney(n) { return String(money(n)).replace('₹', 'Rs '); } // PDF text: ₹ is not in jsPDF's WinAnsi set
    function pct(n, d) { return isFinite(n) ? Number(n).toFixed(d == null ? 1 : d) + '%' : '—'; }
    function slabTax(income, slabs) {
      var tax = 0, prev = 0, rows = [];
      income = Math.max(0, income);
      for (var i = 0; i < slabs.length; i++) {
        var s = slabs[i], top = s.up_to == null ? income : Math.min(income, s.up_to);
        var amt = Math.max(0, top - prev);
        tax += amt * s.rate_pct / 100;
        rows.push({ band: s.up_to == null ? 'Above ₹' + (prev / 100000) + ' lakh' : '₹' + (prev / 100000) + '–' + (s.up_to / 100000) + ' lakh', rate: s.rate_pct, amount: amt, tax: amt * s.rate_pct / 100, from: prev, to: s.up_to });
        prev = s.up_to == null ? income : s.up_to;
        if (s.up_to != null && income <= s.up_to) break;
      }
      return { tax: tax, rows: rows.filter(function (r) { return r.amount > 0 || r.rate === 0; }) };
    }
    function cumTax(x, slabs) { return slabTax(x, slabs).tax; }
    // Old-regime slabs vary by age only in the nil band: <60 ₹2.5L, 60-79 ₹3L, 80+ ₹5L.
    function agedSlabs(age) {
      var E = age >= 80 ? 500000 : (age >= 60 ? 300000 : 250000);
      var s = [];
      if (E < 500000) { s.push({ up_to: E, rate_pct: 0 }); s.push({ up_to: 500000, rate_pct: 5 }); }
      else s.push({ up_to: E, rate_pct: 0 });
      s.push({ up_to: 1000000, rate_pct: 20 });
      s.push({ up_to: null, rate_pct: 30 });
      return s;
    }
    function surchargeBands(regime) {
      var r = regime === 'new' ? rules.new_regime : rules.old_regime;
      return r.surcharge || (regime === 'new' ? DEFAULT_SC_NEW : DEFAULT_SC_OLD);
    }
    function baseLiab(r, slabs, taxable) {
      var t = slabTax(taxable, slabs), tax = t.tax, rebate = 0;
      var rb = r.rebate_87a;
      if (taxable <= rb.max_taxable_income) rebate = Math.min(tax, rb.max_rebate);
      else if (rb.marginal_relief && taxable > rb.max_taxable_income && tax > taxable - rb.max_taxable_income) rebate = tax - (taxable - rb.max_taxable_income);
      var after = Math.max(0, tax - rebate);
      return { t: t, rebate: rebate, afterRebate: after };
    }
    function taxRegime(regime, taxable, age) {
      var r = regime === 'new' ? rules.new_regime : rules.old_regime;
      var slabs = regime === 'old' ? agedSlabs(age || 0) : r.slabs;
      var base = baseLiab(r, slabs, taxable);
      var sc = 0, scPct = 0, scRelief = 0, scThr = null;
      var bands = surchargeBands(regime);
      for (var i = bands.length - 1; i >= 0; i--) { if (taxable > bands[i].over) { scPct = bands[i].pct; scThr = bands[i].over; break; } }
      if (scPct > 0) {
        sc = base.afterRebate * scPct / 100;
        // Surcharge marginal relief: total tax + surcharge + cess can't exceed liability at the threshold plus the excess income.
        var thr = baseLiab(r, slabs, scThr);
        var cap = thr.afterRebate + (thr.afterRebate * r.cess_pct / 100) + (taxable - scThr);
        var cessF = 1 + r.cess_pct / 100;
        if ((base.afterRebate + sc) * cessF > cap) scRelief = base.afterRebate + sc - cap / cessF;
        if (scRelief > 0) sc = Math.max(0, sc - scRelief); else scRelief = 0;
      }
      var cess = (base.afterRebate + sc) * r.cess_pct / 100;
      return { slabTax: base.t.tax, rebate: base.rebate, surcharge: sc, surchargePct: scPct, surchargeRelief: scRelief, surchargeThreshold: scThr, taxable: taxable, cess: cess, total: base.afterRebate + sc + cess, rows: base.t.rows, std: r.standard_deduction };
    }
    function inputsToTaxable(v) {
      var gross = Math.max(0, v.grossSalary || 0), other = Math.max(0, v.otherIncome || 0);
      var basic = Math.max(0, v.basic || 0), hraRec = Math.max(0, v.hraRec || 0), rent = Math.max(0, v.rent || 0);
      var hraEx = 0;
      if (rent > 0 && hraRec > 0 && basic > 0) hraEx = Math.max(0, Math.min(hraRec, rent - 0.1 * basic, (v.metro ? 0.5 : 0.4) * basic));
      var caps = rules.old_regime.deduction_caps;
      var c80 = Math.min(caps['80C'], Math.max(0, v.c80 || 0)), d80 = Math.min(caps['80D'], Math.max(0, v.d80 || 0)), nps = Math.min(caps['80CCD1B'], Math.max(0, v.nps || 0)), home = Math.min(caps.home_loan_interest, Math.max(0, v.home || 0));
      var oldTaxable = Math.max(0, gross - rules.old_regime.standard_deduction + other - hraEx - c80 - d80 - nps - home);
      var newTaxable = Math.max(0, gross - rules.new_regime.standard_deduction + other);
      return { oldTaxable: oldTaxable, newTaxable: newTaxable, hraEx: hraEx, deductionsUsed: c80 + d80 + nps + home + hraEx };
    }

    function withRules(cb) {
      var b = $('#txBody');
      b.innerHTML = '<div class="ab-card" aria-busy="true"><div class="ab-skel" style="height:120px"></div></div>';
      ensure().then(function () { cb(); }).catch(function (e) { b.innerHTML = '<div class="ab-alert ab-alert-rose" role="alert"><span>Tax rules could not be loaded (' + esc(e.message || 'network') + ').</span></div>'; });
    }

    function themeColors() {
      var cs = getComputedStyle(el);
      function v(n, fb) { return cs.getPropertyValue(n).trim() || fb; }
      return { text: v('--ab-text', '#1D1D1F'), muted: v('--ab-muted', '#6E6E73'), grid: v('--ab-border', 'rgba(0,0,0,.085)'), indigo: v('--ab-indigo', '#0071E3'), amber: '#8E8E93', teal: v('--ab-teal', '#0071E3'), rose: v('--ab-rose', '#C9252B') };
    }
    function killChart(id) { if (charts[id]) { charts[id].destroy(); delete charts[id]; } }

    // ---- Income Tax ----
    var FAQ_QA = [
      { q: 'How much tax does a salaried person pay on ₹12.75 lakh in FY 2026-27?',
        a: 'Zero, in the new regime. Slab-wise tax on ₹12 lakh taxable income (₹12,75,000 salary minus the ₹75,000 standard deduction) is ₹60,000, and the Section 87A rebate is exactly ₹60,000 for resident individuals with taxable income up to ₹12 lakh — so the net tax is nil, before the 4% health and education cess. Just above ₹12 lakh taxable income, marginal relief keeps the total tax below the excess over ₹12 lakh, so the jump at the threshold is gradual, not a cliff.' },
      { q: 'What are the new-regime slabs for FY 2026-27?',
        a: 'For all ages: nil up to ₹4 lakh; 5% from ₹4–8 lakh; 10% from ₹8–12 lakh; 15% from ₹12–16 lakh; 20% from ₹16–20 lakh; 25% from ₹20–24 lakh; and 30% above ₹24 lakh. The new regime allows the ₹75,000 standard deduction and employer NPS under 80CCD(2), but not 80C, 80D, HRA or home-loan interest.' },
      { q: 'How does surcharge and its marginal relief work above ₹50 lakh?',
        a: 'Surcharge is levied on income tax: 10% above ₹50 lakh, 15% above ₹1 crore and 25% above ₹2 crore. The old regime adds 37% above ₹5 crore; the new regime caps surcharge at 25% at every income level. Marginal relief applies at each threshold: for income just above a limit, the surcharge payable cannot exceed the income earned beyond that limit, so there is never a spike that costs more than the raise.' },
      { q: 'When is advance tax mandatory, and what happens if I miss an instalment?',
        a: 'If your net tax after TDS is ₹10,000 or more for the year, you must pay advance tax in instalments: 15% by 15 June, 45% by 15 September, 75% by 15 December and 100% by 15 March. A shortfall at the first three instalments attracts 1% simple interest per month for 3 months on each shortfall, and a shortfall at the March instalment attracts 1% per month for 1 month. If less than 90% of the assessed tax is paid by 31 March, Section 234B adds 1% interest per month from April until payment.' },
      { q: 'Why do old-regime exemption limits change with age, and who should still use the old regime?',
        a: 'In the old regime the basic exemption is ₹2.5 lakh under 60, ₹3 lakh for senior citizens (60–79) and ₹5 lakh for very senior citizens (80+), with the ₹12,500 rebate up to ₹5 lakh taxable income unchanged. The old regime still wins when your real deductions — 80C, 80D, NPS 80CCD(1B), HRA, home-loan interest — exceed roughly ₹4.25 lakh, because the new regime allows none of them; at lower deduction levels the new-regime slabs are almost always cheaper.' }
    ];
    function txFaq(id, items, prefix, cats, catOf, label) {
      var host = document.getElementById(id); if (!host || !root.SHFaqGlass) return;
      host.classList.add('fqg-host');
      root.SHFaqGlass.mount(host, { prefix: prefix, items: items, cats: cats, catOf: catOf, aria: label || 'Tax FAQ categories', search: 'Search tax questions' });
    }
    function renderFaq() {
      txFaq('txFaq', FAQ_QA, 'tx', [{ id: 'c1', label: 'Slabs & rebate' }, { id: 'c2', label: 'Surcharge' }, { id: 'c3', label: 'Advance tax' }, { id: 'c4', label: 'Old vs new regime' }], ['c1', 'c1', 'c2', 'c3', 'c4'], 'Income tax FAQ categories');
    }
    function injectFaqCss() {
      if (document.getElementById('sh-tx-faq-css')) return;
      var s = document.createElement('style'); s.id = 'sh-tx-faq-css';
      s.textContent = '#bankingDash .ab-faq{display:grid;margin-top:8px}' +
        '#bankingDash .ab-faq-item{border-bottom:1px solid var(--ab-border)}' +
        '#bankingDash .ab-faq-item:first-child{border-top:1px solid var(--ab-border)}' +
        '#bankingDash .ab-faq-item summary{cursor:pointer;padding:12px 4px;padding-right:28px;font-weight:600;color:var(--ab-text);list-style:none;position:relative;font-size:14px}' +
        '#bankingDash .ab-faq-item summary::-webkit-details-marker{display:none}' +
        '#bankingDash .ab-faq-item summary::after{content:"+";position:absolute;right:4px;top:50%;transform:translateY(-50%);color:var(--ab-muted);font-weight:600}' +
        '#bankingDash .ab-faq-item[open] summary::after{content:"−"}' +
        '#bankingDash .ab-faq-item p{margin:0 0 12px;padding:0 4px;color:var(--ab-muted);font-size:13px;line-height:1.6}';
      document.head.appendChild(s);
    }
    function injectSchema() {
      if (document.getElementById('sh-tx-jsonld')) return;
      var graph = [
        { '@type': 'WebApplication', name: 'Income Tax Optimizer FY 2026-27 — SaralHelp', url: 'https://saralhelp.com/finance/#tax/income-tax',
          applicationCategory: 'FinanceApplication', operatingSystem: 'Web', isAccessibleForFree: true,
          offers: { '@type': 'Offer', price: 0, priceCurrency: 'INR' },
          description: 'Old vs new tax regime comparison for FY 2026-27 (AY 2027-28) with slab-wise tax, Section 87A rebate and marginal relief, surcharge with marginal relief, 4% cess, advance-tax instalments with 234B/234C interest, deduction gap planning, a hike simulator, rent-receipt and computation-sheet PDFs. Runs entirely in the browser.' },
        { '@type': 'FAQPage', mainEntity: FAQ_QA.map(function (x) { return { '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } }; }) }
      ];
      var s = document.createElement('script');
      s.id = 'sh-tx-jsonld'; s.type = 'application/ld+json';
      s.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
      document.head.appendChild(s);
    }

    function renderIncomeTax() {
      var b = $('#txBody');
      b.innerHTML = '<div class="f16-grid">' +
        '<div class="f16-card f16-hero f16-c4"><div class="f16-hero-top"><span class="f16-hero-badge" id="txHeroBadge">Winner</span><span class="f16-hero-win" id="txHeroWin"></span></div>' +
          '<div class="f16-hero-amt" id="txHeroAmt">—</div><p class="f16-hero-sub" id="txHeroSub"></p>' +
          '<div class="f16-hero-foot"><div><span class="f16-hero-k">Regime savings</span><span class="f16-hero-save" id="txHeroSave">—</span></div>' +
          '<button class="f16-hero-btn" type="button" id="txCompPdf">Download CA computation sheet (PDF)</button></div></div>' +
        '<div class="f16-card f16-c5"><div><h3 class="ab-card-title">Your income &amp; deductions</h3><span class="ab-card-note">Old-regime slabs move with age; the new regime uses the FY 2026-27 slab set.</span></div>' +
          '<div class="ab-tool-grid" style="margin-top:2px">' +
          '<div class="ab-field"><label for="txGross">Annual gross salary / income (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="txGross" type="number" min="0" step="10000" value="1500000"></div></div>' +
          '<div class="ab-field"><label for="txOther">Other income (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="txOther" type="number" min="0" step="5000" value="0"></div></div>' +
          '<div class="ab-field"><label for="txDed">Deductions eligible in old regime (80C, 80D, NPS, HRA, home loan) (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="txDed" type="number" min="0" step="10000" value="150000"></div></div>' +
          '<div class="ab-field"><label for="txAge">Age band (old regime exemption)</label><select class="ab-select" id="txAge"><option value="0">Below 60</option><option value="60">Senior citizen (60-79)</option><option value="80">Very senior (80+)</option></select></div></div></div>' +
        '<div class="f16-card f16-c3"><div class="ab-between"><h3 class="ab-card-title">This year</h3><span class="ab-badge ab-badge-teal">Live</span></div><div id="txKpis" class="f16-stats"></div></div>' +
        '<div class="f16-c12" id="txIncomeOut"></div>' +
        '<div class="f16-card f16-c6"><div class="ab-between"><h3 class="ab-card-title">Slab-wise tax staircase</h3><span class="ab-small ab-muted">₹ taxed in each band</span></div><div class="ab-chart" style="height:200px;margin-top:4px"><canvas id="txStair" role="img" aria-label="Tax charged in each slab band for old and new regime"></canvas></div></div>' +
        '<div class="f16-card f16-c6"><div class="ab-between"><h3 class="ab-card-title">Break-even deduction curve</h3><span class="ab-small ab-muted" id="txBeNote"></span></div><div class="ab-chart" style="height:220px;margin-top:4px"><canvas id="txBreven" role="img" aria-label="Old regime tax versus total deductions, against the fixed new regime tax"></canvas></div></div>' +
        '<div class="f16-card f16-c6"><div class="ab-between"><h3 class="ab-card-title">Advance tax &amp; 234B/234C scheduler</h3><span class="ab-small ab-muted">15% Jun 15 · 45% Sep 15 · 75% Dec 15 · 100% Mar 15</span></div>' +
          '<div class="ab-tool-grid" style="margin-top:2px">' +
          '<div class="ab-field"><label for="advLiab">Estimated annual tax liability (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="advLiab" type="number" min="0" step="5000" value="180000"></div></div>' +
          '<div class="ab-field"><label for="advTds">TDS deducted so far (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="advTds" type="number" min="0" step="5000" value="120000"></div></div>' +
          '<div class="ab-field"><label for="advPaid">Advance tax paid till date (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="advPaid" type="number" min="0" step="5000" value="0"></div></div></div>' +
          '<div id="txAdvOut"></div><p class="ab-small ab-muted">Interest is 1% per month (or part) on each instalment shortfall, computed to today on the assumption nothing was paid between due dates. Section 234B (1%/month from 1 April after the FY) applies only after 31 March if under 90% was paid. <a href="https://eportal.incometax.gov.in/" target="_blank" rel="noopener noreferrer">Open e-Pay Tax portal ↗</a></p></div>' +
        '<div class="f16-card f16-c6"><div class="ab-between"><h3 class="ab-card-title">What-if hike simulator</h3><span class="ab-small ab-muted">True in-hand value of your appraisal</span></div>' +
          '<div class="ab-tool-grid" style="margin-top:2px">' +
          '<div class="ab-field"><label for="wifCtc">Current gross income (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="wifCtc" type="number" min="0" step="10000" value="1500000"></div></div>' +
          '<div class="ab-field"><label for="wifHike">Expected hike (%)</label><div class="ab-input-group"><input class="ab-input" id="wifHike" type="number" min="0" step="0.5" value="10"><span class="ab-suffix">%</span></div></div>' +
          '<div class="ab-field"><label for="wifBonus">One-time bonus (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="wifBonus" type="number" min="0" step="5000" value="0"></div></div></div>' +
          '<div id="txWifOut"></div></div>' +
        '<div class="f16-card f16-c12"><div class="ab-between"><h3 class="ab-card-title">Deduction gap &amp; tax-saver planner (old regime)</h3><span class="ab-small ab-muted">What you could still claim before 31 March</span></div>' +
          '<div class="ab-tool-grid" style="margin-top:2px;grid-template-columns:repeat(5,minmax(0,1fr))">' +
          '<div class="ab-field"><label for="gapGross">Gross income (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="gapGross" type="number" min="0" step="10000" value="1500000"></div></div>' +
          '<div class="ab-field"><label for="gapC80">80C already used (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="gapC80" type="number" min="0" step="5000" value="60000"></div></div>' +
          '<div class="ab-field"><label for="gapD80">80D already used (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="gapD80" type="number" min="0" step="1000" value="0"></div></div>' +
          '<div class="ab-field"><label for="gapNps">NPS 80CCD(1B) used (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="gapNps" type="number" min="0" step="5000" value="0"></div></div>' +
          '<div class="ab-field"><label for="gapHome">Home-loan interest 24(b) used (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="gapHome" type="number" min="0" step="5000" value="0"></div></div></div>' +
          '<div id="txGapOut"></div></div>' +
        '</div>' +
        '<section class="ab-section" aria-labelledby="txFaqTitle"><div class="ab-between"><h3 class="ab-card-title" id="txFaqTitle">FY 2026-27 rules, in plain terms</h3><span class="ab-small ab-muted">Slabs · 87A · surcharge · advance tax</span></div><div class="fqg-host" id="txFaq"></div></section>' +
        '<p class="ab-disclaimer">' + esc(rules.meta.status) + '. New regime allows standard deduction ₹75,000 and employer NPS 80CCD(2) (not modelled); other Chapter VI-A deductions and HRA apply to the old regime only. Surcharge on special-rate capital-gains income is capped at 15% for individuals (not modelled). Verify with your CA or the income-tax portal before filing.</p>';
      renderFaq(); injectFaqCss(); injectSchema();
      updateIncomeTax(); updateAdv(); updateWif(); updateGap();
    }
    function updateIncomeTax() {
      if (!$('#txGross')) return;
      var gross = C.num($('#txGross').value), other = C.num($('#txOther').value), ded = Math.max(0, C.num($('#txDed').value)), age = C.num($('#txAge').value);
      var oldT = Math.max(0, gross - rules.old_regime.standard_deduction + other - ded), newT = Math.max(0, gross - rules.new_regime.standard_deduction + other);
      var o = taxRegime('old', oldT, age), n = taxRegime('new', newT);
      var better = n.total <= o.total ? 'new' : 'old';
      var win = better === 'new' ? n : o, lose = better === 'new' ? o : n;
      var eff = gross + other > 0 ? win.total / (gross + other) * 100 : 0;
      var takeHome = gross + other - win.total;
      var mth = Math.abs(o.total - n.total) / 12;
      var hb = $('#txHeroBadge'), ha = $('#txHeroAmt'), hs = $('#txHeroSub'), hw = $('#txHeroWin'), hsv = $('#txHeroSave');
      if (hb) hb.textContent = (better === 'new' ? 'New' : 'Old') + ' regime wins';
      if (ha) ha.textContent = money(win.total);
      if (hw) hw.textContent = pct(eff, 2) + ' effective rate';
      if (hs) hs.textContent = 'On ' + money(gross + other) + ' income the ' + better + ' regime charges ' + money(win.total) + ' against ' + money(lose.total) + ' — ' + money(lose.total - win.total) + ' lower.';
      if (hsv) hsv.textContent = money(Math.abs(o.total - n.total));
      if ($('#txKpis')) $('#txKpis').innerHTML =
        '<div class="f16-stat"><div class="f16-stat-k">Yearly take-home</div><div class="f16-stat-v">' + money(takeHome) + '</div><div class="f16-stat-s">≈ ' + money(takeHome / 12) + ' / month</div></div>' +
        '<div class="f16-stat"><div class="f16-stat-k">Deductions claimed (old)</div><div class="f16-stat-v">' + money(ded) + '</div><div class="f16-stat-s">Taxable ' + money(oldT) + ' old · ' + money(newT) + ' new</div></div>' +
        '<div class="f16-stat f16-stat--indigo"><div class="f16-stat-k">Gap per month</div><div class="f16-stat-v">' + money(mth) + '</div></div>';
      function card(name, r, taxable) {
        return '<div class="ab-card" style="box-shadow:none;background:var(--ab-canvas)"><div class="ab-between"><h3 class="ab-card-title">' + name + ' regime</h3>' + (better === (name === 'New' ? 'new' : 'old') ? '<span class="ab-badge ab-badge-teal">Lower tax</span>' : '') + '</div>' +
          '<div class="ab-result-rows"><div><span>Taxable income</span><span>' + money(taxable) + '</span></div><div><span>Tax before rebate</span><span>' + money(r.slabTax) + '</span></div>' +
          (r.rebate ? '<div><span>Rebate u/s 87A</span><span class="ab-pos">− ' + money(r.rebate) + '</span></div>' : '') +
          (r.surcharge ? '<div><span>Surcharge (' + r.surchargePct + '%)' + (r.surchargeRelief ? ', after marginal relief −' + money(r.surchargeRelief) : '') + '</span><span>' + money(r.surcharge) + '</span></div>' : '') +
          '<div><span>Health &amp; education cess (4%)</span><span>' + money(r.cess) + '</span></div><div style="border-top:2px solid var(--ab-border-strong)"><span><strong>Total tax payable</strong></span><span><strong>' + money(r.total) + '</strong></span></div></div></div>';
      }
      function table(name, r) { return '<details class="ab-mt" style="border:1px solid var(--ab-border);border-radius:12px;padding:12px 14px;background:var(--ab-card)"><summary style="cursor:pointer;font-weight:600;font-size:13.5px">' + name + ' slab-wise breakdown' + (name === 'Old' && age >= 60 ? ' · age-based exemption applied' : '') + '</summary><div class="ab-table-wrap" style="margin-top:10px;border:0"><table class="ab-table"><thead><tr><th>Income band</th><th class="ab-right">Rate</th><th class="ab-right">Income in band</th><th class="ab-right">Tax</th></tr></thead><tbody>' + r.rows.map(function (x) { return '<tr><td>' + x.band + '</td><td class="ab-right">' + x.rate + '%</td><td class="ab-right">' + money(x.amount) + '</td><td class="ab-right">' + money(x.tax) + '</td></tr>'; }).join('') + '</tbody></table></div></details>'; }
      $('#txIncomeOut').innerHTML = '<div class="ab-grid-2">' + card('Old', o, oldT) + card('New', n, newT) + '</div>' +
        '<div class="ab-verdict ab-mt">' + (better === 'new' ? 'New regime saves ' + money(o.total - n.total) + ' at this income and deduction level.' : 'Old regime saves ' + money(n.total - o.total) + ' — your deductions outweigh the lower new-regime slabs.') + '</div>' + table('Old', o) + table('New', n);
      drawStair(o, n); drawBreven(gross, other, ded, age, n);
    }
    function drawStair(o, n) {
      var cv = document.getElementById('txStair'); if (!root.Chart || !cv) return;
      killChart('stair');
      var col = themeColors();
      var labels = n.rows.map(function (r) { return r.band; });
      var newTax = n.rows.map(function (r) { return Math.round(r.tax); });
      // map old-regime tax into the same bands
      var oldCum = function (x) { return cumTax(x, agedSlabs(C.num($('#txAge').value))); };
      var oldTax = n.rows.map(function (r) {
        var lo = r.from, hi = r.to == null ? Math.max(o.taxable, n.taxable) : r.to;
        return Math.round(Math.max(0, oldCum(Math.min(hi, o.taxable)) - oldCum(Math.min(lo, o.taxable))));
      });
      charts.stair = new root.Chart(cv, {
        type: 'bar',
        data: { labels: labels, datasets: [
          { label: 'New regime', data: newTax, backgroundColor: col.indigo, borderRadius: 4, maxBarThickness: 26 },
          { label: 'Old regime', data: oldTax, backgroundColor: col.amber, borderRadius: 4, maxBarThickness: 26 }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { color: col.muted, boxWidth: 10, font: { size: 10 } } }, tooltip: { callbacks: { label: function (c) { return c.dataset.label + ': ' + money(c.raw) + ' in this band'; } } } },
          scales: { x: { ticks: { color: col.muted, font: { size: 9 } }, grid: { display: false } }, y: { ticks: { color: col.muted, callback: function (v) { return v >= 100000 ? '₹' + (v / 100000) + 'L' : '₹' + (v / 1000) + 'k'; }, font: { size: 10 } }, grid: { color: col.grid } } } }
      });
    }
    function drawBreven(gross, other, ded, age, n) {
      var cv = document.getElementById('txBreven'); if (!root.Chart || !cv) return;
      killChart('breven');
      var col = themeColors();
      var maxD = Math.max(600000, Math.ceil(ded / 100000) * 100000 + 100000);
      var xs = [], olds = [];
      var be = null;
      for (var d = 0; d <= maxD; d += 25000) {
        var t = taxRegime('old', Math.max(0, gross - rules.old_regime.standard_deduction + other - d), age).total;
        xs.push(d); olds.push(Math.round(t));
        if (be === null && t <= n.total && d > 0) be = d;
      }
      $('#txBeNote').textContent = be !== null ? 'Old regime wins once total deductions exceed ' + money(be) : 'New regime stays cheaper at every deduction level up to ' + money(maxD);
      var datasets = [
        { label: 'Old regime tax', data: olds, borderColor: col.amber, backgroundColor: 'rgba(217,119,6,.14)', fill: false, tension: .3, pointRadius: 0, borderWidth: 2 },
        { label: 'New regime tax (fixed)', data: xs.map(function () { return Math.round(n.total); }), borderColor: col.indigo, borderDash: [5, 4], fill: false, pointRadius: 0, borderWidth: 2 }];
      if (be !== null) datasets.push({ label: 'Break-even ' + money(be), type: 'scatter', data: [{ x: be, y: Math.round(taxRegime('old', Math.max(0, gross - rules.old_regime.standard_deduction + other - be), age).total) }], pointStyle: 'rectRot', radius: 6, backgroundColor: col.teal });
      charts.breven = new root.Chart(cv, {
        type: 'line',
        data: { labels: xs.map(function (d) { return d === 0 ? '0' : (d / 100000) + 'L'; }), datasets: datasets },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { color: col.muted, boxWidth: 10, font: { size: 10 } } }, tooltip: { callbacks: { label: function (c) { return c.dataset.label + ': ' + money(c.raw); } } } },
          scales: { x: { ticks: { color: col.muted, font: { size: 9 }, maxRotation: 0, autoSkip: true, maxTicksLimit: 9 }, grid: { display: false }, title: { display: true, text: 'Total old-regime deductions', color: col.muted, font: { size: 10 } } }, y: { ticks: { color: col.muted, callback: function (v) { return '₹' + (v / 100000).toFixed(1).replace(/\.0$/, '') + 'L'; }, font: { size: 10 } }, grid: { color: col.grid } } } }
      });
    }
    function exportCompPdf() {
      if (!rules) { C.toast('Tool still loading — try again'); return; }
      var gross = C.num($('#txGross').value), other = C.num($('#txOther').value), ded = Math.max(0, C.num($('#txDed').value)), age = C.num($('#txAge').value);
      var oldT = Math.max(0, gross - rules.old_regime.standard_deduction + other - ded), newT = Math.max(0, gross - rules.new_regime.standard_deduction + other);
      var o = taxRegime('old', oldT, age), n = taxRegime('new', newT);
      var better = n.total <= o.total ? 'New' : 'Old';
      var t = C.pdfOpen('Income-tax computation sheet — FY 2026-27 (AY 2027-28)', 'Old vs new regime on your inputs. Indicative — verify before filing.');
      if (!t) { C.toast('PDF library unavailable'); return; }
      C.pdfSection(t, 'Inputs');
      C.pdfTable(t,
        [{ x: 40, w: 260, label: 'Item' }, { x: 300, w: 255, label: 'Value', align: 'right' }],
        [
          ['Gross income', rmoney(gross + other)],
          ['Old-regime deductions claimed', rmoney(ded)],
          ['Age band', age >= 80 ? '80+ (Rs 5L exemption)' : age >= 60 ? '60-79 (Rs 3L exemption)' : 'below 60 (Rs 2.5L exemption)'],
        ]);
      C.pdfSection(t, 'Regime comparison');
      C.pdfTable(t,
        [{ x: 40, w: 255, label: 'Component' }, { x: 295, w: 130, label: 'Old regime', align: 'right' }, { x: 425, w: 130, label: 'New regime', align: 'right' }],
        [
          ['Taxable income', rmoney(o.taxable), rmoney(n.taxable)],
          ['Tax on slabs', rmoney(o.slabTax), rmoney(n.slabTax)],
          ['Rebate u/s 87A', o.rebate ? '- ' + rmoney(o.rebate) : '—', n.rebate ? '- ' + rmoney(n.rebate) : '—'],
          ['Surcharge', o.surcharge ? rmoney(o.surcharge) + ' (' + o.surchargePct + '%)' : '—', n.surcharge ? rmoney(n.surcharge) + ' (' + n.surchargePct + '%)' : '—'],
          ['Cess 4%', rmoney(o.cess), rmoney(n.cess)],
          ['Total tax', rmoney(o.total), rmoney(n.total)],
        ], { bold: function (r) { return r[0] === 'Total tax'; } });
      C.pdfLine(t, 'Recommended: ' + better + ' regime, saving ' + rmoney(Math.abs(o.total - n.total)), 10, true);
      t.y += 5;
      C.pdfLine(t, 'Slabs, 87A rebate/marginal relief, surcharge (10/15/25% both regimes; 37% >Rs 5cr old regime only) and 4% cess per FY 2026-27 rules. Special-rate capital gains and employer NPS 80CCD(2) are not modelled. Verify with a CA or the income-tax portal.', 8.5);
      C.pdfFoot(t, 'Computed in-browser on saralhelp.com; indicative — verify before filing.');
      t.doc.save('income-tax-computation-fy2026-27.pdf');
      C.toast('PDF downloaded');
    }
    // Advance tax scheduler
    function fyDates() {
      var now = new Date(), y = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
      return [new Date(y, 5, 15), new Date(y, 8, 15), new Date(y, 11, 15), new Date(y + 1, 2, 15)];
    }
    function monthsSince(due, now) {
      var m = (now.getFullYear() - due.getFullYear()) * 12 + (now.getMonth() - due.getMonth());
      if (now.getDate() > due.getDate()) m += 1; // part month counts as one
      return Math.max(1, m);
    }
    function updateAdv() {
      var out = $('#txAdvOut'); if (!out) return;
      var liab = C.num($('#advLiab').value), tds = Math.max(0, C.num($('#advTds').value)), paid = Math.max(0, C.num($('#advPaid').value));
      var base = Math.max(0, liab - tds);
      var targets = [0.15, 0.45, 0.75, 1], dues = fyDates(), now = new Date();
      var totalInt = 0, rows = '<div class="ab-table-wrap"><table class="ab-table"><thead><tr><th>Instalment</th><th class="ab-right">Cumulative target</th><th class="ab-right">₹ required</th><th class="ab-right">234C interest if unpaid to date</th></tr></thead><tbody>';
      dues.forEach(function (d, i) {
        var req = base * targets[i];
        var passed = now > d;
        var int_ = 0;
        if (passed && req > paid) { int_ = (req - paid) * 0.01 * monthsSince(d, now); }
        totalInt += int_;
        var duetxt = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
        rows += '<tr><td>' + duetxt + '</td><td class="ab-right">' + (targets[i] * 100) + '%</td><td class="ab-right">' + money(req) + '</td><td class="ab-right">' + (int_ > 0 ? money(int_) : '—') + '</td></tr>';
      });
      rows += '</tbody></table></div>';
      var pending = Math.max(0, base - paid);
      out.innerHTML = rows +
        '<div class="ab-result-rows" style="margin-top:10px"><div><span>Advance tax base (liability − TDS)</span><span>' + money(base) + '</span></div><div><span>Paid till date</span><span>' + money(paid) + '</span></div><div><span>Remaining to pay</span><span><strong>' + money(pending) + '</strong></span></div>' +
        '<div style="border-top:2px solid var(--ab-border-strong)"><span>234C interest accrued if shortfalls stay unpaid today' + '</span><span class="ab-neg"><strong>' + money(totalInt) + '</strong></span></div></div>' +
        (base >= 10000 ? '' : '<p class="ab-small ab-muted" style="margin-top:8px">Advance tax is mandatory only when net tax after TDS is ₹10,000 or more for the year.</p>');
    }
    // What-if hike simulator
    function updateWif() {
      var out = $('#txWifOut'); if (!out) return;
      var ctc = C.num($('#wifCtc').value), hike = Math.max(0, C.num($('#wifHike').value)), bonus = Math.max(0, C.num($('#wifBonus').value));
      var next = ctc * (1 + hike / 100) + bonus;
      var tNow = taxRegime('new', Math.max(0, ctc - rules.new_regime.standard_deduction)).total;
      var tNext = taxRegime('new', Math.max(0, next - rules.new_regime.standard_deduction)).total;
      var extraTax = Math.max(0, tNext - tNow), extraGross = Math.max(0, next - ctc);
      var marginal = extraGross > 0 ? extraTax / extraGross * 100 : 0;
      var inHand = Math.max(0, extraGross - extraTax);
      out.innerHTML = '<div class="ab-grid-3">' +
        '<div class="ab-kpi" data-accent="rose"><div class="ab-kpi-k">Extra tax outflow</div><div class="ab-kpi-v">' + money(extraTax) + '</div><div class="ab-kpi-sub">new regime, incl cess</div></div>' +
        '<div class="ab-kpi" data-accent="amber"><div class="ab-kpi-k">Marginal rate on the hike</div><div class="ab-kpi-v">' + pct(marginal, 1) + '</div><div class="ab-kpi-sub">extra tax ÷ extra income</div></div>' +
        '<div class="ab-kpi" data-accent="teal"><div class="ab-kpi-k">True extra in-hand</div><div class="ab-kpi-v">' + money(inHand) + ' / yr</div><div class="ab-kpi-sub">≈ ' + money(inHand / 12) + ' / month</div></div></div>' +
        '<p class="ab-small ab-muted" style="margin-top:8px">On ' + money(ctc) + ' → ' + money(next) + ' (hike ' + pct(hike, 1) + (bonus ? ' + bonus ' + money(bonus) : '') + '). Old regime with large deductions can change the winner — use the optimizer above with the raised income.</p>';
    }
    // Deduction gap planner
    function updateGap() {
      var out = $('#txGapOut'); if (!out) return;
      var gross = C.num($('#gapGross').value);
      var used = { '80C': C.num($('#gapC80').value), '80D': C.num($('#gapD80').value), '80CCD1B': C.num($('#gapNps').value), '24(b)': C.num($('#gapHome').value) };
      var caps = rules.old_regime.deduction_caps;
      var capMap = { '80C': caps['80C'], '80D': caps['80D'], '80CCD1B': caps['80CCD1B'], '24(b)': caps.home_loan_interest };
      // marginal rate of the old regime at the user's taxable income before the missing deductions
      var oldTaxable = Math.max(0, gross - rules.old_regime.standard_deduction);
      var rate = 0, prev = 0;
      var sl = agedSlabs(0);
      for (var i = 0; i < sl.length; i++) { if (oldTaxable > (sl[i].up_to == null ? Infinity : sl[i].up_to)) { prev = sl[i].up_to; continue; } rate = sl[i].rate_pct; break; }
      var meters = '', gapTotal = 0;
      Object.keys(used).forEach(function (k) {
        var gap = Math.max(0, Math.min(capMap[k] - used[k], capMap[k]));
        gapTotal += gap;
        var w = Math.min(100, used[k] / capMap[k] * 100);
        meters += '<div style="margin-bottom:10px"><div class="ab-between"><span class="ab-small" style="font-weight:600">' + esc(k) + ' · cap ' + money(capMap[k]) + '</span><span class="ab-small ab-muted">' + (gap > 0 ? money(gap) + ' unused' : 'fully used') + '</span></div><div class="ab-bar-track"><div class="ab-bar-fill" style="width:' + Math.max(1, w) + '%;background:' + (gap > 0 ? 'var(--ab-amber)' : 'var(--ab-teal)') + '"></div></div></div>';
      });
      var saved = gapTotal * rate / 100;
      out.innerHTML = meters +
        '<div class="ab-result-rows"><div><span>Total unused deduction headroom</span><span><strong>' + money(gapTotal) + '</strong></span></div><div><span>Marginal old-regime slab rate at your income</span><span>' + rate + '%</span></div><div style="border-top:2px solid var(--ab-border-strong)"><span>Tax saved if fully used</span><span class="ab-pos"><strong>' + money(saved) + '</strong></span></div></div>' +
        '<p class="ab-small ab-muted" style="margin-top:8px">Savings estimate uses your top old-regime slab rate and assumes the deductions apply in full. HRA and employer NPS 80CCD(2) are additional, not modelled here.</p>';
    }

    // ---- Form 16 Helper (v5: TRACES-mapped decoder, verdict banner + pre-filing PDF,  ----
    // // AIS/26AS mismatch detector (manual entry), ITR form finder, job-switch consolidator,
    // // filing carousel + localStorage checklist). PDF/JSON file parsing stays out by design:
    // // issuer PDF formats are too varied to regex safely, so all figures are user-entered. ----
    var F16 = { gross: 1500000, basic: 600000, hraRec: 240000, rent: 300000, tds: 180000, c80: 150000, d80: 25000, nps: 50000, home: 0, other: 0 };
    var F16_STEPS = [
      { t: 'Download AIS & 26AS', d: 'Pull your Annual Information Statement and Form 26AS from the e-filing portal; both feed the detector below.', link: 'https://incometax.gov.in/' },
      { t: 'Reconcile Form 16', d: 'Match Part A (TDS) and Part B (salary) against AIS/26AS in the mismatch detector before filing anything.' },
      { t: 'Select optimal regime', d: 'Run the Income Tax optimizer with your decoded figures; the lower-tax regime goes into your ITR.', link: '#tax/income-tax' },
      { t: 'Pay Challan 280 (if due)', d: 'Self-assessment tax, if any, must be paid before submitting the return — otherwise it files as demand.', link: 'https://eportal.incometax.gov.in/' },
      { t: 'e-Verify in 30 days', d: 'Aadhaar OTP or net-banking e-Verification within 30 days, or the return is treated as never filed.' }
    ];
    var CHECKLIST = [
      ['PAN linked with Aadhaar', 'e-Filing will reject returns without linked PAN-Aadhaar.'],
      ['Form 16 Part A & B from every employer', 'Part A shows quarterly TDS; Part B shows the salary structure. Job switchers need one from each.'],
      ['AIS / TIS download', 'Every mismatch against Form 16 should be reconciled or documented.'],
      ['Bank interest certificates', 'Savings + FD interest is the most common 143(1) mismatch.'],
      ['Capital gains statement (if investing)', 'Broker P&L or CAS covers equity LTCG/STCG.'],
      ['Pre-validated bank account for refund', 'Refunds only issue to a pre-validated, PAN-linked account.']
    ];
    function f16Tip(label, tip) { return '<span class="ab-tip" title="' + esc(tip) + '">' + esc(label) + ' <i class="ab-info" aria-hidden="true">i</i></span>'; }
    function renderForm16() {
      var b = $('#txBody');
      function f(id, label, val, step, tip) { return '<div class="ab-field"><label for="' + id + '">' + (tip ? f16Tip(label, tip) : esc(label)) + '</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" data-f16="' + id + '" id="' + id + '" type="number" min="0" step="' + (step || 10000) + '" value="' + val + '"></div></div>'; }
      b.innerHTML = '<div class="f16-topbar"><div class="f16-tabs" role="tablist" aria-label="Form 16 workspace">' +
        [['overview', 'Overview'], ['reconcile', 'AIS &amp; Job Switch'], ['itr', 'ITR &amp; Checklist'], ['receipts', 'Rent Receipts']].map(function (t, i) {
          return '<button class="f16-tab" type="button" role="tab" id="f16t-' + t[0] + '" aria-controls="f16p-' + t[0] + '" aria-selected="' + (i === 0) + '" tabindex="' + (i === 0 ? 0 : -1) + '" data-f16tab="' + t[0] + '">' + t[1] + '</button>';
        }).join('') +
        '</div></div>' +
        // ---- tab 1: bento overview ----
        '<section class="f16-panel" id="f16p-overview" role="tabpanel" aria-labelledby="f16t-overview"><div class="f16-grid">' +
        '<div class="f16-card f16-c12" id="f16UploadCard"><div class="ab-between" style="align-items:flex-start;gap:14px"><div><h3 class="ab-card-title">Analyse your Form 16</h3><span class="ab-card-note">Upload your own Form 16 PDF (Part A + Part B) or any salary / TDS statement. We read the lines in this browser, fill the decoder below and show the regime result.</span></div><span class="ab-badge ab-badge-teal">On-device</span></div>' +
        '<div class="tx-up"><div><label class="tx-up-drop" for="f16File" id="f16Drop"><input type="file" id="f16File" accept=".pdf,.txt,application/pdf,text/plain" aria-describedby="f16FileHelp"><span class="tx-up-ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></svg></span><span class="tx-up-t">Choose a Form 16 PDF</span><span class="tx-up-s" id="f16FileHelp">PDF or text · Form 16 Part A/B, Form 16A, 26AS or AIS. The file is parsed locally in this browser tab — nothing is uploaded.</span></label><span class="tx-up-priv"><i></i>On-device extraction with pdf.js · no server upload, no storage</span></div>' +
        '<div class="tx-up-out" id="f16UpOut" aria-live="polite"><p class="tx-up-msg">No file analysed yet. Choose a PDF to extract salary, exemptions, deductions and TDS; the decoder and regime comparison update automatically.</p></div></div></div>' +

        '<div class="f16-card f16-hero f16-c5"><div class="f16-hero-top"><span class="f16-hero-badge" id="f16HeroBadge">Verdict</span><span class="f16-hero-win" id="f16HeroWinner"></span></div>' +
          '<div class="f16-hero-amt" id="f16HeroAmt">—</div><p class="f16-hero-sub" id="f16HeroSub"></p>' +
          '<div class="f16-hero-foot"><div><span class="f16-hero-k">Regime savings</span><span class="f16-hero-save" id="f16HeroSavings">—</span></div>' +
          '<button class="f16-hero-btn" type="button" id="f16Pdf">Download pre-filing summary (PDF)</button></div></div>' +
        '<div class="f16-card f16-c4"><div class="ab-between"><h3 class="ab-card-title">Where each figure sits</h3><span class="ab-small ab-muted">your Form 16</span></div><ul class="f16-where">' +
          '<li><b>Part A</b><span>Quarterly TDS u/s 192, the employer TAN and your PAN — the certificate TRACES issues.</span></li>' +
          '<li><b>Part B 1(a)</b><span>Gross salary u/s 17(1), before any exemption.</span></li>' +
          '<li><b>Part B · 10</b><span>Exempt allowances under section 10 — that is where HRA received appears.</span></li>' +
          '<li><b>AIS / 26AS</b><span>What the department already holds: salary reported, TDS credit, interest, dividends.</span></li></ul></div>' +
        '<div class="f16-card f16-c3"><div class="ab-between"><h3 class="ab-card-title">Regime snapshot</h3><span class="ab-badge ab-badge-teal">Live</span></div>' +
          '<div class="f16-stat"><div class="f16-stat-k">New regime tax</div><div class="f16-stat-v" id="f16SnapNew">—</div><div class="f16-stat-s" id="f16SnapNewT"></div></div>' +
          '<div class="f16-stat"><div class="f16-stat-k">Old regime tax</div><div class="f16-stat-v" id="f16SnapOld">—</div><div class="f16-stat-s" id="f16SnapOldT"></div></div>' +
          '<div class="f16-stat f16-stat--indigo"><div class="f16-stat-k">HRA exemption (old)</div><div class="f16-stat-v" id="f16SnapHra">—</div></div></div>' +
        '<div class="f16-c12" id="txF16Out"></div>' +
        '<div class="f16-card f16-c7"><div class="ab-between" style="align-items:flex-start"><div><h3 class="ab-card-title">Form 16 decoder — Part A &amp; B line mapper</h3><span class="ab-card-note">TRACES line items, keyed in from your Form 16. Nothing is uploaded, ever.</span></div>' +
          '<label class="ab-compare-toggle"><input type="checkbox" id="txMetro" checked> Metro city (50% HRA)</label></div>' +
        '<div class="ab-tool-grid" style="margin-top:12px">' +
        f('f16Gross', '1(a) Gross salary u/s 17(1) — Part B', F16.gross, 10000, 'Part B line 1(a): total salary before exemptions, from your employer-issued Form 16.') +
        f('f16Basic', 'Basic salary + DA (for HRA)', F16.basic, 10000, 'Basic pay and dearness allowance as shown in the salary break-up; drives the HRA exemption test.') +
        f('f16Hra', 'HRA received (part of line 2 exempt allowances)', F16.hraRec, 5000, 'House Rent Allowance actually received during the year, from the exempt-allowances table.') +
        f('f16Rent', 'Rent you paid (annual)', F16.rent, 5000, 'Total rent paid to your landlord — exemption applies only if rent exceeds 10% of basic.') +
        f('f16Tds', 'Part A: Total TDS deducted u/s 192', F16.tds, 5000, 'Part A of Form 16: income tax deducted at source by this employer across all quarters.') +
        f('f16Other', 'Interest / dividend you entered', F16.other, 5000, 'Interest and dividend you plan to report under other sources — checked against AIS below.') +
        f('f16C80', '10(a) 80C investments (PF, PPF, ELSS, LIC)', F16.c80) + f('f16D80', '80D health insurance', F16.d80, 1000, 'Chapter VI-A: health insurance premium, capped at ₹25,000 for self+family.') +
        f('f16Nps', '80CCD(1B) additional NPS', F16.nps, 5000, 'Chapter VI-A: extra ₹50,000 NPS deduction over and above the 80C limit.') +
        f('f16Home', '24(b) home-loan interest', F16.home, 5000, 'Interest on self-occupied property, capped at ₹2 lakh.') + '</div></div>' +
        '<div class="f16-col f16-c5"><div class="f16-card"><div class="ab-between"><h3 class="ab-card-title">Gross-to-taxable waterfall</h3><span class="ab-small ab-muted">old regime route</span></div><div class="ab-chart" style="height:180px;margin-top:4px"><canvas id="f16Fall" role="img" aria-label="How gross salary reduces to taxable income after exemptions and deductions"></canvas></div></div>' +
        '<div class="f16-card"><div class="ab-between"><h3 class="ab-card-title">TDS paid vs actual liability</h3><span class="ab-small ab-muted">winning regime</span></div><div class="ab-chart" style="height:180px;margin-top:4px"><canvas id="f16TdsBar" role="img" aria-label="Total TDS paid against actual tax liability for the year"></canvas></div></div></div>' +
        '</div></section>' +
        // ---- tab 2: AIS / 26AS detector, job-switch consolidator, reconciler ----
        '<section class="f16-panel" id="f16p-reconcile" role="tabpanel" aria-labelledby="f16t-reconcile" hidden><div class="f16-grid">' +
        '<div class="f16-card f16-c6"><div><h3 class="ab-card-title">AIS / 26AS vs Form 16 — notice detector</h3><span class="ab-card-note">Sec 143(1) mismatch triggers · enter the figures from your AIS and 26AS downloads</span></div>' +
          '<div class="ab-tool-grid" style="margin-top:2px">' +
          '<div class="ab-field"><label for="f16AisSal">AIS gross salary reported (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="f16AisSal" type="number" min="0" step="10000" value="1500000"></div></div>' +
          '<div class="ab-field"><label for="f16AisTds">26AS total TDS credit (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="f16AisTds" type="number" min="0" step="5000" value="180000"></div></div>' +
          '<div class="ab-field"><label for="f16AisInt">AIS savings + FD interest (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="f16AisInt" type="number" min="0" step="1000" value="18000"></div></div>' +
          '<div class="ab-field"><label for="f16AisDiv">AIS dividends (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="f16AisDiv" type="number" min="0" step="1000" value="4000"></div></div></div>' +
          '<div id="f16MismatchOut"></div><p class="ab-small ab-muted">Files never leave your device — type the few totals from your AIS/26AS PDFs. CpC knows these figures too; unexplained gaps are what trigger 143(1) intimation adjustments.</p></div>' +
        '<div class="f16-card f16-c6"><div><h3 class="ab-card-title">Job-switch consolidator</h3><span class="ab-card-note">Two or more Form 16s in one year — merge them before filing</span></div>' +
          '<div class="ab-tool-grid" style="margin-top:2px">' +
          '<div class="ab-field"><label for="jsG1">Employer 1 gross salary (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="jsG1" type="number" min="0" step="10000" value="900000"></div></div>' +
          '<div class="ab-field"><label for="jsT1">Employer 1 TDS (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="jsT1" type="number" min="0" step="5000" value="60000"></div></div>' +
          '<div class="ab-field"><label for="jsG2">Employer 2 gross salary (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="jsG2" type="number" min="0" step="10000" value="600000"></div></div>' +
          '<div class="ab-field"><label for="jsT2">Employer 2 TDS (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="jsT2" type="number" min="0" step="5000" value="15000"></div></div>' +
          '</div><div id="f16ConsolOut"></div><p class="ab-small ab-muted">Merged returns get one standard deduction (₹75,000) — each employer\'s Form 16 already deducts its own, which is why job switchers usually owe extra tax. Add interest via the income-tax optimizer if the gap is large.</p></div>' +
        '<div class="f16-card f16-c12"><div class="ab-between"><div><h3 class="ab-card-title">TDS refund / self-assessment reconciler</h3><span class="ab-card-note">Liability vs tax already paid</span></div></div>' +
          '<div class="ab-tool-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-top:2px">' +
          '<div class="ab-field"><label for="trLiab">Total tax liability for the year (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="trLiab" type="number" min="0" step="5000" value="180000"></div></div>' +
          '<div class="ab-field"><label for="trTds">TDS deducted (all Form 16s / 26AS) (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="trTds" type="number" min="0" step="5000" value="180000"></div></div>' +
          '<div class="ab-field"><label for="trAdv">Advance tax paid (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="trAdv" type="number" min="0" step="5000" value="0"></div></div></div>' +
          '<div id="txTrOut"></div><p class="ab-small ab-muted">A refund is issued by the department after your ITR is processed — file to claim it. Interest on refunds (234A/244A) is not modelled.</p></div>' +
        '</div></section>' +
        // ---- tab 3: filing plan, ITR form, checklist ----
        '<section class="f16-panel" id="f16p-itr" role="tabpanel" aria-labelledby="f16t-itr" hidden><div class="f16-grid">' +
        '<div class="f16-card f16-c12"><div class="ab-between"><h3 class="ab-card-title">5-step filing plan</h3><span class="ab-small ab-muted">Swipe for the full plan</span></div>' +
          '<div class="ab-rail-wrap"><button class="ab-rail-btn prev" type="button" aria-label="Previous steps">' + ICON_L + '</button><div class="ab-rail" id="f16Steps"></div><button class="ab-rail-btn next" type="button" aria-label="Next steps">' + ICON_R + '</button></div></div>' +
        '<div class="f16-card f16-c6"><div><h3 class="ab-card-title">Which ITR form for FY 2026-27?</h3><span class="ab-card-note">AY 2027-28 · ITR-1 now allows two house properties and 112A LTCG up to ₹1.25L</span></div>' +
          '<div class="ab-row" style="gap:8px;flex-wrap:wrap">' +
          '<label class="ab-compare-toggle"><input type="checkbox" id="itrSal" checked> Salary / pension income</label>' +
          '<label class="ab-compare-toggle"><input type="checkbox" id="itrHP2"> Up to two house properties</label>' +
          '<label class="ab-compare-toggle"><input type="checkbox" id="itrHPmore"> More than two house properties</label>' +
          '<label class="ab-compare-toggle"><input type="checkbox" id="itrCG"> LTCG 112A over ₹1.25L or any STCG</label>' +
          '<label class="ab-compare-toggle"><input type="checkbox" id="itrBiz"> Business / freelance / F&amp;O income</label>' +
          '<label class="ab-compare-toggle"><input type="checkbox" id="itrPres" checked> Presumptive scheme (44AD / 44ADA)</label>' +
          '<label class="ab-compare-toggle"><input type="checkbox" id="itrLo"> Foreign assets, company director, unlisted shares, or total income over ₹50 lakh</label></div>' +
          '<div id="f16ItrOut"></div></div>' +
        '<div class="f16-card f16-c6"><div class="ab-between"><div><h3 class="ab-card-title">Filing document checklist</h3><span class="ab-card-note">Tick what you already have — saved in this browser</span></div>' +
          '<span id="f16Ring" role="img" aria-label="Filing readiness" style="display:inline-flex;flex:0 0 44px;width:44px;height:44px;border-radius:50%;align-items:center;justify-content:center;font-size:10.5px;font-weight:700;color:var(--ab-muted);background:conic-gradient(var(--ab-border) 0deg, var(--ab-border) 360deg)">0%</span></div>' +
          '<div class="ab-stack" id="f16Checklist"></div>' +
          '<p class="ab-small ab-muted"><span id="f16RingNote"></span> — progress is saved in this browser only (localStorage). Official portals: <a href="https://incometax.gov.in/" target="_blank" rel="noopener noreferrer">incometax.gov.in</a> (AIS, ITR, e-verify) and <a href="https://tdscpc.gov.in/" target="_blank" rel="noopener noreferrer">tdscpc.gov.in</a> (Form 26AS / TRACES).</p></div>' +
        '</div></section>' +
        // ---- tab 4: rent receipts ----
        '<section class="f16-panel" id="f16p-receipts" role="tabpanel" aria-labelledby="f16t-receipts" hidden><div class="f16-grid">' +
        '<div class="f16-card f16-c6"><div><h3 class="ab-card-title">Rent receipt generator (PDF)</h3><span class="ab-card-note">For HRA claims — landlord PAN required if annual rent exceeds ₹1,00,000</span></div>' +
          '<div class="ab-tool-grid" style="margin-top:2px">' +
          '<div class="ab-field"><label for="rrTenant">Tenant name</label><input class="ab-input" id="rrTenant" type="text" value=""></div>' +
          '<div class="ab-field"><label for="rrLandlord">Landlord name</label><input class="ab-input" id="rrLandlord" type="text" value=""></div>' +
          '<div class="ab-field"><label for="rrPan">Landlord PAN</label><input class="ab-input" id="rrPan" type="text" style="text-transform:uppercase" maxlength="10" placeholder="e.g. ABCDE1234F"></div>' +
          '<div class="ab-field"><label for="rrRent">Monthly rent (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="rrRent" type="number" min="0" step="500" value="25000"></div></div>' +
          '<div class="ab-field"><label for="rrStart">First month</label><input class="ab-input" id="rrStart" type="month" value="' + (function () { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); })() + '"></div>' +
          '<div class="ab-field"><label for="rrCount">Number of monthly receipts</label><div class="ab-input-group"><input class="ab-input" id="rrCount" type="number" min="1" max="12" step="1" value="3"><span class="ab-suffix">mo</span></div></div>' +
          '<div class="ab-field" style="grid-column:1/-1"><label for="rrAddr">Property address</label><input class="ab-input" id="rrAddr" type="text" value=""></div></div>' +
          '<div id="txRrOut"></div><div class="ab-row" style="justify-content:flex-end"><button class="ab-btn ab-btn-sm" type="button" id="rrPdf">Download receipts (PDF)</button></div></div>' +
        '<div class="f16-card f16-c6"><div><h3 class="ab-card-title">What a claim-ready receipt shows</h3><span class="ab-card-note">The portal will not accept less</span></div><ul class="f16-where">' +
          '<li><b>Tenant, landlord and rent</b><span>Amount in figures, the month covered and the date of payment.</span></li>' +
          '<li><b>Landlord PAN</b><span>Mandatory above ₹1,00,000 annual rent — HRA claims are rejected without it.</span></li>' +
          '<li><b>Revenue stamp</b><span>A ₹1 stamp is normally used when rent above ₹5,000 is paid in cash.</span></li>' +
          '<li><b>Rent only</b><span>Furniture, electricity, water and maintenance are not rent — keep them out of the figure.</span></li></ul>' +
          '<p class="ab-small ab-muted">One receipt per month. The PDF is built in this browser; nothing is uploaded.</p></div>' +
        '</div></section>' +
        '<section class="ab-section" aria-labelledby="f16FaqTitle"><div class="ab-between"><h3 class="ab-card-title" id="f16FaqTitle">Form 16 &amp; ITR filing, in plain terms</h3><span class="ab-small ab-muted">Part A/B · 143(1) · ITR choice</span></div><div class="fqg-host" id="f16Faq"></div></section>' +
        '<p class="ab-disclaimer">Enter figures from your own Form 16, AIS and proofs; the PDF analyser reads your file locally in this browser and nothing is uploaded. Deduction caps: 80C ₹1.5L, 80D ₹25k, NPS ₹50k, home-loan interest ₹2L. ITR-1 eligibility for FY 2026-27 reflects notified forms (two house properties, 112A LTCG ≤ ₹1.25L). Verify with your CA or the income-tax portal.</p>';
      renderFaq16(); renderSteps(); renderChecklist(); injectFaqCss(); injectF16Css(); injectSchema16(); updateF16(); updateTr(); updateMismatch(); updateItr(); updateConsol(); updateRr(); wireF16Upload();
    }
    /* ---------- Form 16 upload & analysis (local only, text-based PDFs) ---------- */
    function loadPdfJs() {
      if (root.pdfjsLib) return Promise.resolve(root.pdfjsLib);
      if (root._pdfjsP) return root._pdfjsP;
      root._pdfjsP = new Promise(function (res, rej) {
        var sc = document.createElement('script');
        sc.src = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js';
        sc.onload = function () {
          try { root.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js'; res(root.pdfjsLib); }
          catch (e) { root._pdfjsP = null; rej(new Error('PDF reader could not start')); }
        };
        sc.onerror = function () { root._pdfjsP = null; rej(new Error('PDF reader could not load')); };
        document.head.appendChild(sc);
      });
      return root._pdfjsP;
    }
    function readF16File(file) {
      if (/^text\//i.test(file.type) || /\.txt$/i.test(file.name)) {
        return new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res({ text: String(fr.result || ''), pages: 0 }); }; fr.onerror = function () { rej(new Error('Could not read the text file')); }; fr.readAsText(file); });
      }
      return loadPdfJs().then(function (pdfjs) {
        return new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = function () { rej(new Error('Could not read the PDF')); }; fr.readAsArrayBuffer(file); })
          .then(function (buf) { return pdfjs.getDocument({ data: buf }).promise; })
          .then(function (pdf) {
            var n = Math.min(pdf.numPages, 16), parts = [];
            var q = Promise.resolve();
            for (var i = 1; i <= n; i++) (function (pg) {
              q = q.then(function () { return pdf.getPage(pg); }).then(function (page) { return page.getTextContent(); }).then(function (tc) {
                parts.push(tc.items.map(function (it) { return (it.str || '') + (it.hasEOL ? '\n' : ' '); }).join(''));
              });
            })(i);
            return q.then(function () { return { text: parts.join('\n'), pages: pdf.numPages }; });
          });
      });
    }
    function fmtAmt(v) { return v == null ? '—' : (isFinite(v) ? '₹' + Math.round(v).toLocaleString('en-IN') : '—'); }
    function parseAmt(tok) {
      if (tok == null) return null;
      var neg = /\(.*\)/.test(tok), t = String(tok).replace(/[^0-9.\-]/g, '');
      if (!t || t === '-' || t === '.') return null;
      var v = Math.abs(parseFloat(t));
      return isFinite(v) ? (neg ? -v : v) : null;
    }
    function grabAmount(text, pats, min, max) {
      min = min == null ? 100 : min; max = max == null ? 1e10 : max;
      for (var i = 0; i < pats.length; i++) {
        var re = new RegExp(pats[i].source, (pats[i].flags || '').replace('g', '') + 'g');
        var m, guard = 0;
        while ((m = re.exec(text)) && guard++ < 8) {
          var tail = text.slice(m.index + m[0].length, m.index + m[0].length + 170);
          var nre = /(?:\u20b9|Rs\.?|INR)?\s*\(?-?\d[\d,]*(?:\.\d{1,2})?\)?/g, nm, got = 0;
          while ((nm = nre.exec(tail)) && got++ < 8) {
            var v = parseAmt(nm[0]);
            if (v == null || v < min || v > max) continue;
            var bare = nm[0].replace(/[^0-9]/g, '');
            if (v >= 1900 && v <= 2100 && min < 1900 && bare.length === 4) continue;
            return v;
          }
        }
      }
      return null;
    }
    function grabMax(text, pats, min, max) {
      var best = null;
      for (var i = 0; i < pats.length; i++) {
        var re = new RegExp(pats[i].source, (pats[i].flags || '').replace('g', '') + 'g');
        var m, guard = 0;
        while ((m = re.exec(text)) && guard++ < 8) {
          var tail = text.slice(m.index + m[0].length, m.index + m[0].length + 130);
          var nre = /(?:\u20b9|Rs\.?|INR)?\s*\(?-?\d[\d,]*(?:\.\d{1,2})?\)?/g, nm, got = 0;
          while ((nm = nre.exec(tail)) && got++ < 4) {
            var v = parseAmt(nm[0]);
            if (v != null && v >= min && v <= max && (best == null || v > best)) best = v;
            if (got >= 1) break;
          }
        }
      }
      return best;
    }
    function parseForm16Text(raw) {
      var text = String(raw || '').replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ');
      var found = {};
      found.form16 = /form\s*16\b/i.test(text);
      found.form16a = /form\s*16\s*a\b/i.test(text);
      found.partA = /part\s*a\b/i.test(text);
      found.partB = /part\s*b\b/i.test(text);
      found.pan = (text.match(/\b([A-Z]{5}[0-9]{4}[A-Z])\b/) || [])[1] || null;
      found.tan = (text.match(/\b([A-Z]{4}[0-9]{5}[A-Z])\b/) || [])[1] || null;
      found.gross = grabAmount(text, [
        /gross\s+salary/i,
        /salary\s+as\s+per\s+provisions\s+contained\s+in\s+section\s*17\s*\(?\s*1\s*\)?/i,
        /section\s*17\s*\(?\s*1\s*\)?/i,
        /total\s+salary/i
      ], 10000, 5e9);
      found.exempt10 = grabAmount(text, [
        /allowances?\s+to\s+the\s+extent\s+exempt\s+under\s+section\s*10/i,
        /exemptions?\s+under\s+section\s*10/i,
        /less\s*:?\s*allowances?\s+to\s+the\s+extent\s+exempt/i,
        /exempt\s+allowances?\s+u\/s\s*10/i
      ], 100, 5e9);
      found.standard = grabAmount(text, [/standard\s+deduction/i, /section\s*16\s*\(?\s*ia\s*\)?/i], 1000, 500000);
      found.profTax = grabAmount(text, [/professional\s+tax/i, /tax\s+on\s+employment/i, /section\s*16\s*\(?\s*iii\s*\)?/i], 0, 500000);
      found.taxable = grabAmount(text, [/total\s+taxable\s+income/i, /net\s+taxable\s+income/i, /taxable\s+income\s+total/i, /taxable\s+salary/i], 100, 5e9);
      found.c80 = grabAmount(text, [/\b80\s*c\b/i, /section\s*80\s*c\b/i], 0, 3000000);
      found.d80 = grabAmount(text, [/\b80\s*d\b/i], 0, 500000);
      found.nps = grabAmount(text, [/80\s*ccd\s*\(?\s*01?\s*b?\s*\)?/i, /80\s*ccd\s*\(?\s*1\s*\)?/i], 0, 1000000);
      found.home = grabAmount(text, [/24\s*\(?\s*b\s*\)?\s*(?:of|interest|on)?\s*(?:the\s+)?act/i, /interest\s+on\s+(?:borrowed\s+)?capital/i, /income\s+from\s+house\s+property/i], 0, 3000000);
      found.tds = grabMax(text, [/total\s+amount\s+of\s+tax\s+deducted/i, /total\s+tax\s+deducted/i, /total\s+tds/i, /tax\s+deducted\s+at\s+source/i, /amount\s+of\s+tax\s+deducted/i], 0, 5e9);
      found.taxPayable = grabAmount(text, [/total\s+tax\s+payable/i, /net\s+tax\s+payable/i, /tax\s+payable\s+after\s+rebate/i], 0, 5e9);
      return { found: found, text: text };
    }
    function setF16Input(id, v) {
      var inp = $('#' + id); if (!inp || v == null || !isFinite(v)) return false;
      inp.value = String(Math.round(v));
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    }
    function analyseF16File(file) {
      var out = $('#f16UpOut');
      if (!out) return;
      var sizeKb = Math.max(1, Math.round(file.size / 1024));
      if (file.size > 20 * 1024 * 1024) {
        out.innerHTML = '<p class="tx-up-msg is-err">That file is larger than 20 MB. Upload a single Form 16 PDF (Part A + Part B) under 20 MB.</p>';
        return;
      }
      out.innerHTML = '<p class="tx-up-msg"><b>' + esc(file.name) + '</b> · reading ' + sizeKb + ' KB locally…</p>';
      readF16File(file).then(function (res) {
        var p = parseForm16Text(res.text), f = p.found;
        var hasAny = ['gross', 'exempt10', 'standard', 'taxable', 'tds', 'c80', 'd80', 'nps', 'home', 'profTax'].some(function (k) { return f[k] != null; });
        if (!res.text || res.text.replace(/\s/g, '').length < 20) {
          out.innerHTML = '<p class="tx-up-msg is-err"><b>' + esc(file.name) + '</b> has no selectable text. The PDF may be a scan or image; automatic reading is not possible — enter the figures from the decoder below.</p>';
          return;
        }
        if (!hasAny) {
          out.innerHTML = '<p class="tx-up-msg is-err"><b>' + esc(file.name) + '</b> was read (' + res.pages + ' pages) but no salary or TDS totals were recognised. It may be a scanned or unusual format — check the decoder fields manually.</p>';
          return;
        }
        // apply the parsed figures to the decoder (do not overwrite fields that were not found)
        var applied = [];
        if (setF16Input('f16Gross', f.gross)) applied.push('gross salary');
        if (setF16Input('f16Tds', f.tds)) applied.push('TDS');
        if (setF16Input('f16C80', f.c80)) applied.push('80C');
        if (setF16Input('f16D80', f.d80)) applied.push('80D');
        if (setF16Input('f16Nps', f.nps)) applied.push('NPS');
        if (setF16Input('f16Home', f.home)) applied.push('home-loan interest');
        if (setF16Input('f16Other', null)) { /* noop */ }
        updateF16();
        // winner figures from the freshly updated decoder
        var v = { grossSalary: C.num($('#f16Gross').value), basic: C.num($('#f16Basic').value), hraRec: C.num($('#f16Hra').value), rent: C.num($('#f16Rent').value), metro: $('#txMetro') && $('#txMetro').checked, c80: C.num($('#f16C80').value), d80: C.num($('#f16D80').value), nps: C.num($('#f16Nps').value), home: C.num($('#f16Home').value), other: C.num($('#f16Other') ? $('#f16Other').value : 0) };
        var t = inputsToTaxable(v), o = taxRegime('old', t.oldTaxable, 0), n = taxRegime('new', t.newTaxable);
        var win = n.total <= o.total ? n : o, winName = n.total <= o.total ? 'New regime' : 'Old regime';
        var tdsIn = f.tds != null ? f.tds : C.num($('#f16Tds').value);
        var balance = tdsIn - win.total;
        var kv = function (k, val) { return val == null ? '' : '<div class="tx-up-kv"><span>' + esc(k) + '</span><b>' + fmtAmt(val) + '</b></div>'; };
        var docLabel = f.form16a ? 'Form 16A' : f.form16 ? 'Form 16' : (/26as/i.test(p.text) ? 'Form 26AS' : /\bAIS\b/i.test(p.text) ? 'AIS' : 'Statement');
        var grid = kv('Gross salary', f.gross) + kv('Exempt u/s 10', f.exempt10) + kv('Standard deduction', f.standard) + kv('Taxable income', f.taxable) + kv('TDS deducted', f.tds) + kv('Tax payable (PDF)', f.taxPayable);
        var flags = [];
        if (f.partA || f.partB) flags.push('Detected ' + [f.partA ? 'Part A' : '', f.partB ? 'Part B' : ''].filter(Boolean).join(' + ') + (f.pan ? ' · PAN ' + f.pan : '') + (f.tan ? ' · TAN ' + f.tan : '') + '.');
        flags.push('Applied to the decoder: ' + (applied.length ? applied.join(', ') : 'no matching decoder fields') + '. Regime result recomputed from the decoder values.');
        if (f.gross == null) flags.push('Gross salary was not recognised — check Part B line 1(a) and enter it manually below.');
        if (f.tds == null) flags.push('Total TDS was not recognised — read Part A / Form 26AS and enter it manually below.');
        flags.push('Automatic reading can miss or misread lines. Always verify every figure against your PDF before filing.');
        var resHtml = '<div class="tx-up-file"><b>' + esc(file.name) + '</b><span>' + sizeKb + ' KB' + (res.pages ? ' · ' + res.pages + ' pages' : '') + '</span></div>' +
          '<div class="tx-up-msg"><b>' + docLabel + ' analysed</b> · ' + (applied.length ? 'decoder updated' : 'preview only') + '. ' + winName + ' wins: tax ' + fmtAmt(win.total) + ' against ' + fmtAmt(tdsIn) + ' TDS' + (balance > 500 ? ' — refund ' + fmtAmt(balance) : balance < -500 ? ' — payable ' + fmtAmt(-balance) : ' — balanced') + '.</div>' +
          (grid ? '<div class="tx-up-grid">' + grid + '</div>' : '') +
          '<ul class="tx-up-flags">' + flags.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
          '<div class="tx-up-actions"><a class="ab-btn ab-btn-sm" href="#f16Gross">Review decoder fields</a></div>';
        out.innerHTML = resHtml;
      }).catch(function (e) {
        out.innerHTML = '<p class="tx-up-msg is-err">Could not analyse <b>' + esc(file.name) + '</b>: ' + esc((e && e.message) || 'unknown error') + '. Check the file is a text-based PDF or paste the figures into the decoder below.</p>';
      });
    }
    function wireF16Upload() {
      var inp = $('#f16File'); if (!inp) return;
      inp.addEventListener('change', function () { var f = inp.files && inp.files[0]; if (f) analyseF16File(f); });
      var drop = $('#f16Drop');
      if (drop) {
        ['dragover', 'dragenter'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('is-over'); }); });
        ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('is-over'); }); });
        drop.addEventListener('drop', function (e) {
          var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
          if (f) analyseF16File(f);
        });
      }
    }
    function renderSteps() {
      var host = $('#f16Steps'); if (!host) return;
      host.innerHTML = F16_STEPS.map(function (s, i) {
                return '<div class="ab-card ab-rail-card f16-step"><span class="f16-step-n" aria-hidden="true">' + (i + 1) + '</span><b class="f16-step-t">' + esc(s.t) + '</b><span class="f16-step-d">' + esc(s.d) + '</span>' + (s.link ? '<a class="f16-step-l" href="' + s.link + '"' + (s.link.indexOf('http') === 0 ? ' target="_blank" rel="noopener noreferrer"' : ' data-close-on-nav') + '>Open <span aria-hidden="true">→</span></a>' : '') + '</div>';
      }).join('');
      C.initCarousels(el);
    }
    function checklistState() {
      var saved = {};
      try { saved = JSON.parse(localStorage.getItem('sh-f16-checklist') || '{}'); } catch (e) { saved = {}; }
      return CHECKLIST.map(function (x, i) { return { label: x[0], tip: x[1], done: !!saved[i] }; });
    }
    function renderChecklist() {
      var host = $('#f16Checklist'); if (!host) return;
      host.innerHTML = checklistState().map(function (x, i) {
        return '<label class="ab-compare-toggle" style="align-items:flex-start;gap:8px"><input type="checkbox" data-chk="' + i + '"' + (x.done ? ' checked' : '') + '> <span><span style="font-weight:600">' + esc(x.label) + '</span><br><span class="ab-small ab-muted">' + esc(x.tip) + '</span></span></label>';
      }).join('');
      var done = checklistState().filter(function (x) { return x.done; }).length, pct = Math.round(done / CHECKLIST.length * 100);
      var ring = $('#f16Ring'); if (ring) { ring.textContent = pct + '%'; ring.style.background = 'conic-gradient(var(--ab-teal) ' + pct * 3.6 + 'deg, var(--ab-border) 0deg)'; ring.style.color = pct >= 40 ? 'var(--ab-teal)' : 'var(--ab-muted)'; }
      var note = $('#f16RingNote'); if (note) note.textContent = done + ' of ' + CHECKLIST.length + ' ready';
    }
    function saveChecklist(i, on) {
      try {
        var saved = JSON.parse(localStorage.getItem('sh-f16-checklist') || '{}');
        if (on) saved[i] = 1; else delete saved[i];
        localStorage.setItem('sh-f16-checklist', JSON.stringify(saved));
      } catch (e) { /* private mode: progress simply not persisted */ }
      renderChecklist();
    }
    var F16_FAQ = [
      { q: 'What is the difference between Form 16 Part A and Part B?',
        a: 'Part A is the TDS certificate your employer generates on TRACES: it lists quarterly income-tax deducted under section 192, the employer\'s TAN and your PAN. Part B is the annexure prepared by the employer: gross salary under 17(1), exempt allowances under section 10, the standard deduction under 16(ia), professional tax, and Chapter VI-A deductions. Your ITR salary figures should trace exactly to Part B, and your TDS credit to Part A — cross-checked with 26AS.' },
      { q: 'When can a salaried person just file ITR-1 Sahaj in FY 2026-27?',
        a: 'When you are a resident with total income up to ₹50 lakh from salary or pension, up to two house properties, other sources like interest and dividends, listed-equity long-term gains under section 112A up to ₹1.25 lakh, and agricultural income up to ₹5,000. You cannot use ITR-1 if you have any short-term capital gains, 112A gains above ₹1.25 lakh, business or professional income, foreign assets, are a company director or held unlisted equity shares, or are (but not ordinarily) resident. The two-house-property and ITR-1 LTCG relaxations apply from AY 2026-27 as notified.' },
      { q: 'Why do I owe extra tax after switching jobs mid-year?',
        a: 'Each employer applies the standard deduction and the initial lower tax slabs to salary paid by them alone, so both Form 16s understate what tax should total to on the combined salary. In your ITR, gross salaries add up but you get only one standard deduction and one set of slab thresholds, so the reconciled tax is usually higher than the sum of TDS — pay the difference as self-assessment tax before filing to avoid 234B/234C interest.' },
      { q: 'Which AIS or 26AS differences trigger a notice under section 143(1)?',
        a: 'The department\'s CPC runs the same figures you enter: salary reported by employers, TDS credits, and high-value interest/dividends reported by banks and companies. A 143(1) intimation is generated when your returned figures don\'t match — unreported FD interest and dividends, TDS claimed that 26AS doesn\'t show, or salary lower than the employer\'s AIS filings. Small timing differences are routine; large unexplained gaps get adjusted or queried.' },
      { q: 'What happens if I file my ITR but forget to e-verify it?',
        a: 'An unverified return is treated as not filed at all — no processing, no refund. You must e-verify within 30 days of filing, most simply with the Aadhaar OTP on the e-filing portal, or via net-banking/ATM. If the deadline passes you would have to file a condonation request, so treat e-verification as the last step of filing, not an option.' }
    ];
    function renderFaq16() {
      var host = $('#f16Faq'); if (!host) return;
      txFaq('f16Faq', F16_FAQ, 'f16', [{ id: 'c1', label: 'Part A & B' }, { id: 'c2', label: 'ITR forms' }, { id: 'c3', label: 'Job switch' }, { id: 'c4', label: 'Notices & e-verify' }], ['c1', 'c2', 'c3', 'c4', 'c4'], 'Form 16 FAQ categories');
    }
    function injectF16Css() {
      if (document.getElementById('sh-f16-workspace-css')) return;
      var s = document.createElement('style'); s.id = 'sh-f16-workspace-css';
      s.textContent = '#bankingDash .f16-topbar{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:10px;margin:0 0 18px}' +
        '#bankingDash .ab-head.is-center{flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:8px;margin:6px 0 20px}' +
        '#bankingDash .ab-head.is-center #txSub:empty{display:none}' +
        '#bankingDash .f16-tabs{display:inline-flex;align-items:center;gap:4px;padding:4px;max-width:100%;overflow-x:auto;scrollbar-width:none;border:1px solid var(--ab-border);border-radius:999px;background:var(--ab-canvas);box-shadow:var(--ab-shadow-sm)}' +
        '#bankingDash .f16-tabs::-webkit-scrollbar{display:none}' +
        '#bankingDash .f16-tab{appearance:none;border:1px solid transparent;border-radius:999px;background:transparent;color:var(--ab-muted);font-size:13px;font-weight:600;padding:7px 14px;white-space:nowrap;cursor:pointer;transition:color .18s var(--ab-ease),background .18s var(--ab-ease),box-shadow .18s var(--ab-ease)}' +
        '#bankingDash .f16-tab:hover{color:var(--ab-text)}' +
        '#bankingDash .f16-tab[aria-selected="true"]{background:var(--ab-card);border-color:var(--ab-border);color:var(--ab-text);box-shadow:var(--ab-shadow-sm)}' +
        'html[data-theme="dark"] #bankingDash .f16-tab[aria-selected="true"]{background:rgba(255,255,255,.10);border-color:rgba(255,255,255,.16);box-shadow:none}' +
        '#bankingDash .f16-grid{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:16px;align-items:stretch}' +
        '#bankingDash .f16-card{display:flex;flex-direction:column;gap:12px;padding:20px;min-width:0;border:1px solid var(--ab-border);border-radius:var(--ab-radius-lg);background:var(--ab-glass);-webkit-backdrop-filter:var(--ab-blur);backdrop-filter:var(--ab-blur);box-shadow:var(--ab-shadow-glass)}' +
        '#bankingDash .f16-col{display:flex;flex-direction:column;gap:16px}' +
        '#bankingDash .f16-c3{grid-column:span 3}#bankingDash .f16-c4{grid-column:span 4}#bankingDash .f16-c5{grid-column:span 5}' +
        '#bankingDash .f16-c6{grid-column:span 6}#bankingDash .f16-c7{grid-column:span 7}#bankingDash .f16-c12{grid-column:span 12}' +
        '@media (max-width:1040px){#bankingDash .f16-c3,#bankingDash .f16-c4,#bankingDash .f16-c5,#bankingDash .f16-c6,#bankingDash .f16-c7{grid-column:span 12}' +
        '#bankingDash .f16-card[style*="repeat(3"]{grid-template-columns:repeat(2,minmax(0,1fr))!important}}' +
        '@media (max-width:560px){#bankingDash .f16-card[style*="repeat(3"]{grid-template-columns:1fr!important}}' +
        '#bankingDash .f16-hero{justify-content:flex-start;border-color:rgba(255,255,255,.14);background:linear-gradient(152deg,#0F172A 0%,#111C33 55%,#0B1220 100%);color:#F8FAFC;box-shadow:0 22px 48px -24px rgba(15,23,42,.55),inset 0 1px 0 rgba(255,255,255,.16)}' +
        '#bankingDash .f16-hero-top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px}' +
        '#bankingDash .f16-hero-badge{display:inline-flex;align-items:center;padding:4px 11px;border-radius:999px;background:rgba(255,255,255,.10);color:#5EEAD4;font-size:10.5px;font-weight:800;letter-spacing:.09em;text-transform:uppercase}' +
        '#bankingDash .f16-hero-badge.is-refund{color:#4ADE80}#bankingDash .f16-hero-badge.is-due{color:#FDA4AF}' +
        '#bankingDash .f16-hero-win{font-size:12.5px;font-weight:600;color:#CBD5E1}' +
        '#bankingDash .f16-hero-amt{font-size:clamp(28px,3.2vw,42px);font-weight:700;line-height:1.05;letter-spacing:-.02em;color:#fff}' +
        '#bankingDash .f16-hero-sub{font-size:13px;line-height:1.55;color:#CBD5E1}' +
        '#bankingDash .f16-hero-foot{display:flex;margin-top:auto;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding-top:14px;border-top:1px solid rgba(255,255,255,.12)}' +
        '#bankingDash .f16-hero-k{display:block;font-size:10.5px;letter-spacing:.09em;text-transform:uppercase;color:#94A3B8}' +
        '#bankingDash .f16-hero-save{font-size:17px;font-weight:700;color:#4ADE80}' +
        '#bankingDash .f16-hero-btn{appearance:none;border:0;border-radius:999px;background:#fff;color:#0F172A;font-size:12.5px;font-weight:700;padding:9px 16px;cursor:pointer;transition:background .18s var(--ab-ease)}' +
        '#bankingDash .f16-hero-btn:hover{background:#D2D2D7}' +
        '#bankingDash .f16-stat{padding:11px 13px;border:1px solid var(--ab-border);border-radius:14px;background:var(--ab-canvas)}' +
        '#bankingDash .f16-stat-k{font-size:11.5px;font-weight:600;color:var(--ab-muted)}' +
        '#bankingDash .f16-stat-v{margin-top:3px;font-size:20px;font-weight:700;letter-spacing:-.01em;color:var(--ab-text)}' +
        '#bankingDash .f16-stat-s{font-size:11px;color:var(--ab-muted)}' +
        '#bankingDash .f16-stat--indigo{border-color:transparent;background:var(--ab-indigo-soft)}' +
        '#bankingDash .f16-stat--indigo .f16-stat-k,#bankingDash .f16-stat--indigo .f16-stat-v{color:var(--ab-ink-indigo)}' +
        '#bankingDash .f16-where{display:grid;gap:9px;margin:0;padding:0;list-style:none}' +
        '#bankingDash .f16-where li{display:grid;gap:1px;padding-left:11px;border-left:2px solid var(--ab-border-strong)}' +
        '#bankingDash .f16-where b{font-size:12px;color:var(--ab-text)}' +
        '#bankingDash .f16-where span{font-size:11.5px;line-height:1.5;color:var(--ab-muted)}' +
        '#bankingDash #txF16Out{display:grid;gap:10px}' +
        '#bankingDash #txBody .ab-kpi-v{font-size:19px}' +
        '#bankingDash .f16-stats{display:grid;gap:10px}' +
        '#bankingDash #txBody .ab-card{background:var(--ab-glass);border:1px solid var(--ab-border);border-radius:var(--ab-radius-lg);padding:20px;box-shadow:var(--ab-shadow-glass);-webkit-backdrop-filter:var(--ab-blur);backdrop-filter:var(--ab-blur)}' +
        '#bankingDash #txBody .ab-card .ab-card{background:var(--ab-canvas);box-shadow:none;-webkit-backdrop-filter:none;backdrop-filter:none}' +
        '#bankingDash .f16-card .ab-card{background:var(--ab-canvas);border-radius:var(--ab-radius);padding:14px;box-shadow:none;-webkit-backdrop-filter:none;backdrop-filter:none}' +
        '#bankingDash #txBody .ab-btn-sm{border-radius:999px}' +
        '#bankingDash #txBody .ab-tool-grid[style*="repeat(5"]{grid-template-columns:repeat(3,minmax(0,1fr))!important}' +
        '#bankingDash #f16Steps .ab-rail-card{display:flex;flex-direction:column;gap:4px}' +
        '#bankingDash .f16-verdict{padding:11px 14px;border:1px solid color-mix(in srgb, var(--ab-teal) 32%, transparent);border-radius:14px;background:var(--ab-teal-soft);font-size:13px;font-weight:600;color:var(--ab-text)}' +
        '#bankingDash .f16-panel>.f16-grid{margin-top:0}';
      document.head.appendChild(s);
    }
    var F16_TABS = ['overview', 'reconcile', 'itr', 'receipts'];
    function f16Tab(key, focus) {
      F16_TABS.forEach(function (k) {
        var t = $('#f16t-' + k), p = $('#f16p-' + k);
        if (!t || !p) return;
        var on = k === key;
        t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1;
        if (on) p.removeAttribute('hidden'); else p.setAttribute('hidden', '');
        if (on && focus) t.focus();
        if (on) { var box = t.parentNode, br = box.getBoundingClientRect(), tr = t.getBoundingClientRect(); if (tr.left < br.left || tr.right > br.right) box.scrollLeft += (tr.left - br.left) - 8; }
      });
      // charts and the step rail only measure correctly once their panel is visible
      if (key === 'overview') updateF16();
      else if (key === 'itr') { C.initCarousels(el); renderChecklist(); }
    }
    function injectSchema16() {
      if (document.getElementById('sh-f16-jsonld')) return;
      var graph = [
        { '@type': 'WebApplication', name: 'Form 16 Helper & ITR Workbench — SaralHelp', url: 'https://saralhelp.com/finance/#tax/form-16',
          applicationCategory: 'FinanceApplication', operatingSystem: 'Web', isAccessibleForFree: true,
          offers: { '@type': 'Offer', price: 0, priceCurrency: 'INR' },
          description: 'Decode Form 16 Part A and Part B, reconcile TDS against AIS and Form 26AS with a 143(1) notice-risk detector, find your ITR form (ITR-1 Sahaj to ITR-4 Sugam) for FY 2026-27, merge multiple Form 16s after a job switch, and track a filing checklist — entirely in the browser.' },
        { '@type': 'HowTo', name: 'How to file your ITR as a salaried taxpayer (FY 2026-27)',
          step: F16_STEPS.map(function (s, i) {
            return { '@type': 'HowToStep', position: i + 1, name: s.t, text: s.d };
          }) },
        { '@type': 'FAQPage', mainEntity: F16_FAQ.map(function (x) { return { '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } }; }) }
      ];
      var s = document.createElement('script');
      s.id = 'sh-f16-jsonld'; s.type = 'application/ld+json';
      s.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
      document.head.appendChild(s);
    }
    function updateF16() {
      if (!$('#f16Gross')) return;
      var v = { grossSalary: C.num($('#f16Gross').value), basic: C.num($('#f16Basic').value), hraRec: C.num($('#f16Hra').value), rent: C.num($('#f16Rent').value), metro: $('#txMetro').checked, c80: C.num($('#f16C80').value), d80: C.num($('#f16D80').value), nps: C.num($('#f16Nps').value), home: C.num($('#f16Home').value), otherIncome: C.num($('#f16Other').value) };
      var t = inputsToTaxable(v), o = taxRegime('old', t.oldTaxable, 0), n = taxRegime('new', t.newTaxable);
      var caps = rules.old_regime.deduction_caps, warnings = [];
      if (v.c80 > caps['80C']) warnings.push('80C entered ₹' + v.c80.toLocaleString('en-IN') + ' exceeds the ₹1.5L cap; only ₹1.5L counted.');
      if (v.d80 > caps['80D']) warnings.push('80D entered exceeds the ₹25,000 cap (senior-citizen higher limits not modelled).');
      if (v.nps > caps['80CCD1B']) warnings.push('NPS 80CCD(1B) entered exceeds the ₹50,000 cap.');
      if (v.home > caps.home_loan_interest) warnings.push('Home-loan interest exceeds the ₹2L cap for self-occupied property.');
      var tdsIn = Math.max(0, C.num($('#f16Tds').value));
      var winner = n.total <= o.total ? n : o, wname = n.total <= o.total ? 'new' : 'old';
      var balance = (tdsIn + 0) - winner.total;
      var badge = $('#f16HeroBadge'), amt = $('#f16HeroAmt'), sub = $('#f16HeroSub'), win = $('#f16HeroWinner'), save = $('#f16HeroSavings');
      var isRefund = balance > 500, isDue = balance < -500, rname = wname === 'new' ? 'New' : 'Old';
      if (amt) amt.textContent = isRefund ? money(balance) : isDue ? money(-balance) : '₹0';
      if (badge) { badge.textContent = isRefund ? 'Tax refund due' : isDue ? 'Self-assessment payable' : 'Zero balance — ready to file'; badge.className = 'f16-hero-badge ' + (isRefund ? 'is-refund' : isDue ? 'is-due' : 'is-zero'); }
      if (win) win.textContent = rname + ' regime wins';
      if (sub) sub.textContent = rname + ' regime tax is ' + money(winner.total) + ' against ' + money(tdsIn) + ' TDS on record.';
      if (save) save.textContent = money(Math.abs(o.total - n.total));
      if ($('#f16SnapNew')) {
        $('#f16SnapNew').textContent = money(n.total); $('#f16SnapNewT').textContent = 'Taxable ' + money(t.newTaxable);
        $('#f16SnapOld').textContent = money(o.total); $('#f16SnapOldT').textContent = 'Taxable ' + money(t.oldTaxable);
        $('#f16SnapHra').textContent = money(t.hraEx);
      }
      $('#txF16Out').innerHTML = '<div class="f16-verdict">' + (n.total <= o.total ? 'New regime is lower by ' + money(o.total - n.total) + '.' : 'Old regime is lower by ' + money(n.total - o.total) + ' with these deductions.') + '</div>' +
        (warnings.length ? '<div class="ab-alert ab-alert-amber"><div><strong>Deduction caps applied:</strong><br>' + warnings.map(esc).join('<br>') + '</div></div>' : '');
      drawFall(v, t, o); drawTdsBar(tdsIn, winner, wname);
      if ($('#f16AisSal')) updateMismatch();
    }
    function drawFall(v, t, o) {
      var cv = document.getElementById('f16Fall'); if (!root.Chart || !cv) return;
      killChart('fall');
      var col = themeColors();
      // floating bars: each step spans [previous level, new level] (rose = outflow, indigo = arrive at taxable)
      var gross = Math.max(0, v.grossSalary);
      var afterHra = gross, deductions = Math.min(t.hraEx, gross) + t.deductionsUsed;
      var taxable = t.oldTaxable;
      var rows = [
        { label: 'Gross', lo: 0, hi: gross, color: col.indigo },
        { label: 'Exempt + ded.', lo: Math.max(0, gross - deductions), hi: gross, color: col.rose },
        { label: 'Taxable', lo: 0, hi: taxable, color: col.amber }
      ];
      charts.fall = new root.Chart(cv, {
        type: 'bar',
        data: { labels: rows.map(function (r) { return r.label; }), datasets: [{ data: rows.map(function (r) { return [r.lo, r.hi]; }), backgroundColor: rows.map(function (r) { return r.color; }), borderRadius: 4, borderSkipped: false, maxBarThickness: 44 }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { var r = rows[c.dataIndex]; return r.label + ': ' + money(r.hi) + (r.label === 'Exempt + ded.' ? ' (−' + money(r.hi - r.lo) + ')' : ''); } } } },
          scales: { x: { ticks: { color: col.muted, font: { size: 10 } }, grid: { display: false } }, y: { ticks: { color: col.muted, callback: function (val) { return '₹' + (val / 100000) + 'L'; }, font: { size: 10 } }, grid: { color: col.grid } } } }
      });
    }
    function drawTdsBar(tds, winner, wname) {
      var cv = document.getElementById('f16TdsBar'); if (!root.Chart || !cv) return;
      killChart('tdsbar');
      var col = themeColors();
      charts.tdsbar = new root.Chart(cv, {
        type: 'bar',
        data: { labels: ['TDS paid', 'Actual liability (' + wname + ')'], datasets: [{ data: [Math.round(tds), Math.round(winner.total)], backgroundColor: [col.teal, tds >= winner.total ? col.teal : col.rose], borderRadius: 4, maxBarThickness: 44 }] },
        options: { responsive: true, maintainAspectRatio: false, indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { return money(c.raw); } } } }, scales: { x: { ticks: { color: col.muted, font: { size: 9 }, callback: function (val) { return '₹' + (val / 1000) + 'k'; } }, grid: { color: col.grid } }, y: { ticks: { color: col.muted, font: { size: 11 } }, grid: { display: false } } } }
      });
    }
    function updateMismatch() {
      var out = $('#f16MismatchOut'); if (!out) return;
      var aisSal = C.num($('#f16AisSal').value), t26 = C.num($('#f16AisTds').value), aisInt = C.num($('#f16AisInt').value), aisDiv = C.num($('#f16AisDiv').value);
      var f16Sal = C.num($('#f16Gross').value), f16Tds = Math.max(0, C.num($('#f16Tds').value)), f16Other = C.num($('#f16Other').value);
      // Two-employer SD duplication is flagged by the consolidator; the detector checks the 4 figures here.
      var flags = [];
      if (aisSal > 0 && Math.abs(aisSal - f16Sal) > 1000) flags.push({ t: 'Gross salary mismatch', d: 'Form 16 shows ' + money(f16Sal) + ' but AIS reports ' + money(aisSal) + '. If you earned arrears, bonus revisions or had a second employer not in this Form 16, include them in the ITR — or your salary figure gets auto-adjusted under 143(1).', sev: 2 });
      if (t26 > 0 && Math.abs(t26 - f16Tds) > 100) flags.push({ t: 'TDS credit mismatch', d: 'Form 16 TDS ' + money(f16Tds) + ' vs 26AS ' + money(t26) + '. Claim only what 26AS actually shows; excess TDS claims are the most common refund-freeze reason.', sev: 2 });
      var unreported = aisInt + aisDiv - f16Other;
      if (unreported > 500) flags.push({ t: 'Unreported interest / dividends', d: 'AIS shows ' + money(aisInt + aisDiv) + ' of interest and dividends but only ' + money(f16Other) + ' is entered as other income. Add about ' + money(unreported) + ' under other sources — bank-reported interest is the top 143(1) trigger.', sev: 2 });
      var sev = flags.length === 0 ? 0 : flags.some(function (x) { return x.sev === 2; }) && flags.length > 1 ? 2 : 1;
      var verdict = flags.length === 0
        ? '<div class="ab-verdict" style="border-color:var(--ab-teal)"><strong>Low risk / clean ✓</strong> — Form 16, AIS and 26AS agree on every trigger. File with confidence.</div>'
        : flags.length === 1 && sev === 1
          ? '<div class="ab-verdict" style="border-color:var(--ab-amber)"><strong>Medium — reconcile before filing</strong> — one flag found; steps below fix it in minutes.</div>'
          : '<div class="ab-verdict" style="border-color:var(--ab-rose)"><strong>High — action needed</strong> — ' + flags.length + ' triggers are live; correcting the return now beats answering a 143(1) intimation later.</div>';
      out.innerHTML = verdict + (flags.length ? '<div class="ab-result-rows" style="margin-top:10px">' + flags.map(function (x) { return '<div><span style="font-weight:600;color:var(--ab-text)">' + esc(x.t) + '</span>' + '' + '</div><div class="ab-small ab-muted" style="display:block;margin:4px 0 10px;max-width:640px">' + esc(x.d) + '</div>'; }).join('') + '</div>' : '');
    }
    function updateItr() {
      var out = $('#f16ItrOut'); if (!out) return;
      var sal = $('#itrSal').checked, hpMore = $('#itrHPmore').checked, cg = $('#itrCG').checked, biz = $('#itrBiz').checked, pres = $('#itrPres').checked, lo = $('#itrLo').checked, hp2 = $('#itrHP2').checked;
      var form, why, sched;
      if (lo && biz) { form = 'ITR-3'; why = 'business income plus foreign assets, directorship or unlisted shares require the full ITR-3 — ITR-4 has no foreign-asset schedule.'; sched = 'Business schedules (BP, P&L, Balance Sheet) plus foreign-asset schedule FA and the schedules that otherwise apply.'; }
      else if (biz && !pres) { form = 'ITR-3'; why = 'business or professional income on regular books is outside both ITR-1 and the presumptive ITR-4.'; sched = 'Schedules BP, P&L and Balance Sheet, plus salary/HP/CG schedules that apply.'; }
      else if (biz) { form = 'ITR-4 (Sugam)'; why = 'presumptive business income under 44AD/44ADA keeps you in the simplified return.'; sched = 'Schedule 44AD/44ADA presumptive turnover table plus salary and house-property schedules if applicable.'; }
      else if (lo || cg || hpMore || !sal) { form = 'ITR-2'; why = lo ? 'foreign assets, directorship or unlisted shares are mandatory ITR-2 triggers.' : cg ? 'capital gains outside the ITR-1 window (112A over ₹1.25L or any STCG) need ITR-2.' : hpMore ? 'more than two house properties need ITR-2.' : 'income beyond salary, pension, one or two house properties and other sources needs ITR-2.'; sched = 'Capital-gains schedules (CG), foreign-asset schedule FA, and one schedule per house property.'; }
      else { form = 'ITR-1 (Sahaj)'; why = 'resident salaried income within ₹50 lakh, up to two house properties and 112A LTCG up to ₹1.25 lakh are all ITR-1-eligible from AY 2026-27.'; sched = 'Salary schedule, house-property schedule (now up to 2), schedule 112A if you have listed-equity LTCG, and Chapter VI-A deductions.'; }
      out.innerHTML = '<div class="ab-verdict"><strong>File ' + esc(form) + '</strong> — ' + esc(why) + '<br><span class="ab-small ab-muted">' + esc(sched) + '</span></div>';
    }
    function updateConsol() {
      var out = $('#f16ConsolOut'); if (!out) return;
      var g1 = C.num($('#jsG1').value), g2 = C.num($('#jsG2').value);
      if (!g1 && !g2) { out.innerHTML = '<p class="ab-small ab-muted">Enter two employers to merge. (Use the decoder above for a single Form 16.)</p>'; return; }
      var t1 = Math.max(0, C.num($('#jsT1').value)), t2 = Math.max(0, C.num($('#jsT2').value));
      var totalGross = g1 + g2, tds = t1 + t2;
      var newTax = taxRegime('new', Math.max(0, totalGross - rules.new_regime.standard_deduction)).total;
      var oldTax = taxRegime('old', Math.max(0, totalGross - rules.old_regime.standard_deduction)).total;
      var winner = Math.min(newTax, oldTax), wname = newTax <= oldTax ? 'new' : 'old';
      var gap = winner - tds;
      // naive sum of what each employer's Form 16 computed (each got its own SD and slabs):
      var naive = taxRegime('new', Math.max(0, g1 - rules.new_regime.standard_deduction)).total + taxRegime('new', Math.max(0, g2 - rules.new_regime.standard_deduction)).total;
      var surprise = Math.max(0, winner - naive);
      out.innerHTML = '<div class="ab-grid-3">' +
        '<div class="ab-kpi" data-accent="indigo"><div class="ab-kpi-k">Merged gross / one SD</div><div class="ab-kpi-v">' + money(totalGross) + '</div><div class="ab-kpi-sub">single ' + (wname === 'new' ? '₹75,000' : '₹50,000') + ' standard deduction</div></div>' +
        '<div class="ab-kpi" data-accent="teal"><div class="ab-kpi-k">Correct tax (' + wname + ' regime)</div><div class="ab-kpi-v">' + money(winner) + '</div><div class="ab-kpi-sub">old ' + money(oldTax) + ' · new ' + money(newTax) + '</div></div>' +
        '<div class="ab-kpi" data-accent="rose"><div class="ab-kpi-k">Self-assessment payable</div><div class="ab-kpi-v">' + (gap > 0 ? money(gap) : 'Refund ' + money(-gap)) + '</div><div class="ab-kpi-sub">vs combined TDS ' + money(tds) + '</div></div></div>' +
        (surprise > 0 ? '<p class="ab-small" style="margin-top:8px;color:var(--ab-amber, #B45309)">≈ ' + money(surprise) + ' of the gap exists only because each Form 16 was computed standalone — schedule it as advance/self-assessment tax to stop 234B/234C adding interest.</p>' : '');
    }
    function exportPreFilingPdf() {
      if (!rules) { C.toast('Tool still loading — try again'); return; }
      var v = { grossSalary: C.num($('#f16Gross').value), basic: C.num($('#f16Basic').value), hraRec: C.num($('#f16Hra').value), rent: C.num($('#f16Rent').value), metro: $('#txMetro').checked, c80: C.num($('#f16C80').value), d80: C.num($('#f16D80').value), nps: C.num($('#f16Nps').value), home: C.num($('#f16Home').value), otherIncome: C.num($('#f16Other').value) };
      var calc = inputsToTaxable(v), o = taxRegime('old', calc.oldTaxable, 0), n = taxRegime('new', calc.newTaxable);
      var tds = Math.max(0, C.num($('#f16Tds').value)), adv = Math.max(0, C.num($('#trAdv').value));
      var wname = n.total <= o.total ? 'New' : 'Old';
      var bal = tds + adv - (n.total <= o.total ? n.total : o.total);
      var t = C.pdfOpen('ITR pre-filing summary — FY 2026-27 (AY 2027-28)', 'Figures keyed in from Form 16 / AIS. Indicative — verify against the income-tax portal.');
      if (!t) { C.toast('PDF library unavailable'); return; }
      C.pdfSection(t, 'Computation summary');
      C.pdfTable(t,
        [{ x: 40, w: 340, label: 'Item' }, { x: 380, w: 175, label: 'Amount', align: 'right' }],
        [
          ['Gross salary u/s 17(1)', rmoney(v.grossSalary)],
          ['HRA exemption (old regime)', rmoney(calc.hraEx)],
          ['Deductions claimed (80C/80D/80CCD1B/24b)', rmoney(calc.deductionsUsed - calc.hraEx)],
          ['Taxable — old regime', rmoney(calc.oldTaxable)],
          ['Taxable — new regime', rmoney(calc.newTaxable)],
          ['Tax — old regime (incl surcharge/cess)', rmoney(o.total)],
          ['Tax — new regime (incl surcharge/cess)', rmoney(n.total)],
          ['Recommended regime', wname],
          ['TDS on record (Part A) + advance tax', rmoney(tds + adv)],
          [bal > 500 ? 'Refund claimed' : bal < -500 ? 'Self-assessment payable' : 'Zero balance — ready to file', rmoney(Math.abs(bal))],
        ], { bold: function (r) { return r[0] === 'Recommended regime' || r[0] === 'Zero balance — ready to file'; } });
      var itrOut = document.getElementById('f16ItrOut');
      C.pdfSection(t, 'ITR form check');
      C.pdfLine(t, itrOut ? itrOut.textContent.replace(/\s+/g, ' ').slice(0, 420) : 'n/a', 9);
      C.pdfSection(t, 'Document checklist status');
      checklistState().forEach(function (x) { C.pdfLine(t, (x.done ? '[x] ' : '[ ] ') + x.label, 9); });
      C.pdfLine(t, 'Trust note: all figures computed in-browser; nothing was uploaded. Verify against the income-tax portal before filing.', 8.5);
      C.pdfFoot(t, 'Computed in-browser on saralhelp.com; nothing was uploaded.');
      t.doc.save('itr-pre-filing-summary-fy2026-27.pdf');
      C.toast('PDF downloaded');
    }function updateTr() {
      var out = $('#txTrOut'); if (!out) return;
      var liab = C.num($('#trLiab').value), tds = Math.max(0, C.num($('#trTds').value)), adv = Math.max(0, C.num($('#trAdv').value));
      var diff = liab - tds - adv;
      out.innerHTML = diff <= 0
        ? '<div class="ab-verdict" style="border-color:var(--ab-teal);color:var(--ab-teal)"><strong>Refund due: ' + money(-diff) + '</strong> — paid ' + money(tds + adv) + ' against a liability of ' + money(liab) + '. File your ITR to receive it.</div>'
        : '<div class="ab-verdict" style="border-color:var(--ab-rose);color:var(--ab-rose)"><strong>Self-assessment tax payable: ' + money(diff) + '</strong> — pay via Challan 280 (e-Pay Tax) before filing.</div>';
    }
    function exportRentReceipts() {
      var J = root.jspdf && root.jspdf.jsPDF;
      if (!J) { C.toast('PDF library unavailable'); return; }
      var tenant = ($('#rrTenant').value || '').trim(), landlord = ($('#rrLandlord').value || '').trim(), pan = ($('#rrPan').value || '').trim().toUpperCase();
      var rent = C.num($('#rrRent').value), addr = ($('#rrAddr').value || '').trim(), count = Math.min(12, Math.max(1, Math.floor(C.num($('#rrCount').value))));
      if (!tenant || !landlord || !rent) { C.toast('Fill tenant, landlord and monthly rent first'); return; }
      if (rent * count > 100000 && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)) { C.toast('Landlord PAN (format ABCDE1234F) is required when annual rent exceeds ₹1,00,000'); return; }
      var start = $('#rrStart').value ? new Date($('#rrStart').value + '-15') : new Date();
      var doc = new J({ unit: 'pt', format: 'a4' });
      for (var i = 0; i < count; i++) {
        var d = new Date(start.getFullYear(), start.getMonth() + i, 1);
        var label = d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
        if (i) doc.addPage();
        doc.setFontSize(16); doc.text('RENT RECEIPT', 297.5, 70, { align: 'center' });
        doc.setFontSize(10);
        doc.text('Received with thanks from ' + tenant, 60, 120);
        doc.text('the sum of ' + rmoney(rent) + ' (Rupees ' + numWords(rent) + ' only)', 60, 140);
        doc.text('towards rent of the premises at:', 60, 165);
        doc.text(doc.splitTextToSize(addr || '(address not provided)', 480), 60, 185);
        doc.text('Rent for the month of ' + label, 60, 235);
        doc.text('Date: ' + new Date(d.getFullYear(), d.getMonth() + 1, 0).toLocaleDateString('en-IN'), 60, 260);
        if (pan) doc.text("Landlord's PAN: " + pan, 60, 282);
        doc.text("Landlord's signature", 400, 360);
        doc.line(400, 352, 540, 352);
      }
      C.pdfFoot({ doc: doc }, 'Rent receipt generated free on saralhelp.com — 100% in your browser, nothing uploaded.');
      doc.save('rent-receipts.pdf');
      C.toast('PDF downloaded');
    }
    function updateRr() {
      var out = $('#txRrOut'); if (!out) return;
      var rent = C.num($('#rrRent').value), count = Math.min(12, Math.max(1, Math.floor(C.num($('#rrCount').value))));
      var annual = rent * count, pan = ($('#rrPan').value || '').trim().toUpperCase();
      var needPan = annual > 100000 && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan);
      out.innerHTML = '<p class="ab-small ' + (needPan ? 'ab-neg' : 'ab-muted') + '">' + count + ' receipt' + (count > 1 ? 's' : '') + ' × ' + money(rent) + ' = ' + money(annual) + ' total.' +
        (annual > 100000 ? ' Landlord PAN is mandatory above ₹1,00,000 annual rent.' : '') + (needPan ? ' Enter a valid PAN (ABCDE1234F) to enable the download.' : '') + '</p>';
    }

    // ---- GST Tools (v7: 10-tool suite, 2 tracks) ----
    var GST_STATES = { '01': 'Jammu & Kashmir', '02': 'Himachal Pradesh', '03': 'Punjab', '04': 'Chandigarh', '05': 'Uttarakhand', '06': 'Haryana', '07': 'Delhi', '08': 'Rajasthan', '09': 'Uttar Pradesh', '10': 'Bihar', '11': 'Sikkim', '12': 'Arunachal Pradesh', '13': 'Nagaland', '14': 'Manipur', '15': 'Mizoram', '16': 'Tripura', '17': 'Meghalaya', '18': 'Assam', '19': 'West Bengal', '20': 'Jharkhand', '21': 'Odisha', '22': 'Chhattisgarh', '23': 'Madhya Pradesh', '24': 'Gujarat', '26': 'Dadra & Nagar Haveli and Daman & Diu', '27': 'Maharashtra', '29': 'Karnataka', '30': 'Goa', '31': 'Lakshadweep', '32': 'Kerala', '33': 'Tamil Nadu', '34': 'Puducherry', '35': 'Andaman & Nicobar', '36': 'Telangana', '37': 'Andhra Pradesh', '38': 'Ladakh' };
    var GST_ENTITIES = { P: 'Individual / proprietorship', C: 'Company', H: 'Hindu undivided family', F: 'Partnership firm / LLP', A: 'Association of persons', T: 'Trust', B: 'Body of individuals', L: 'Local authority', J: 'Artificial juridical person', G: 'Government' };
    // Curated common HSN/SAC codes with GST 2.0 rates (as of 22 Dec 2025) — verify every code on cbic-gst.gov.in before invoicing.
    var HSN_DATA = [
      ['1006', 'Rice (packaged, branded)', 'HSN', 5], ['0401', 'Milk (loose and packaged)', 'HSN', 0], ['1101', 'Wheat / atta flour', 'HSN', 0],
      ['1701', 'Sugar', 'HSN', 5], ['1905', 'Bread, biscuits, packaged bakery', 'HSN', 5], ['2101', 'Tea and coffee', 'HSN', 5],
      ['3004', 'Medicines (most formulations)', 'HSN', 5], ['3006', 'Medical devices, diagnostics', 'HSN', 5],
      ['3304', 'Cosmetics, skincare, make-up', 'HSN', 18], ['3305', 'Shampoo, hair care', 'HSN', 18], ['3401', 'Soaps, toothpaste, hygiene', 'HSN', 18],
      ['6109', 'T-shirts, knitted apparel', 'HSN', 5], ['6203', 'Trousers, tailored garments', 'HSN', 5], ['6403', 'Footwear', 'HSN', 18],
      ['7113', 'Jewellery (gold)', 'HSN', 3], ['8413', 'Pumps and water pumps', 'HSN', 18], ['8443', 'Printers, copiers', 'HSN', 18],
      ['8471', 'Computers, laptops (automatic data processing)', 'HSN', 0], ['8509', 'Small domestic appliances', 'HSN', 18],
      ['8517', 'Mobile phones', 'HSN', 18], ['8528', 'Televisions', 'HSN', 18], ['8544', 'Electric wires, cables', 'HSN', 18],
      ['8703', 'Cars (petrol/CNG up to 1500cc, diesel up to 1499cc)', 'HSN', 18], ['8703', 'Large cars / SUVs above engine caps', 'HSN', 40],
      ['8711', 'Motorcycles up to 350cc', 'HSN', 18], ['8711', 'Motorcycles above 350cc', 'HSN', 40], ['8708', 'Auto parts and components', 'HSN', 18],
      ['9403', 'Furniture', 'HSN', 18], ['9503', 'Toys and games', 'HSN', 18], ['9405', 'Lamps and lighting', 'HSN', 18],
      ['2402', 'Cigarettes and tobacco products', 'HSN', 40], ['2202', 'Carbonated / caffeinated drinks', 'HSN', 40],
      ['9964', 'Passenger transport services', 'SAC', 5], ['9965', 'Goods transport services (road freight)', 'SAC', 5],
      ['9971', 'Life insurance (individual policies)', 'SAC', 0], ['9972', 'Health insurance (individual policies)', 'SAC', 0],
      ['9973', 'Other insurance services', 'SAC', 18], ['9983', 'Legal services', 'SAC', 18], ['9985', 'Advertising services', 'SAC', 18],
      ['9987', 'Maintenance and repair services', 'SAC', 18], ['9992', 'Professional / consulting services', 'SAC', 18],
      ['9963', 'Hotel accommodation', 'SAC', 5], ['9963', 'Restaurants (non-alcohol)', 'SAC', 5]
    ];
    // Verified RCM entries (sec 9(3)/9(4)); rates as notified — verify on cbic-gst.gov.in.
    var RCM_DATA = [
      ['Goods transport agency (GTA) — road freight', '5% RCM, no ITC to the GTA (GTA may instead opt forward charge 5%/12% with ITC)', 'Recipient: factory, society, co-op, company, body corporate, partnership, registered person. Casual non-registered recipients exempt below ₹750/consignee.'],
      ['Legal services by an advocate / firm of advocates', '18% RCM', 'Recipient: any business entity. If the advocate is an employee or provides to a non-business person, no RCM.'],
      ["Services by a director to the company (incl. sitting fees, other than employment)", '18% RCM', 'Recipient company must self-invoice where the director does not issue one.'],
      ['Sponsorship services by a body corporate / partnership to another body corporate', '18% RCM', 'Recipient: body corporate or partnership firm located in the taxable territory.'],
      ['Security services by a non-body-corporate to a body corporate / registered person', '18% RCM', 'Pure agents and government-related exemptions may apply.'],
      ['Import of services', 'IGST at the rate of the like domestic service (typically 18%)', 'Consideration paid in foreign exchange; recipient must self-invoice and pay IGST + interest; ITC usually available.'],
      ['Renting of motor vehicles (to a body corporate, transport of passengers)', '5% RCM (no ITC to supplier)', 'Applies where supplier is a non-body-corporate renting vehicles with fuel to a body corporate.'],
      ['Government / local authority services (notified: rents, e-services etc.)', '18% RCM on notified services', 'Only the notified list attracts RCM — check notification 11/2017 as amended.']
    ];
    var BLOCK_175 = [
      ['Motor vehicles for personal use (≤13 seats)', 'Blocked u/s 17(5)(a)', 'Exception: vehicles used for transport of passengers, driving training, or further supply; or renting. Seating capacity excluding driver.'],
      ['Food, beverages, outdoor catering', 'Blocked u/s 17(5)(b)', 'Exceptions: statutory employer obligation; or made totally unalterable and intended for further supply.'],
      ['Club, health and fitness centre membership', 'Blocked u/s 17(5)(b)', 'No exception for individuals; corporate memberships for employee benefit remain blocked.'],
      ['Works contract for immovable property', 'Blocked u/s 17(5)(c)', 'Exception: plant, machinery or equipment (except furniture and fittings), or where input service of works contract is used for further supply of works contract.'],
      ['Construction of immovable property on own account', 'Blocked u/s 17(5)(d)', 'Exception: plant and machinery; or construction used for further supply of works contract service.'],
      ['Goods / services for personal consumption', 'Blocked u/s 17(5)(g)', 'Nothing attributable to business purposes can be claimed on personal use.'],
      ['Goods lost, stolen, destroyed or written off', 'Blocked u/s 17(5)(h)', 'Exception: goods destroyed by fire, flood, natural calamity or other prescribed reasons are NOT blocked.'],
      ['Free gifts and free samples', 'Blocked u/s 17(5)(h)', 'No ITC on goods distributed as free gifts or samples — they are neither supply nor excluded destruction.']
    ];
    var gstTool = 'calc', invLines = null, invLogo = null, rec2b = null, recBooks = null;

    var GST_TIPS = 'style="font-variant-numeric:tabular-nums;font-feature-settings:\'tnum\' 1"';
    function gstNav() {
      var T = [['calc', 'Calculator + GSTIN'], ['invoice', 'Invoice builder'], ['hsn', 'HSN / SAC finder'], ['comp', 'Composition vs Regular'], ['eway', 'E-way & e-invoice'], ['itc', 'Rule 88A ITC set-off'], ['rec', 'GSTR-2B reconciler'], ['late', 'Late fee & Sec 50'], ['block', 'Blocked credits & Rule 42'], ['rcm', 'RCM & calendar']];
      return '<div class="ab-card"><div class="ab-between"><div><h3 class="ab-card-title">GST 2.0 suite — 10 tools</h3><span class="ab-card-note">Daily &amp; billing (1–5) · CA audit &amp; compliance (6–10)</span></div><span class="ab-badge ab-badge-teal">100% browser-computed · files never leave your device</span></div>' +
        '<div class="ab-row" style="gap:8px;flex-wrap:wrap;margin-top:12px">' + T.map(function (t, i) {
          var track = i === 0 ? '<span class="ab-small ab-muted" style="font-weight:600">Daily &amp; billing</span>' : i === 5 ? '<span class="ab-small ab-muted" style="font-weight:600">CA audit</span>' : '';
          return track + '<button class="ab-btn ab-btn-sm' + (gstTool === t[0] ? ' ab-btn-primary' : '') + '" data-gt="' + t[0] + '">' + esc(t[1]) + '</button>';
        }).join('') + '</div></div><div id="gstBox" style="margin-top:14px"></div>';
    }
    function showGstTool(t) {
      gstTool = t || gstTool;
      $('#gstBox').innerHTML = '<div class="ab-card" aria-busy="true"><div class="ab-skel" style="height:100px"></div></div>';
      var map = { calc: gCalc, invoice: gInvoice, hsn: gHsn, comp: gComp, eway: gEway, itc: gItc, rec: gRec, late: gLate, block: gBlock, rcm: gRcm };
      Object.keys(charts).forEach(function (k) { if (k.indexOf('gst') === 0) killChart(k); });
      map[gstTool]();
    }
    function gstField(id, label, val, step, tip) {
      return '<div class="ab-field"><label for="' + id + '">' + (tip ? '<span title="' + esc(tip) + '" style="cursor:help">' + esc(label) + ' <span aria-hidden="true" style="color:var(--ab-muted)">?</span></span>' : esc(label)) + '</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="' + id + '" type="number" min="0" step="' + (step || 1000) + '" value="' + val + '"></div></div>';
    }
    function gstCard(title, note, body) { return '<div class="ab-card" style="margin-top:14px"><div class="ab-between"><h3 class="ab-card-title">' + title + '</h3>' + (note ? '<span class="ab-card-note">' + note + '</span>' : '') + '</div>' + body + '</div>'; }

    // Tool 1 — calculator + GSTIN
    function gCalc() {
      $('#gstBox').innerHTML = gstCard('GST inclusive / exclusive calculator', 'GST 2.0 slabs', '<div class="ab-tool-grid" style="margin-top:12px">' +
        gstField('txGstAmt', 'Amount (₹)', 10000) +
        '<div class="ab-field"><label for="txGstRate">GST rate</label><select class="ab-select" id="txGstRate">' + rules.gst.slabs_pct.map(function (r) { return '<option value="' + r + '"' + (r === 18 ? ' selected' : '') + '>' + r + '%</option>'; }).join('') + '</select></div>' +
        '<div class="ab-field"><label for="txGstMode">Amount is</label><select class="ab-select" id="txGstMode"><option value="exclusive">Before GST (add GST)</option><option value="inclusive">Including GST (remove GST)</option></select></div>' +
        '<div class="ab-field"><label for="txGstSupply">Supply type</label><select class="ab-select" id="txGstSupply"><option value="intra">Intra-state (CGST + SGST)</option><option value="inter">Inter-state (IGST)</option></select></div></div>' +
        '<div id="txGstOut" class="ab-result-rows" style="margin-top:12px"></div>' +
        '<div class="ab-grid-2" style="margin-top:12px"><div class="ab-chart" style="height:170px"><canvas id="gstDonut" role="img" aria-label="Split of the GST amount between CGST, SGST or IGST"></canvas></div>' +
        '<div id="gstQuick" class="ab-stack" style="gap:8px;align-items:flex-start"></div></div>' +
        '<p class="ab-small ab-muted" style="margin-top:8px">' + esc(rules.gst.note) + '</p>') +
        gstCard('GSTIN validator & decoder', '15-char checksum + state + PAN', '<div class="ab-tool-grid" style="margin-top:12px"><div class="ab-field" style="grid-column:1/-1"><label for="gstGstin">Paste any GSTIN</label><input class="ab-input" id="gstGstin" type="text" maxlength="15" style="text-transform:uppercase" placeholder="e.g. 27ABCDE1234F1Z5" spellcheck="false"></div></div><div id="gstGstinOut" style="margin-top:10px"></div>');
      $('#gstQuick').innerHTML = [10000, 50000, 100000, 500000].map(function (v) { return '<button class="ab-btn ab-btn-sm" data-gamt="' + v + '">₹' + (v >= 100000 ? v / 100000 + 'L' : v / 1000 + 'k') + '</button>'; }).join('');
      updateGst(); gstDecode('');
    }
    function gstCheckDigit(g) {
      // Luhn-style mod-36 per GSTN spec: alternating factors 1,2 with base-36 digit-sum overflow.
      var sum = 0;
      for (var i = 0; i < 14; i++) {
        var c = g.charAt(i), v = c >= '0' && c <= '9' ? +c : c.charCodeAt(0) - 55;
        var p = v * ((i % 2) + 1);
        sum += Math.floor(p / 36) + (p % 36);
      }
      var check = (36 - (sum % 36)) % 36;
      return check < 10 ? String(check) : String.fromCharCode(55 + check);
    }
    function gstDecode(raw) {
      var out = $('#gstGstinOut'); if (!out) return;
      var g = (raw != null ? raw : $('#gstGstin').value).toUpperCase().trim();
      if (!g) { out.innerHTML = '<p class="ab-small ab-muted">State code 01–38 · PAN inside chars 3–12 · entity type in char 6 · check digit in char 15.</p>'; return; }
      var valid = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(g) && gstCheckDigit(g) === g.charAt(14);
      var rows = '<div class="ab-verdict" style="border-color:' + (valid ? 'var(--ab-teal)' : 'var(--ab-rose)') + '"><strong>' + (valid ? 'Valid GSTIN ✓' : 'Invalid GSTIN — checksum fails') + '</strong></div>';
      if (/^[0-9]{2}/.test(g)) {
        rows += '<div class="ab-result-rows" style="margin-top:10px"' + GST_TIPS + '>' +
          (GST_STATES[g.slice(0, 2)] ? '<div><span>State code ' + g.slice(0, 2) + '</span><span>' + esc(GST_STATES[g.slice(0, 2)]) + '</span></div>' : '<div><span>State code ' + esc(g.slice(0, 2)) + '</span><span class="ab-neg">unknown</span></div>') +
          (g.length >= 12 ? '<div><span>Embedded PAN</span><span>' + esc(g.slice(2, 12)) + '</span></div><div><span>Entity type (PAN char 3)</span><span>' + esc(GST_ENTITIES[g.charAt(4)] || 'other / verify') + '</span></div>' : '') +
          '<div><span>Check digit (char 15)</span><span>' + (valid ? esc(g.charAt(14)) + ' ✓' : 'expected ' + gstCheckDigit(g)) + '</span></div></div>';
      }
      out.innerHTML = rows;
    }
    function updateGst() {
      if (!$('#txGstAmt')) return;
      var amt = C.num($('#txGstAmt').value), rate = C.num($('#txGstRate').value), inc = $('#txGstMode').value === 'inclusive', inter = $('#txGstSupply').value === 'inter';
      var base, gst, total;
      if (inc) { base = amt * 100 / (100 + rate); gst = amt - base; total = amt; } else { base = amt; gst = amt * rate / 100; total = amt + gst; }
      var half = gst / 2;
      $('#txGstOut').innerHTML = '<div><span>' + (inc ? 'Base amount before GST' : 'Total including GST') + '</span><span><strong>' + money(inc ? base : total) + '</strong></span></div>' +
        (inter ? '<div><span>IGST (' + rate + '%)</span><span>' + money(gst) + '</span></div>' : '<div><span>CGST (' + (rate / 2) + '%)</span><span>' + money(half) + '</span></div><div><span>SGST (' + (rate / 2) + '%)</span><span>' + money(half) + '</span></div>') +
        '<div><span>' + (inc ? 'Total you pay' : 'Base amount') + '</span><span>' + money(inc ? total : base) + '</span></div>';
      var cv = document.getElementById('gstDonut');
      if (root.Chart && cv) {
        killChart('gstdonut');
        var col = themeColors();
        var labels = inter ? ['IGST', 'Base'] : ['CGST', 'SGST', 'Base'];
        var data = inter ? [Math.round(gst), Math.round(base)] : [Math.round(half), Math.round(half), Math.round(base)];
        charts.gstdonut = new root.Chart(cv, { type: 'doughnut', data: { labels: labels, datasets: [{ data: data, backgroundColor: inter ? [col.indigo, col.grid] : [col.indigo, col.teal, col.grid], borderWidth: 0 }] }, options: { responsive: true, maintainAspectRatio: false, cutout: '62%', plugins: { legend: { position: 'right', labels: { color: col.muted, boxWidth: 10, font: { size: 10 } } }, tooltip: { callbacks: { label: function (c) { return c.label + ': ' + money(c.raw); } } } } } });
      }
    }
    // Tool 2 — invoice builder
    function defaultLines() {
      return [{ d: 'Consulting services', h: '9992', q: 1, r: 100000, g: 18 }, { d: '', h: '', q: 1, r: 0, g: 18 }, { d: '', h: '', q: 1, r: 0, g: 18 }];
    }
    function gInvoice() {
      if (!invLines) invLines = defaultLines();
      function gstd(s) { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
      $('#gstBox').innerHTML = gstCard('Tax invoice builder — live A4 preview', 'nothing is uploaded; PDF renders in your browser', '<div class="ab-grid-2" style="margin-top:12px;grid-template-columns:5fr 7fr">' +
        '<div class="ab-stack" style="gap:10px">' +
        '<div class="ab-row" style="gap:8px;flex-wrap:wrap"><button class="ab-btn ab-btn-sm" type="button" id="invAddLine">+ Line item</button><button class="ab-btn ab-btn-sm" type="button" id="invPdf">Download invoice (PDF)</button></div>' +
        '<div class="ab-tool-grid" style="grid-template-columns:1fr 1fr">' +
        '<div class="ab-field"><label for="invNo">Invoice no.</label><input class="ab-input" id="invNo" value="INV-001"></div>' +
        '<div class="ab-field"><label for="invDate">Date</label><input class="ab-input" id="invDate" type="date" value="' + gstd() + '"></div>' +
        '<div class="ab-field"><label for="invSup">Supplier name</label><input class="ab-input" id="invSup" placeholder="Your business name"></div>' +
        '<div class="ab-field"><label for="invSupGst">Supplier GSTIN</label><input class="ab-input" id="invSupGst" maxlength="15" style="text-transform:uppercase" placeholder="27ABCDE1234F1Z5"></div>' +
        '<div class="ab-field" style="grid-column:1/-1"><label for="invSupAddr">Supplier address</label><input class="ab-input" id="invSupAddr"></div>' +
        '<div class="ab-field"><label for="invBuy">Buyer name</label><input class="ab-input" id="invBuy" placeholder="Customer / company"></div>' +
        '<div class="ab-field"><label for="invBuyGst">Buyer GSTIN (blank = B2C)</label><input class="ab-input" id="invBuyGst" maxlength="15" style="text-transform:uppercase"></div>' +
        '<div class="ab-field" style="grid-column:1/-1"><label for="invBuyAddr">Buyer address (Place of Supply)</label><input class="ab-input" id="invBuyAddr"></div>' +
        '<div class="ab-field"><label for="invPos">Place of supply state</label><select class="ab-select" id="invPos">' + Object.keys(GST_STATES).map(function (k) { return '<option value="' + k + '">' + k + ' — ' + esc(GST_STATES[k]) + '</option>'; }).join('') + '</select></div>' +
        '<div class="ab-field"><label for="invLogo">Logo (stays on device)</label><input class="ab-input" id="invLogo" type="file" accept="image/*"></div>' +
        '<div class="ab-field" style="grid-column:1/-1"><label for="invBank">Bank footer (name · A/c · IFSC)</label><input class="ab-input" id="invBank" placeholder="HDFC Bank · 50100XXXXXX · HDFC0000123"></div>' +
        '</div>' +
        '<div id="invLines" class="ab-stack" style="gap:8px"></div></div>' +
        '<div><div id="invPrev" style="background:#fff;color:#111;border:1px solid var(--ab-border);border-radius:8px;padding:22px;min-height:420px;font-size:12.5px;line-height:1.5"></div></div></div>');
      renderInvLines(); invUpdate();
      $('#invLogo').addEventListener('change', function (e) {
        var f = e.target.files && e.target.files[0]; if (!f) return;
        var rd = new FileReader(); rd.onload = function () { invLogo = rd.result; invUpdate(); }; rd.readAsDataURL(f);
      });
    }
    function renderInvLines() {
      $('#invLines').innerHTML = invLines.map(function (L, i) {
        return '<div class="ab-tool-grid" style="grid-template-columns:2fr 1fr .6fr 1fr .8fr auto;gap:6px;align-items:end">' +
          '<div class="ab-field"><input class="ab-input" data-li="' + i + '" data-f="d" value="' + esc(L.d) + '" placeholder="Description"></div>' +
          '<div class="ab-field"><input class="ab-input" data-li="' + i + '" data-f="h" value="' + esc(L.h) + '" placeholder="HSN/SAC" style="text-transform:uppercase"></div>' +
          '<div class="ab-field"><input class="ab-input" data-li="' + i + '" data-f="q" type="number" min="0" step="1" value="' + L.q + '"></div>' +
          '<div class="ab-field"><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" data-li="' + i + '" data-f="r" type="number" min="0" value="' + L.r + '"></div></div>' +
          '<div class="ab-field"><select class="ab-select" data-li="' + i + '" data-f="g">' + rules.gst.slabs_pct.map(function (r) { return '<option value="' + r + '"' + (L.g === r ? ' selected' : '') + '>' + r + '%</option>'; }).join('') + '</select></div>' +
          '<button class="ab-btn ab-btn-sm" type="button" data-del="' + i + '" aria-label="Remove line" ' + (invLines.length <= 1 ? 'disabled' : '') + '>✕</button></div>';
      }).join('');
    }
    function numWords(n) {
      // Indian numbering: crore / lakh / thousand for the invoice footer.
      n = Math.round(n);
      var ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
      var tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
      function two(x) { return x < 20 ? ones[x] : tens[Math.floor(x / 10)] + (x % 10 ? ' ' + ones[x % 10] : ''); }
      function three(x) { return (x >= 100 ? ones[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' + two(x % 100) : '') : two(x)); }
      if (n === 0) return 'Zero';
      var out = '';
      var cr = Math.floor(n / 10000000); n %= 10000000;
      var lk = Math.floor(n / 100000); n %= 100000;
      var th = Math.floor(n / 1000); n %= 1000;
      if (cr) out += three(cr) + ' Crore ';
      if (lk) out += three(lk) + ' Lakh ';
      if (th) out += three(th) + ' Thousand ';
      if (n) out += three(n);
      return out.trim();
    }
    function invTotals() {
      var supGst = ($('#invSupGst').value || '').toUpperCase().trim(), pos = $('#invPos').value;
      var inter = supGst && GST_STATES[supGst.slice(0, 2)] && supGst.slice(0, 2) !== pos;
      var rows = invLines.filter(function (L) { return L.d && L.r > 0; }).map(function (L) {
        var tx = L.q * L.r, g = tx * L.g / 100;
        return { d: L.d, h: L.h, q: L.q, r: L.r, tx: tx, g: g, pct: L.g };
      });
      var txT = 0, gT = 0;
      rows.forEach(function (r) { txT += r.tx; gT += r.g; });
      return { rows: rows, txT: txT, gT: gT, total: txT + gT, inter: inter, cg: gT / 2, sg: gT / 2 };
    }
    function invUpdate() {
      if (!$('#invPrev')) return;
      var t = invTotals();
      var valid = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(($('#invSupGst').value || '').toUpperCase());
      var head = '<div style="display:flex;justify-content:space-between;gap:12px;border-bottom:2px solid #111;padding-bottom:8px">' +
        (invLogo ? '<img src="' + invLogo + '" alt="" style="height:38px">' : '') +
        '<div><div style="font-weight:700;font-size:15px">' + esc($('#invSup').value || 'Supplier name') + '</div><div style="color:#444">GSTIN: <b>' + esc(($('#invSupGst').value || '—').toUpperCase()) + (valid ? ' ✓' : '') + '</b></div><div style="color:#444;white-space:pre-line">' + esc($('#invSupAddr').value || '') + '</div></div>' +
        '<div style="text-align:right"><div style="font-weight:700;letter-spacing:1px">TAX INVOICE</div><div style="color:#444">' + esc($('#invNo').value || '') + '<br>' + ($('#invDate').value || '') + '</div></div></div>';
      var body = '<div style="margin:10px 0"><b>Bill to:</b> ' + esc($('#invBuy').value || 'Buyer name') +
        ' · GSTIN: ' + esc(($('#invBuyGst').value || 'B2C — unregistered').toUpperCase()) +
        '<br><span style="color:#444">Place of supply: ' + esc(GST_STATES[$('#invPos').value] || '') + ' (' + $('#invPos').value + ') — ' + (t.inter ? 'IGST applies' : 'CGST + SGST apply') + '</span></div>';
      var tbl = '<table style="width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums"><thead><tr style="border-bottom:1.5px solid #111;text-align:left">' +
        '<th style="padding:4px 2px">Description</th><th>HSN/SAC</th><th style="text-align:right">Qty</th><th style="text-align:right">Rate</th><th style="text-align:right">Taxable</th><th style="text-align:right">' + (t.inter ? 'IGST' : 'CGST+SGST') + '</th></tr></thead><tbody>' +
        t.rows.map(function (r) { return '<tr style="border-bottom:1px solid #ddd"><td style="padding:4px 2px">' + esc(r.d) + '</td><td>' + esc(r.h || '—') + '</td><td style="text-align:right">' + r.q + '</td><td style="text-align:right">' + money(r.r) + '</td><td style="text-align:right">' + money(r.tx) + '</td><td style="text-align:right">' + money(r.g) + ' (' + r.pct + '%)</td></tr>'; }).join('') +
        '</tbody></table>';
      var foot = '<div style="margin-top:10px;text-align:right;font-variant-numeric:tabular-nums">' +
        '<div>Taxable value: <b>' + money(t.txT) + '</b></div>' +
        (t.inter ? '<div>IGST: <b>' + money(t.gT) + '</b></div>' : '<div>CGST: <b>' + money(t.cg) + '</b> · SGST: <b>' + money(t.sg) + '</b></div>') +
        '<div style="border-top:2px solid #111;margin-top:4px;padding-top:4px;font-size:14px">Total: <b>' + money(t.total) + '</b></div></div>' +
        '<div style="margin-top:8px;color:#333"><b>Amount in words:</b> Rupees ' + esc(numWords(t.total)) + ' Only</div>' +
        '<div style="margin-top:12px;border-top:1px dashed #999;padding-top:8px;color:#444;font-size:11px">' + esc($('#invBank').value || '') + '<br>Declaration: We declare that this invoice shows the actual price of the goods/services described and that all particulars are true and correct. This is a computer-generated layout preview — verify particulars before issuing.</div>';
      $('#invPrev').innerHTML = head + body + tbl + foot;
    }
    function invPdf() {
      var J = root.jspdf && root.jspdf.jsPDF;
      if (!J) { C.toast('PDF library unavailable'); return; }
      var t = invTotals();
      if (!t.rows.length) { C.toast('Add at least one line item with description and rate'); return; }
      var doc = new J({ unit: 'pt', format: 'a4' });
      var y = 46;
      if (invLogo) { try { doc.addImage(invLogo, 'JPEG', 40, y - 10, 90, 32); } catch (e) { } }
      doc.setFontSize(14); doc.text(($('#invSup').value || 'Supplier name'), 150, y); doc.setFontSize(9);
      doc.text('TAX INVOICE', 470, y); doc.text(($('#invNo').value || '') + '  ·  ' + ($('#invDate').value || ''), 470, y + 14);
      y += 16; doc.setFontSize(9); doc.text('GSTIN: ' + (($('#invSupGst').value || '—').toUpperCase()), 150, y); y += 12;
      doc.text(doc.splitTextToSize($('#invSupAddr').value || '', 260), 150, y); y += 26;
      doc.text('Bill to: ' + ($('#invBuy').value || 'Buyer') + '  ·  GSTIN: ' + (($('#invBuyGst').value || 'B2C').toUpperCase()), 40, y); y += 12;
      doc.text('Place of supply: ' + (GST_STATES[$('#invPos').value] || '') + ' (' + $('#invPos').value + ') — ' + (t.inter ? 'IGST' : 'CGST + SGST'), 40, y); y += 16;
      doc.setFontSize(9); doc.line(40, y, 570, y); y += 12;
      doc.text('Description', 40, y); doc.text('HSN', 250, y); doc.text('Qty', 300, y); doc.text('Rate', 360, y); doc.text('Taxable', 440, y); doc.text(t.inter ? 'IGST' : 'CGST+SGST', 540, y); y += 4; doc.line(40, y, 570, y); y += 14;
      t.rows.forEach(function (r, i) {
        if (y > 700) { doc.addPage(); y = 60; }
        doc.text(doc.splitTextToSize(r.d, 200)[0], 40, y); doc.text(r.h || '—', 250, y); doc.text(String(r.q), 300, y); doc.text(rmoney(r.r), 360, y); doc.text(rmoney(r.tx), 440, y); doc.text(rmoney(r.g) + ' (' + r.pct + '%)', 540, y); y += 14;
      });
      doc.line(40, y, 570, y); y += 16;
      doc.text('Taxable value', 360, y); doc.text(rmoney(t.txT), 570, y, { align: 'right' }); y += 14;
      if (t.inter) { doc.text('IGST', 360, y); doc.text(rmoney(t.gT), 570, y, { align: 'right' }); y += 14; }
      else { doc.text('CGST', 360, y); doc.text(rmoney(t.cg), 570, y, { align: 'right' }); y += 14; doc.text('SGST', 360, y); doc.text(rmoney(t.sg), 570, y, { align: 'right' }); y += 14; }
      doc.setFont('helvetica', 'bold'); doc.text('Total', 360, y); doc.text(rmoney(t.total), 570, y, { align: 'right' }); doc.setFont('helvetica', 'normal'); y += 18;
      doc.setFontSize(8); doc.text(doc.splitTextToSize('Amount in words: Rupees ' + numWords(t.total) + ' Only', 530), 40, y); y += 28;
      doc.text(doc.splitTextToSize(($('#invBank').value || ''), 530), 40, y); y += 24;
      C.pdfFoot({ doc: doc }, 'Computer-generated preview built in-browser on saralhelp.com — verify all particulars before issuing.');
      doc.save('tax-invoice.pdf');
      C.toast('PDF downloaded');
    }
    // Tool 3 — HSN/SAC finder
    function gHsn() {
      $('#gstBox').innerHTML = gstCard('HSN &amp; SAC rate finder', 'curated common codes · GST 2.0 rates as of 22 Dec 2025', '<div class="ab-tool-grid" style="margin-top:12px;grid-template-columns:2fr 1fr">' +
        '<div class="ab-field"><label for="hsnQ">Search description or code</label><input class="ab-input" id="hsnQ" type="text" placeholder="e.g. laptop, 8471, legal"></div>' +
        '<div class="ab-field"><label for="hsnRate">Rate filter</label><select class="ab-select" id="hsnRate"><option value="">All rates</option><option>0</option><option>3</option><option>5</option><option>18</option><option>40</option></select></div></div>' +
        '<div class="ab-table-wrap" style="margin-top:10px;max-height:420px;overflow:auto"><table class="ab-table"><thead><tr><th>Code</th><th>Type</th><th>Description</th><th class="ab-right">Rate</th><th></th></tr></thead><tbody id="hsnRows"></tbody></table></div>' +
        '<p class="ab-small ab-muted" style="margin-top:8px">Curated reference of common codes — rates reflect the GST 2.0 rationalisation effective 22 September 2025. Always verify the exact code and rate on cbic-gst.gov.in before invoicing; classification depends on the exact goods.</p>');
      hsnRender();
    }
    function hsnRender() {
      var q = ($('#hsnQ').value || '').toLowerCase(), fr = $('#hsnRate').value;
      var rows = HSN_DATA.filter(function (r) { return (!q || r[1].toLowerCase().indexOf(q) !== -1 || r[0].indexOf(q) !== -1) && (!fr || String(r[3]) === fr); });
      $('#hsnRows').innerHTML = rows.map(function (r) {
        return '<tr><td style="font-weight:600"' + GST_TIPS + '>' + esc(r[0]) + '</td><td>' + r[2] + '</td><td>' + esc(r[1]) + '</td><td class="ab-right"><span class="ab-badge ' + (r[3] === 40 ? 'ab-badge-amber' : 'ab-badge-neutral') + '">' + r[3] + '%</span></td><td><button class="ab-btn ab-btn-sm" data-hsn="' + r[0] + '" data-rate="' + r[3] + '" title="Copy code">Copy</button></td></tr>';
      }).join('') || '<tr><td colspan="5" class="ab-muted">No code matches — search cbic-gst.gov.in for the full tariff.</td></tr>';
    }
    // Tool 4 — composition vs regular
    function gComp() {
      $('#gstBox').innerHTML = gstCard('Composition vs Regular scheme comparator', 'sec 10 · annual view', '<div class="ab-tool-grid" style="margin-top:12px">' +
        '<div class="ab-field"><label for="gstCompType">Business type</label><select class="ab-select" id="gstCompType"><option value="1">Trader / manufacturer — 1%</option><option value="5">Restaurant (no alcohol) — 5%</option><option value="6">Service provider — 6%</option></select></div>' +
        gstField('gstCompTno', 'Annual turnover (₹)', 9000000) +
        gstField('gstCompItc', 'Input GST paid on purchases (₹)', 800000) +
        '<div class="ab-field"><label for="gstCompRate" title="Average GST rate you would charge on sales under the regular scheme">Avg output GST rate if regular (%)</label><div class="ab-input-group"><input class="ab-input" id="gstCompRate" type="number" min="0" max="40" step="0.5" value="18"><span class="ab-suffix">%</span></div></div></div>' +
        '<div id="gstCompOut" style="margin-top:12px"></div>' +
        '<div class="ab-chart" style="height:190px;margin-top:8px"><canvas id="gstCompChart" role="img" aria-label="Annual tax cost under composition versus regular scheme"></canvas></div>') +
        '<p class="ab-card-note" style="margin-top:8px">Composition facts: turnover cap ₹1.5 crore (₹75 lakh special-category states; services capped at ₹50 lakh), no inter-state outward supplies, no sales through e-commerce operators, no ITC, and no tax collected on invoices — buyers get no credit, which some B2B customers will not accept.</p>';
      updateComp();
    }
    function updateComp() {
      if (!$('#gstCompTno')) return;
      var type = C.num($('#gstCompType').value), tno = C.num($('#gstCompTno').value), itc = C.num($('#gstCompItc').value), rate = C.num($('#gstCompRate').value);
      var comp = tno * type / 100;
      var out = tno * rate / 100, net = Math.max(0, out - itc);
      var winner = comp <= net ? 'Composition' : 'Regular';
      var save = Math.abs(comp - net);
      var eligible = tno <= 15000000 && !(type === 6 && tno > 5000000);
      $('#gstCompOut').innerHTML = '<div class="ab-grid-3">' +
        '<div class="ab-kpi" data-accent="amber"><div class="ab-kpi-k">Composition cost / yr</div><div class="ab-kpi-v">' + money(comp) + '</div><div class="ab-kpi-sub">' + type + '% of turnover · zero ITC</div></div>' +
        '<div class="ab-kpi" data-accent="indigo"><div class="ab-kpi-k">Regular net cost / yr</div><div class="ab-kpi-v">' + money(net) + '</div><div class="ab-kpi-sub">' + money(out) + ' output − ' + money(Math.min(out, itc)) + ' ITC</div></div>' +
        '<div class="ab-kpi" data-accent="teal"><div class="ab-kpi-k">Winner</div><div class="ab-kpi-v">' + winner + '</div><div class="ab-kpi-sub">' + money(save) + ' cheaper / yr' + (eligible ? '' : ' · cap exceeded') + '</div></div></div>' +
        '<div class="ab-verdict ab-mt">' + (winner === 'Composition' ? 'Composition wins by ' + money(save) + '/yr — viable if your customers do not need input credit and you sell only intra-state.' : 'Regular wins by ' + money(save) + '/yr — your ITC load outweighs the higher output rate, and B2B customers get creditable invoices.') + (eligible ? '' : ' Turnover exceeds the section 10 caps — regular scheme is mandatory at this size.') + '</div>';
      var cv = document.getElementById('gstCompChart');
      if (root.Chart && cv) {
        killChart('gstcomp');
        var col = themeColors();
        charts.gstcomp = new root.Chart(cv, { type: 'bar', data: { labels: ['Composition', 'Regular (net of ITC)'], datasets: [{ data: [Math.round(comp), Math.round(net)], backgroundColor: [col.amber, col.indigo], borderRadius: 4, maxBarThickness: 60 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { return money(c.raw) + ' / yr'; } } } }, scales: { x: { ticks: { color: col.muted, font: { size: 11 } }, grid: { display: false } }, y: { ticks: { color: col.muted, callback: function (v) { return '₹' + (v / 100000) + 'L'; }, font: { size: 10 } }, grid: { color: col.grid } } } } });
      }
    }
    // Tool 5 — e-way / e-invoice
    function gEway() {
      $('#gstBox').innerHTML = gstCard('E-way bill &amp; e-invoice compliance checker', 'rule 138 · e-invoice threshold', '<div class="ab-tool-grid" style="margin-top:12px">' +
        gstField('gstEwVal', 'Consignment value (₹)', 120000) +
        '<div class="ab-field"><label for="gstEwDist">Distance (km)</label><div class="ab-input-group"><input class="ab-input" id="gstEwDist" type="number" min="0" step="10" value="450"><span class="ab-suffix">km</span></div></div>' +
        '<div class="ab-field"><label for="gstEwCargo">Cargo type</label><select class="ab-select" id="gstEwCargo"><option value="normal">Normal cargo</option><option value="odc">Over-dimensional cargo (ODC)</option></select></div>' +
        '<div class="ab-field"><label for="gstEwTno" title="Aggregate turnover of the current FY (₹ crore)">Your annual turnover (₹ crore)</label><div class="ab-input-group"><input class="ab-input" id="gstEwTno" type="number" min="0" step="0.5" value="6"><span class="ab-suffix">Cr</span></div></div>' +
        '<div class="ab-field"><label for="gstEwDate">Movement starts</label><input class="ab-input" id="gstEwDate" type="datetime-local"></div></div>' +
        '<div id="gstEwOut" style="margin-top:12px"></div>');
      var d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
      $('#gstEwDate').value = d.toISOString().slice(0, 16);
      updateEway();
    }
    function updateEway() {
      if (!$('#gstEwVal')) return;
      var val = C.num($('#gstEwVal').value), dist = Math.max(0, C.num($('#gstEwDist').value)), odc = $('#gstEwCargo').value === 'odc', cr = C.num($('#gstEwTno').value);
      var need = val > 50000;
      var km = odc ? 20 : 200;
      var days = Math.max(1, Math.ceil(dist / km));
      var start = $('#gstEwDate').value ? new Date($('#gstEwDate').value) : new Date();
      var exp = new Date(start.getTime()); exp.setDate(exp.getDate() + days); exp.setHours(23, 59, 0, 0);
      var einv = cr >= 5;
      $('#gstEwOut').innerHTML = '<div class="ab-verdict" style="border-color:' + (need ? 'var(--ab-amber)' : 'var(--ab-teal)') + '"><strong>' + (need ? 'E-way bill is mandatory' : 'E-way bill not required at this value') + '</strong> — ' + money(val) + ' consignment' + (need ? ' exceeds the ₹50,000 threshold (₹10,000 for inter-state movement from special-category states).' : ' is within the ₹50,000 threshold; some states also require it for intra-state supply — check your state.') + '</div>' +
        '<div class="ab-result-rows" style="margin-top:10px"' + GST_TIPS + '>' +
        '<div><span>Validity (' + (odc ? 'ODC, 1 day / 20 km' : 'normal, 1 day / 200 km') + ')</span><span><strong>' + days + ' day' + (days > 1 ? 's' : '') + '</strong></span></div>' +
        '<div><span>Expires (ends midnight of the last day)</span><span>' + exp.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + '</span></div>' +
        '<div><span>E-invoicing (IRN) applicable</span><span>' + (einv ? '<strong class="ab-neg">Yes — ₹5 Cr+ turnover: IRN mandatory</strong>' : 'No — below ₹5 Cr aggregate turnover') + '</span></div></div>' +
        '<p class="ab-small ab-muted" style="margin-top:8px">Validity counts from the time of generation (or first Part-B entry). Extend before expiry if still in transit. Verdicts assume standard goods — check exemptions (nil-rated, specified transporters) separately.</p>';
    }


    // Tool 6 — Rule 88A ITC set-off
    function gItc() {
      $('#gstBox').innerHTML = gstCard('Rule 88A ITC set-off visualiser', 'IGST exhausted first · no CGST ↔ SGST cross', '<div class="ab-tool-grid" style="margin-top:12px">' +
        '<div class="ab-field"><label for="itcOutI" title="IGST payable in GSTR-3B Table 3.1(a)">Output IGST (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="itcOutI" type="number" min="0" step="1000" value="300000"></div></div>' +
        '<div class="ab-field"><label for="itcOutC">Output CGST (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="itcOutC" type="number" min="0" step="1000" value="150000"></div></div>' +
        '<div class="ab-field"><label for="itcOutS">Output SGST (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="itcOutS" type="number" min="0" step="1000" value="150000"></div></div>' +
        '<div class="ab-field"><label for="itcCredI" title="Electronic credit ledger balance — IGST">Credit ledger IGST (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="itcCredI" type="number" min="0" step="1000" value="200000"></div></div>' +
        '<div class="ab-field"><label for="itcCredC">Credit ledger CGST (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="itcCredC" type="number" min="0" step="1000" value="250000"></div></div>' +
        '<div class="ab-field"><label for="itcCredS">Credit ledger SGST (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="itcCredS" type="number" min="0" step="1000" value="200000"></div></div></div>' +
        '<div id="gstItcOut" style="margin-top:12px"></div>' +
        '<div class="ab-chart" style="height:170px;margin-top:8px"><canvas id="gstItcChart" role="img" aria-label="How each output tax head is met by available credit and cash"></canvas></div>') +
        '<p class="ab-card-note" style="margin-top:8px">Rule 88A: IGST credit must first be utilised against IGST liability; the balance may then be used against CGST or SGST in any order or proportion. CGST credit can pay only CGST (plus IGST), SGST only SGST (plus IGST) — CGST and SGST can never cross-utilise. Sec 49(9)/(10) order applies within each head.</p>';
      updateItc();
    }
    function itcAlloc(outI, outC, outS, cI, cC, cS) {
      // Rule 88A + sec 49(5): IGST credit first to IGST, leftover to CGST/SGST (choice — CGST first here);
      // remaining IGST liability is met by CGST/SGST credit (cross to IGST allowed, CGST↔SGST never).
      var m = { iToI: 0, iToC: 0, iToS: 0, cToI: 0, cToC: 0, sToI: 0, sToS: 0 };
      m.iToI = Math.min(outI, cI); cI -= m.iToI;
      var remI = outI - m.iToI;
      // leftover IGST credit → CGST (then SGST)
      m.iToC = Math.min(cI, Math.max(0, outC)); cC -= m.iToC; cI -= m.iToC;
      m.iToS = Math.min(cI, Math.max(0, outS)); cS -= m.iToS; cI -= m.iToS;
      // remaining IGST liability ← CGST credit, then SGST credit
      m.cToI = Math.min(remI, cC); cC -= m.cToI; remI -= m.cToI;
      m.sToI = Math.min(remI, cS); cS -= m.sToI; remI -= m.sToI;
      m.cToC = Math.min(outC - m.iToC, cC); cC -= m.cToC;
      m.sToS = Math.min(outS - m.iToS, cS); cS -= m.sToS;
      return { m: m, cashI: outI - m.iToI - m.cToI - m.sToI, cashC: outC - m.iToC - m.cToC, cashS: outS - m.iToS - m.sToS, leftI: cI, leftC: cC, leftS: cS };
    }
    function updateItc() {
      var out = $('#gstItcOut'); if (!out) return;
      var r = itcAlloc(C.num($('#itcOutI').value), C.num($('#itcOutC').value), C.num($('#itcOutS').value), C.num($('#itcCredI').value), C.num($('#itcCredC').value), C.num($('#itcCredS').value));
      var cash = r.cashI + r.cashC + r.cashS, carry = r.leftI + r.leftC + r.leftS;
      out.innerHTML = '<div class="ab-grid-3">' +
        '<div class="ab-kpi" data-accent="rose"><div class="ab-kpi-k">Cash payable (PMT-06)</div><div class="ab-kpi-v">' + money(cash) + '</div><div class="ab-kpi-sub">IGST ' + money(r.cashI) + ' · CGST ' + money(r.cashC) + ' · SGST ' + money(r.cashS) + '</div></div>' +
        '<div class="ab-kpi" data-accent="teal"><div class="ab-kpi-k">ITC carried forward</div><div class="ab-kpi-v">' + money(carry) + '</div><div class="ab-kpi-sub">IGST ' + money(r.leftI) + ' · CGST ' + money(r.leftC) + ' · SGST ' + money(r.leftS) + '</div></div>' +
        '<div class="ab-kpi" data-accent="indigo"><div class="ab-kpi-k">IGST credit used</div><div class="ab-kpi-v">' + money(r.m.iToI + r.m.iToC + r.m.iToS) + '</div><div class="ab-kpi-sub">' + money(r.m.iToI) + ' → IGST · ' + money(r.m.iToC) + ' → CGST · ' + money(r.m.iToS) + ' → SGST</div></div></div>' +
        '<div class="ab-result-rows ab-mt"' + GST_TIPS + '>' +
        '<div><span>IGST credit → IGST liability (mandatory first)</span><span>' + money(r.m.iToI) + '</span></div>' +
        '<div><span>IGST credit balance → CGST</span><span>' + money(r.m.iToC) + '</span></div>' +
        '<div><span>IGST credit balance → SGST</span><span>' + money(r.m.iToS) + '</span></div>' +
        '<div><span>CGST credit → IGST liability</span><span>' + money(r.m.cToI) + '</span></div>' +
        '<div><span>CGST credit → CGST liability</span><span>' + money(r.m.cToC) + '</span></div>' +
        '<div><span>SGST credit → IGST liability</span><span>' + money(r.m.sToI) + '</span></div>' +
        '<div><span>SGST credit → SGST liability</span><span>' + money(r.m.sToS) + '</span></div></div>';
      var cv = document.getElementById('gstItcChart');
      if (root.Chart && cv) {
        killChart('gstitc');
        var col = themeColors();
        charts.gstitc = new root.Chart(cv, {
          type: 'bar',
          data: { labels: ['IGST liab', 'CGST liab', 'SGST liab'], datasets: [
            { label: 'From IGST credit', data: [r.m.iToI, r.m.iToC, r.m.iToS].map(Math.round), backgroundColor: col.indigo },
            { label: 'From CGST credit', data: [r.m.cToI, r.m.cToC, 0].map(Math.round), backgroundColor: col.teal },
            { label: 'From SGST credit', data: [r.m.sToI, 0, r.m.sToS].map(Math.round), backgroundColor: col.amber },
            { label: 'Cash payable', data: [r.cashI, r.cashC, r.cashS].map(Math.round), backgroundColor: col.rose }] },
          options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { color: col.muted, boxWidth: 10, font: { size: 10 } } } }, scales: { x: { stacked: true, grid: { display: false }, ticks: { color: col.muted, font: { size: 10 } } }, y: { stacked: true, ticks: { color: col.muted, callback: function (v) { return '₹' + (v / 1000) + 'k'; }, font: { size: 10 } }, grid: { color: col.grid } } } }
        });
      }
    }
    // Tool 7 — GSTR-2B vs purchase register
    var SAMPLE_2B = { gstin: '27ABCDE1234F1Z5', fp: '2026-11', b2b: [{ ctin: '29AAACR5055K1Z2', inv: [{ inum: 'INV/2026/101', val: 118000, itms: [{ itm_det: { txval: 100000, iamt: 18000, camt: 0, samt: 0 } }] }, { inum: 'INV-2026-102', val: 59000, itms: [{ itm_det: { txval: 50000, iamt: 0, camt: 4500, samt: 4500 } }] }] }] };
    var SAMPLE_BOOKS = 'invoice_no,gstin,taxable_value,igst,cgst,sgst\nINV/2026/101,29AAACR5055K1Z2,100000,18000,0,0\nINV-2026-102,29AAACR5055K1Z2,50000,0,4500,4500\nPO-77,27AAECS1234H1Z9,24000,0,1200,1200\n';
    function csvSplit(line) {
      var out = [], cur = '', q = false;
      for (var i = 0; i < line.length; i++) {
        var c = line[i];
        if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
        else if (c === '"') q = true;
        else if (c === ',') { out.push(cur); cur = ''; }
        else cur += c;
      }
      out.push(cur);
      return out;
    }
    function normInv(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^0+/, ''); }
    function invFrom2B(j) {
      // Official GSTR-2B JSON nests invoices under sections; walk for objects with an invoice number.
      var out = [];
      (function walk(node) {
        if (!node || typeof node !== 'object') return;
        if (Array.isArray(node)) { node.forEach(walk); return; }
        if (node.inum != null) {
          var tx = 0, tax = 0;
          if (Array.isArray(node.itms)) node.itms.forEach(function (it) { var d = it.itm_det || it; tx += C.num(d.txval); tax += C.num(d.iamt) + C.num(d.camt) + C.num(d.samt) + C.num(d.csamt); });
          tx = tx || C.num(node.val) - C.num(node.iamt) - C.num(node.camt) - C.num(node.samt) || 0;
          tax = tax || C.num(node.iamt) + C.num(node.camt) + C.num(node.samt);
          out.push({ inum: node.inum, tx: tx, tax: tax, gstin: node.ctin || node.gstin || '' });
          return;
        }
        Object.keys(node).forEach(function (k) { walk(node[k]); });
      })(j);
      return out;
    }
    function booksFromCsv(text) {
      var lines = text.split(/\r?\n/).filter(function (l) { return l.trim(); });
      if (lines.length < 2) return null;
      var head = csvSplit(lines[0]).map(function (h) { return h.toLowerCase().replace(/[^a-z0-9]/g, ''); });
      function col(names) { for (var i = 0; i < head.length; i++) for (var j = 0; j < names.length; j++) if (head[i].indexOf(names[j]) !== -1) return i; return -1; }
      var ci = { inum: col(['invoiceno', 'invoice', 'invno', 'billno', 'vchno']), gstin: col(['gstin', 'gstno']), tx: col(['taxable', 'txval', 'assessable']), ig: col(['igst']), cg: col(['cgst']), sg: col(['sgst']) };
      if (ci.inum < 0 || ci.tx < 0 || (ci.ig < 0 && ci.cg < 0)) return { error: 'Could not detect the invoice / taxable / GST columns. Expected a header like: invoice_no, gstin, taxable_value, igst, cgst, sgst' };
      return lines.slice(1).map(function (l) {
        var c = csvSplit(l);
        var g = C.num(ci.ig >= 0 ? c[ci.ig] : 0) + C.num(ci.cg >= 0 ? c[ci.cg] : 0) + C.num(ci.sg >= 0 ? c[ci.sg] : 0);
        return { inum: c[ci.inum], gstin: (ci.gstin >= 0 ? c[ci.gstin] : ''), tx: C.num(ci.tx >= 0 ? c[ci.tx] : 0), tax: g };
      }).filter(function (r) { return r.inum; });
    }
    function gRec() {
      $('#gstBox').innerHTML = gstCard('GSTR-2B vs purchase register reconciler', 'JSON.parse + local CSV — zero upload', '<div class="ab-grid-2" style="margin-top:12px">' +
        '<div class="ab-card" style="box-shadow:none;background:var(--ab-canvas)"><h4 class="ab-card-title" style="font-size:13px">1 · GSTR-2B (JSON from the portal)</h4><input class="ab-input" id="rec2bFile" type="file" accept=".json,application/json" style="margin-top:8px"><div class="ab-row" style="gap:8px;margin-top:8px"><button class="ab-btn ab-btn-sm" type="button" id="recSample">Load sample GSTR-2B + books</button><span class="ab-small ab-muted" id="rec2bStat">no file</span></div></div>' +
        '<div class="ab-card" style="box-shadow:none;background:var(--ab-canvas)"><h4 class="ab-card-title" style="font-size:13px">2 · Purchase register (CSV from your books)</h4><input class="ab-input" id="recCsvFile" type="file" accept=".csv,text/csv" style="margin-top:8px"><p class="ab-small ab-muted" style="margin-top:8px">Header row must include invoice number, taxable value and at least one tax column: <code>invoice_no, gstin, taxable_value, igst, cgst, sgst</code></p></div></div>' +
        '<div id="gstRecOut" style="margin-top:12px"></div>');
      updateRec();
    }
    function recLoadSample() {
      rec2b = invFrom2B(SAMPLE_2B); recBooks = booksFromCsv(SAMPLE_BOOKS);
      $('#rec2bStat').textContent = 'sample loaded';
      updateRec();
    }
    function updateRec() {
      var out = $('#gstRecOut'); if (!out) return;
      if (!rec2b && !recBooks) { out.innerHTML = '<p class="ab-small ab-muted">Load your GSTR-2B JSON and purchase-register CSV, or press “Load sample” to see the match logic. Files are parsed with FileReader in this tab only — nothing is transmitted.</p>'; return; }
      var b = rec2b || [], k = recBooks || [], by2b = {}, byBook = {};
      b.forEach(function (r) { by2b[normInv(r.inum)] = r; });
      var matched = 0, valMis = [], onlyBooks = [], only2b = [];
      k.forEach(function (r) {
        var m = by2b[normInv(r.inum)];
        if (!m) { onlyBooks.push(r); return; }
        if (Math.abs(m.tax - r.tax) <= 2) matched += r.tax; else valMis.push({ inum: r.inum, a: r.tax, b: m.tax });
      });
      b.forEach(function (r) { if (!k.some(function (x) { return normInv(x.inum) === normInv(r.inum); })) only2b.push(r); });
      var total2bTax = b.reduce(function (s, r) { return s + r.tax; }, 0);
      var rate = b.length ? Math.round((b.length - only2b.length - valMis.length) / b.length * 100) : 0;
      out.innerHTML = '<div class="ab-grid-4" style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px">' +
        '<div class="ab-kpi" data-accent="teal"><div class="ab-kpi-k">Matched ITC (safe)</div><div class="ab-kpi-v">' + money(matched) + '</div><div class="ab-kpi-sub">±₹2 tolerance</div></div>' +
        '<div class="ab-kpi" data-accent="amber"><div class="ab-kpi-k">Value mismatches</div><div class="ab-kpi-v">' + valMis.length + '</div><div class="ab-kpi-sub">books vs 2B figures differ</div></div>' +
        '<div class="ab-kpi" data-accent="rose"><div class="ab-kpi-k">In books, missing in 2B</div><div class="ab-kpi-v">' + onlyBooks.length + '</div><div class="ab-kpi-sub">ITC cannot be claimed now</div></div>' +
        '<div class="ab-kpi" data-accent="indigo"><div class="ab-kpi-k">Match rate</div><div class="ab-kpi-v">' + rate + '%</div><div class="ab-kpi-sub">' + b.length + ' invoices in 2B · ' + money(total2bTax) + ' tax</div></div></div>' +
        (only2b.length ? '<div class="ab-alert ab-alert-amber" style="margin-top:10px"><div><strong>' + only2b.length + ' invoice(s) in GSTR-2B not found in your books</strong> — check whether the supplier billed you twice, you skipped an entry, or the invoice number differs in format.</div></div>' : '') +
        '<div class="ab-chart" style="height:150px;margin-top:10px"><canvas id="gstRecChart" role="img" aria-label="Reconciliation buckets"></canvas></div>' +
        '<div class="ab-between" style="margin-top:10px"><h4 class="ab-card-title" style="font-size:13px">Non-exact invoices</h4><button class="ab-btn ab-btn-sm" type="button" id="recExport">Export mismatch CSV</button></div>' +
        '<div class="ab-table-wrap" style="margin-top:6px;max-height:260px;overflow:auto"><table class="ab-table"' + GST_TIPS + '><thead><tr><th>Invoice</th><th>Bucket</th><th class="ab-right">Books tax</th><th class="ab-right">2B tax</th></tr></thead><tbody>' +
        valMis.map(function (r) { return '<tr><td>' + esc(r.inum) + '</td><td><span class="ab-badge ab-badge-amber">value mismatch</span></td><td class="ab-right">' + money(r.a) + '</td><td class="ab-right">' + money(r.b) + '</td></tr>'; }).join('') +
        onlyBooks.map(function (r) { return '<tr><td>' + esc(r.inum) + '</td><td><span class="ab-badge ab-badge-rose">missing in 2B</span></td><td class="ab-right">' + money(r.tax) + '</td><td class="ab-right">—</td></tr>'; }).join('') +
        only2b.map(function (r) { return '<tr><td>' + esc(r.inum) + '</td><td><span class="ab-badge ab-badge-neutral">missing in books</span></td><td class="ab-right">—</td><td class="ab-right">' + money(r.tax) + '</td></tr>'; }).join('') +
        (valMis.length + onlyBooks.length + only2b.length ? '' : '<tr><td colspan="4" class="ab-muted">Everything matches — clean reconciliation ✓</td></tr>') + '</tbody></table></div>';
      var cv = document.getElementById('gstRecChart');
      if (root.Chart && cv) {
        killChart('gstrec');
        var col = themeColors();
        charts.gstrec = new root.Chart(cv, { type: 'bar', data: { labels: ['Matched', 'Value mismatch', 'Missing in 2B', 'Missing in books'], datasets: [{ data: [matched, valMis.reduce(function (s, r) { return s + r.a; }, 0), onlyBooks.reduce(function (s, r) { return s + r.tax; }, 0), only2b.reduce(function (s, r) { return s + r.tax; }, 0)], backgroundColor: [col.teal, col.amber, col.rose, col.muted], borderRadius: 4 }] }, options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { return money(c.raw); } } } }, scales: { x: { ticks: { color: col.muted, font: { size: 9 }, callback: function (v) { return '₹' + (v / 1000) + 'k'; } }, grid: { color: col.grid } }, y: { ticks: { color: col.muted, font: { size: 10 } }, grid: { display: false } } } } });
      }
    }
    function recExportCsv() {
      var rows = [['invoice', 'books_tax', 'gstr2b_tax', 'bucket']];
      var t = $('#gstRecOut').textContent, tbl = document.querySelector('#gstRecOut table tbody');
      if (!tbl) return;
      tbl.querySelectorAll('tr').forEach(function (tr) {
        var cells = tr.querySelectorAll('td');
        if (cells.length === 4) rows.push([cells[0].textContent, cells[2].textContent, cells[3].textContent, cells[1].textContent]);
      });
      var csv = rows.map(function (r) { return r.map(function (x) { return '"' + x.replace(/"/g, '""') + '"'; }).join(','); }).join('\n');
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
      a.download = 'gstr2b-mismatches.csv'; a.click();
      C.toast('CSV downloaded');
    }
    // Tool 8 — late fee + sec 50
    function gLate() {
      $('#gstBox').innerHTML = gstCard('Late fee &amp; Section 50 interest', 'sec 47 caps · sec 50 interest', '<div class="ab-tool-grid" style="margin-top:12px">' +
        '<div class="ab-field"><label for="lfType">Return</label><select class="ab-select" id="lfType"><option value="3b">GSTR-3B (monthly)</option><option value="1">GSTR-1 (monthly)</option></select></div>' +
        '<div class="ab-field"><label for="lfBracket">Aggregate turnover (prev. FY)</label><select class="ab-select" id="lfBracket"><option value="15000000">Up to ₹1.5 crore</option><option value="50000000">₹1.5 – 5 crore</option><option value="51000000">Above ₹5 crore</option></select></div>' +
        '<div class="ab-field"><label for="lfDue">Due date</label><input class="ab-input" id="lfDue" type="date"></div>' +
        '<div class="ab-field"><label for="lfFiled">Filed on</label><input class="ab-input" id="lfFiled" type="date"></div>' +
        gstField('lfTax', 'Net cash tax payable (₹)', 50000) +
        gstField('lfItc', 'Wrongly availed &amp; utilised ITC (₹, 0 if none)', 0) +
        '</div><div id="lfOut" style="margin-top:12px"></div>' +
        '<label class="ab-compare-toggle" style="margin-top:10px"><input type="checkbox" id="lfNil"> Nil return (no tax liability)</label>' +
        '<p class="ab-small ab-muted" style="margin-top:8px">Late fee ₹50/day (₹25 CGST + ₹25 SGST), ₹20/day for nil returns, capped per sec 47: ₹500 nil · ₹2,000 up to ₹1.5 Cr · ₹5,000 ₹1.5–5 Cr · ₹10,000 above. Interest u/s 50: 18% p.a. on the net cash liability in cash, computed to the filing date; 24% p.a. (statutory cap; applied rate as notified) on wrongly availed and utilised ITC until reversal (rule 88B). GSTR-9 late fee follows a separate turnover-based cap — not modelled.</p>');
      var d = new Date(); var due = new Date(d.getFullYear(), d.getMonth(), 20); if (due > d) due.setMonth(due.getMonth() - 1);
      $('#lfDue').value = due.toISOString().slice(0, 10);
      $('#lfFiled').value = d.toISOString().slice(0, 10);
      updateLate();
    }
    function updateLate() {
      var out = $('#lfOut'); if (!out || !$('#lfDue').value || !$('#lfFiled').value) return;
      var nil = $('#lfNil').checked, bracket = C.num($('#lfBracket').value);
      var due = new Date($('#lfDue').value), filed = new Date($('#lfFiled').value);
      var days = Math.max(0, Math.round((filed - due) / 86400000));
      var perDay = nil ? 20 : 50;
      var cap = nil ? 500 : bracket === 15000000 ? 2000 : bracket === 50000000 ? 5000 : 10000;
      var fee = Math.min(days * perDay, cap);
      var tax = C.num($('#lfTax').value), itc = C.num($('#lfItc').value);
      var i18 = tax * 0.18 * (days / 365);
      var i24 = itc * 0.24 * (days / 365);
      out.innerHTML = '<div class="ab-result-rows"' + GST_TIPS + '>' +
        '<div><span>Days late (due ' + due.toLocaleDateString('en-IN') + ' → filed ' + filed.toLocaleDateString('en-IN') + ')</span><span>' + days + '</span></div>' +
        '<div><span>Late fee @ ₹' + perDay + '/day (₹' + (perDay / 2) + ' CGST + ₹' + (perDay / 2) + ' SGST)</span><span>' + money(days * perDay) + (days * perDay > fee ? ' → capped' : '') + '</span></div>' +
        '<div><span>Late fee payable (CGST + SGST ₹' + fee / 2 + ' each)</span><span><strong>' + money(fee) + '</strong></span></div>' +
        '<div><span>Interest u/s 50 @ 18% on cash tax ' + money(tax) + '</span><span>' + money(i18) + '</span></div>' +
        (itc > 0 ? '<div><span>Interest @ 24% on wrongly utilised ITC ' + money(itc) + '</span><span>' + money(i24) + '</span></div>' : '') +
        '<div style="border-top:2px solid var(--ab-border-strong)"><span>Total outflow beyond tax</span><span class="ab-neg"><strong>' + money(fee + i18 + i24) + '</strong></span></div></div>' +
        (days === 0 ? '<div class="ab-verdict ab-mt">Filed on or before the due date — no late fee, no interest.</div>' : '');
    }
    // Tool 9 — 17(5) blocked credits + Rule 42
    function gBlock() {
      $('#gstBox').innerHTML = gstCard('Sec 17(5) blocked credit checker', 'tap an expense', '<div class="ab-grid-4" style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:12px">' +
        BLOCK_175.map(function (x, i) { return '<button class="ab-btn ab-btn-sm" type="button" data-b175="' + i + '" style="text-align:left;padding:10px;min-height:44px">' + esc(x[0]) + '</button>'; }).join('') + '</div>' +
        '<div id="b175Out" style="margin-top:12px"></div>') +
        gstCard('Rule 42 proportionate ITC reversal', 'GSTR-3B Table 4(B)', '<div class="ab-tool-grid" style="margin-top:12px">' +
        gstField('r42T', 'Total common ITC for the period (₹)', 300000) +
        gstField('r42E', 'Exempt / nil-rated turnover (₹)', 200000) +
        gstField('r42F', 'Total turnover (₹)', 2000000) +
        '</div><label class="ab-compare-toggle" style="margin-top:10px"><input type="checkbox" id="r42D2"> Part of the common ITC relates to non-business / personal use (D2 = 5%)</label>' +
        '<div id="r42Out" style="margin-top:12px"></div>' +
        '<div class="ab-chart" style="height:170px;margin-top:8px"><canvas id="gst42Chart" role="img" aria-label="Share of common ITC eligible versus reversed"></canvas></div>');
      update175(0); update42();
    }
    function update175(i) {
      var x = BLOCK_175[i]; if (!x) return;
      $('#b175Out').innerHTML = '<div class="ab-verdict" style="border-color:var(--ab-rose)"><strong>' + esc(x[1]) + '</strong> — ITC on ' + esc(x[0].toLowerCase()) + ' cannot be claimed.</div><p class="ab-small ab-muted" style="margin-top:8px">' + esc(x[2]) + '</p>';
    }
    function update42() {
      var out = $('#r42Out'); if (!out) return;
      var T = C.num($('#r42T').value), E = C.num($('#r42E').value), F = C.num($('#r42F').value);
      var D1 = F > 0 ? E / F * T : 0;
      var D2 = $('#r42D2').checked ? T * 0.05 : 0;
      var eligible = Math.max(0, T - D1 - D2);
      out.innerHTML = '<div class="ab-result-rows"' + GST_TIPS + '>' +
        '<div><span>D1 = exempt turnover ÷ total turnover × common ITC (' + (F > 0 ? (E / F * 100).toFixed(1) : '0') + '%)</span><span class="ab-neg">− ' + money(D1) + '</span></div>' +
        (D2 ? '<div><span>D2 = 5% of common ITC (non-business use)</span><span class="ab-neg">− ' + money(D2) + '</span></div>' : '') +
        '<div style="border-top:2px solid var(--ab-border-strong)"><span>Net eligible ITC</span><span class="ab-pos"><strong>' + money(eligible) + '</strong></span></div>' +
        '<div><span>Reversal to report in GSTR-3B Table 4(B)(1)</span><span>' + money(D1 + D2) + '</span></div></div>' +
        '<p class="ab-small ab-muted" style="margin-top:8px">Rule 42 applies to mixed credits; exempt supply of land/buildings on rent and reverse-charge supplies count as exempt turnover here. Reversal is re-worked each period — no cumulative compounding under the post-2019 proviso.</p>';
      var cv = document.getElementById('gst42Chart');
      if (root.Chart && cv) {
        killChart('gst42');
        var col = themeColors();
        charts.gst42 = new root.Chart(cv, { type: 'doughnut', data: { labels: ['Eligible ITC', 'D1 exempt-share reversal', 'D2 non-business reversal'], datasets: [{ data: [Math.round(eligible), Math.round(D1), Math.round(D2)], backgroundColor: [col.teal, col.rose, col.amber], borderWidth: 0 }] }, options: { responsive: true, maintainAspectRatio: false, cutout: '62%', plugins: { legend: { position: 'right', labels: { color: col.muted, boxWidth: 10, font: { size: 10 } } }, tooltip: { callbacks: { label: function (c) { return c.label + ': ' + money(c.raw); } } } } } });
      }
    }
    // Tool 10 — RCM matrix + calendar
    function gRcm() {
      $('#gstBox').innerHTML = gstCard('RCM quick lookup', 'sec 9(3) / 9(4) · verified entries', '<div class="ab-field" style="margin-top:12px"><label for="rcmQ">Search service</label><input class="ab-input" id="rcmQ" type="text" placeholder="e.g. transport, advocate, director"></div>' +
        '<div class="ab-table-wrap" style="margin-top:10px"><table class="ab-table"><thead><tr><th>Service</th><th>Rate &amp; treatment</th><th>Who pays &amp; conditions</th></tr></thead><tbody id="rcmRows"></tbody></table></div>') +
        gstCard('Compliance calendar — FY 2026-27', 'your filing frequency', '<div class="ab-tool-grid" style="margin-top:12px"><div class="ab-field"><label for="calFreq">Filing frequency</label><select class="ab-select" id="calFreq"><option value="monthly">Monthly (GSTR-1 11th · GSTR-3B 20th)</option><option value="qrmp">QRMP quarterly (IFF 13th · GSTR-3B 22nd/24th · PMT-06 25th)</option><option value="comp">Composition (CMP-08 18th quarterly · GSTR-4 annual)</option></select></div></div>' +
        '<div id="calOut" class="ab-table-wrap" style="margin-top:10px;max-height:360px;overflow:auto"></div>' +
        '<div class="ab-row" style="margin-top:10px;justify-content:flex-end"><button class="ab-btn ab-btn-sm" type="button" id="calIcs">Add reminders to calendar (.ics)</button></div>');
      rcmRender(); renderCal();
    }
    function rcmRender() {
      var q = ($('#rcmQ').value || '').toLowerCase();
      $('#rcmRows').innerHTML = RCM_DATA.filter(function (r) { return !q || r[0].toLowerCase().indexOf(q) !== -1; }).map(function (r) {
        return '<tr><td style="font-weight:600">' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td><td class="ab-muted">' + esc(r[2]) + '</td></tr>';
      }).join('') || '<tr><td colspan="3" class="ab-muted">No entry — verify the sec 9(3)/9(4) notification list.</td></tr>';
    }
    function calDates() {
      var freq = $('#calFreq').value, out = [], today = new Date();
      var mNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      for (var m = 4; m <= 15; m++) { // Apr 2026 .. Mar 2027
        var y = 2026 + (m > 12 ? 1 : 0), mm = m > 12 ? m - 12 : m;
        var supply = mNames[(mm + 10) % 12] + ' ' + (mm === 1 ? y : y - (mm <= 3 ? 1 : 0)); // supply month
        function mk(day, label) {
          var d = new Date(y, mm - 1, day);
          return { d: d, label: label + ' — ' + supply };
        }
        if (freq === 'monthly') {
          out.push(mk(11, 'GSTR-1')); out.push(mk(20, 'GSTR-3B'));
        } else if (freq === 'qrmp') {
          var qr = [4, 7, 10, 1].indexOf(mm) !== -1;
          if (qr) out.push(mk(13, 'IFF / GSTR-1 (quarter)'));
          out.push(mk(24, 'GSTR-3B (QRMP)'));
          if (qr) out.push(mk(25, 'PMT-06'));
        } else {
          if ([4, 7, 10, 1].indexOf(mm) !== -1) out.push(mk(18, 'CMP-08 (quarter)'));
        }
      }
      if (freq === 'comp') out.push({ d: new Date(2027, 5, 30), label: 'GSTR-4 (annual) — FY 2026-27' });
      else out.push({ d: new Date(2027, 11, 31), label: 'GSTR-9 / 9C (annual) — FY 2026-27' });
      return out.sort(function (a, b) { return a.d - b.d; });
    }
    function renderCal() {
      var rows = calDates().map(function (x) {
        var past = x.d < new Date();
        return '<tr style="' + (past ? 'opacity:.55' : '') + '"><td>' + x.d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) + '</td><td>' + esc(x.label) + '</td><td class="ab-right"><span class="ab-badge ' + (past ? 'ab-badge-neutral' : 'ab-badge-teal') + '">' + (past ? 'done / passed' : 'upcoming') + '</span></td></tr>';
      }).join('');
      $('#calOut').innerHTML = '<table class="ab-table"' + GST_TIPS + '><thead><tr><th>Due date</th><th>Obligation</th><th class="ab-right">Status today</th></tr></thead><tbody>' + rows + '</tbody></table>' +
        '<p class="ab-small ab-muted" style="margin-top:8px">Standard calendar under the chosen frequency; QRMP GSTR-3B day varies 22nd–24th by state — shown as the 24th, verify your state slab. GSTR-2B auto-generates on the 14th (no filing).</p>';
    }
    function calIcs() {
      var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//saralhelp//GST calendar//EN'];
      calDates().forEach(function (x) {
        if (x.d < new Date()) return;
        var ds = x.d.toISOString().slice(0, 10).replace(/-/g, '');
        lines.push('BEGIN:VEVENT', 'UID:gst-' + ds + '-' + Math.random().toString(36).slice(2, 8) + '@saralhelp.com', 'DTSTAMP:' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + 'T000000Z', 'DTSTART;VALUE=DATE:' + ds, 'SUMMARY:' + x.label, 'DESCRIPTION:GST compliance due date — generated by saralhelp.com GST tools', 'END:VEVENT');
      });
      lines.push('END:VCALENDAR');
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar' }));
      a.download = 'gst-compliance-fy2026-27.ics'; a.click();
      C.toast('Calendar file downloaded');
    }
    var GST_FAQ = [
      { q: 'What are the GST rates after the GST 2.0 rationalisation?', a: 'Since 22 September 2025 the main slabs are 5% and 18%, with 40% for luxury and sin goods (cars above the small-car engine caps, motorcycles above 350cc, cigarettes, carbonated drinks) and a nil/exempt list covering items like loose milk, bread, and most fresh food. The old 12% and 28% slabs were merged away — most 12% items moved to 5% and most 28% items to 18%. Special rates with compensation cess survive for a notified few; verify each item on cbic-gst.gov.in.' },
      { q: 'In what order must I use my input tax credit under Rule 88A?', a: 'IGST credit must first be applied against IGST liability. Whatever IGST credit remains can then pay CGST or SGST in any order or proportion you choose. CGST credit can pay only CGST (plus IGST) and SGST credit only SGST (plus IGST) — CGST and SGST can never cross-utilise against each other. Only the leftover cash portion is paid in cash through PMT-06.' },
      { q: 'What interest does GST charge for late filing or wrong ITC?', a: 'Section 50 charges 18% per annum interest on the net cash liability (tax after ITC set-off) from the due date to the date of payment — computed in cash, not on the gross tax. On input tax credit that was wrongly availed and utilised, section 50(3) prescribes interest up to 24% per annum, applied only to the extent the credit was actually utilised, until it is reversed (rule 88B).' },
      { q: 'Which expenses are blocked from input tax credit under section 17(5)?', a: 'Motor vehicles with seating under 13 for personal use, food and beverages including outdoor catering, club and fitness memberships, works contracts and construction of immovable property on your own account, goods for personal consumption, goods lost or stolen or written off, and free gifts or samples. Each block has narrow exceptions — plant and machinery, statutory employer food obligations, or destruction by fire or natural calamity.' },
      { q: 'When must I pay GST under reverse charge (RCM)?', a: 'For notified supplies under section 9(3) — goods transport agency freight for registered recipients, legal services from advocates to business entities, director services including sitting fees, sponsorship between bodies corporate, security services from non-corporate suppliers, and renting of motor vehicles in specified cases — and for imports of services under 9(4)/IGST. The recipient pays the tax in cash through self-invoicing and reports it in GSTR-3B Tables 3.1(d)/4(A)(3); the tax is paid in cash, not from ITC.' }
    ];
    function injectGstSchema() {
      if (document.getElementById('sh-gst-jsonld')) return;
      var graph = [
        { '@type': 'SoftwareApplication', name: 'GST 2.0 Tools & CA Practice Suite — SaralHelp', url: 'https://saralhelp.com/finance/#tax/gst-tools', applicationCategory: 'FinanceApplication', operatingSystem: 'Web', isAccessibleForFree: true, offers: { '@type': 'Offer', price: 0, priceCurrency: 'INR' }, description: 'Ten GST tools for MSMEs and CAs: inclusive/exclusive GST calculator with GSTIN checksum validator, A4 tax invoice builder with PDF export, HSN/SAC rate finder, composition vs regular comparator, e-way bill and e-invoice checker, Rule 88A ITC set-off visualiser, GSTR-2B vs purchase-register reconciler, late fee and section 50 interest calculator, section 17(5) blocked credits with Rule 42 reversal, and a reverse-charge lookup with a compliance calendar. Everything runs in the browser.' },
        { '@type': 'FAQPage', mainEntity: GST_FAQ.map(function (x) { return { '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } }; }) }
      ];
      var s = document.createElement('script');
      s.id = 'sh-gst-jsonld'; s.type = 'application/ld+json';
      s.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
      document.head.appendChild(s);
    }
    function renderGst() {
      var faq = document.createElement('section');
      $('#txBody').innerHTML = gstNav();
      showGstTool('calc');
      injectGstSchema(); injectFaqCss();
      faq.className = 'ab-section'; faq.setAttribute('aria-labelledby', 'gstFaqTitle');
      faq.innerHTML = '<div class="ab-between"><h3 class="ab-card-title" id="gstFaqTitle">GST rules, in plain terms</h3><span class="ab-small ab-muted">Slabs · Rule 88A · Sec 50 · 17(5) · RCM</span></div><div class="fqg-host" id="gstFaq"></div>';
      $('#txBody').appendChild(faq);
      txFaq('gstFaq', GST_FAQ, 'gst', [{ id: 'c1', label: 'GST 2.0 rates' }, { id: 'c2', label: 'Input tax credit' }, { id: 'c3', label: 'Interest & late fees' }, { id: 'c4', label: 'Reverse charge' }], ['c1', 'c2', 'c3', 'c2', 'c4'], 'GST FAQ categories');
    }

    // ---- Salary & Gains (v9: 8-tool suite, 2 tracks) ----
    // Verified statutory constants (web-verified 22 Dec 2026): Rule 279 Income-tax Rules 2026 - 50% HRA cities
    // Delhi/Mumbai/Kolkata/Chennai/Bengaluru/Hyderabad/Pune/Ahmedabad from FY 2026-27; gratuity exempt 20L (10(10));
    // leave encashment 25L (10(10AA)); sec 111A STCG 20%, sec 112A LTCG 12.5% above 1.25L; sec 112 property:
    // resident individual/HUF, land/building acquired before 23 Jul 2024 -> lower of 12.5% no-indexation vs 20% with
    // indexation; sec 54EC 50L/6 months/5yr lock; holding: 12m listed equity/equity MF/equity ETF/gold ETF, 24m property/
    // unlisted/physical gold, debt MFs bought on/after 1 Apr 2023 always slab. CII: Notif 85/2026 (FY 2026-27 = 384).
    var SG_CII = { '2001': 100, '2002': 105, '2003': 109, '2004': 113, '2005': 117, '2006': 122, '2007': 129, '2008': 137, '2009': 148, '2010': 167, '2011': 184, '2012': 200, '2013': 220, '2014': 240, '2015': 254, '2016': 264, '2017': 272, '2018': 280, '2019': 289, '2020': 301, '2021': 317, '2022': 331, '2023': 348, '2024': 363, '2025': 376, '2026': 384 };
    var SG_METROS = ['Delhi', 'Mumbai', 'Kolkata', 'Chennai', 'Bengaluru', 'Hyderabad', 'Pune', 'Ahmedabad'];
    var SG_TIPS = 'style="font-variant-numeric:tabular-nums;font-feature-settings:\'tnum\' 1"';
    var sgTool = 'ctc';
    function marginalPct(t) { var s = rules.new_regime.slabs; for (var i = 0; i < s.length; i++) { var top = s[i].up_to == null ? Infinity : s[i].up_to; if (t <= top) return s[i].rate_pct; } return s[s.length - 1].rate_pct; }
    function sgNav() {
      var tracks = [['Salary & Career', [['ctc', 'CTC → in-hand'], ['offer', 'Offer comparator'], ['hra', 'HRA optimizer'], ['exit', 'Gratuity · leave · NPS']]], ['Capital Gains & Equity', [['eq', 'Equity & 112A harvester'], ['prop', 'Property grandfathering'], ['esop', 'ESOP / RSU 2-stage'], ['matrix', 'Asset tax matrix']]]];
      var out = '<div class="ab-card"><div class="ab-between" style="flex-wrap:wrap;gap:6px"><div><h3 class="ab-card-title">Salary &amp; Gains — 8 tools</h3><span class="ab-card-note">FY 2026-27 · Rule 279 8-city HRA · sec 112A ₹1.25L · CII 384</span></div><span class="ab-badge ab-badge-teal">🔒 100% on-device</span></div>';
      tracks.forEach(function (tr) {
        out += '<div style="margin-top:10px"><span class="ab-small ab-muted" style="font-weight:600">' + tr[0] + '</span><div class="ab-row" style="gap:8px;flex-wrap:wrap;margin-top:6px">';
        tr[1].forEach(function (t) { out += '<button class="ab-btn ab-btn-sm' + (sgTool === t[0] ? ' ab-btn-primary' : '') + '" data-st="' + t[0] + '">' + esc(t[1]) + '</button>'; });
        out += '</div></div>';
      });
      return out + '</div><div id="sgBox" style="margin-top:14px"></div>';
    }
    function showSgTool(t) {
      sgTool = t || sgTool;
      $('#sgBox').innerHTML = '<div class="ab-card" aria-busy="true"><div class="ab-skel" style="height:100px"></div></div>';
      var map = { ctc: sgCtc, offer: sgOffer, hra: sgHra, exit: sgExit, eq: sgEq, prop: sgProp, esop: sgEsop, matrix: sgMatrix };
      Object.keys(charts).forEach(function (k) { if (k.indexOf('sg') === 0) killChart(k); });
      map[sgTool]();
    }
    function sgField(id, label, val, step, tip) {
      return '<div class="ab-field"><label for="' + id + '">' + (tip ? '<span title="' + esc(tip) + '" style="cursor:help">' + esc(label) + ' <span aria-hidden="true" style="color:var(--ab-muted)">?</span></span>' : esc(label)) + '</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="' + id + '" type="number" min="0" step="' + (step || 10000) + '" value="' + val + '"></div></div>';
    }
    function sgCard(title, note, body) { return '<div class="ab-card" style="margin-top:14px"><div class="ab-between"><h3 class="ab-card-title">' + title + '</h3>' + (note ? '<span class="ab-card-note">' + note + '</span>' : '') + '</div>' + body + '</div>'; }
    function sgKpi(k, v, sub, accent) { return '<div class="ab-kpi" data-accent="' + accent + '"><div class="ab-kpi-k">' + k + '</div><div class="ab-kpi-v">' + v + '</div><div class="ab-kpi-sub">' + sub + '</div></div>'; }

    // Tool 1 - CTC to in-hand
    function sgCtc() {
      $('#sgBox').innerHTML = sgCard('CTC → monthly in-hand decoder', 'new vs old regime · statutory PF cap', '<div class="ab-row" style="gap:8px;flex-wrap:wrap;margin-top:12px">' +
        [1200000, 2000000, 3500000, 6000000].map(function (v) { return '<button class="ab-btn ab-btn-sm" data-spreset="' + v + '">₹' + (v / 100000) + 'L</button>'; }).join('') + '</div>' +
        '<div class="ab-grid-2" style="margin-top:12px;grid-template-columns:5fr 7fr"><div class="ab-stack" style="gap:10px">' +
        sgField('sgCtc', 'Annual CTC (₹)', 2000000, 50000) +
        '<div class="ab-tool-grid" style="grid-template-columns:1fr 1fr">' +
        '<div class="ab-field"><label for="sgBasicPct" title="Basic salary as a share of CTC - typically 35-50%">Basic % of CTC</label><div class="ab-input-group"><input class="ab-input" id="sgBasicPct" type="number" min="10" max="100" step="1" value="40"><span class="ab-suffix">%</span></div></div>' +
        '<div class="ab-field"><label for="sgHraPct" title="HRA as a share of CTC - commonly half of basic">HRA % of CTC</label><div class="ab-input-group"><input class="ab-input" id="sgHraPct" type="number" min="0" max="50" step="1" value="20"><span class="ab-suffix">%</span></div></div>' +
        '<div class="ab-field"><label for="sgBonusPct" title="Variable pay - not part of fixed monthly cash">Variable bonus % of CTC</label><div class="ab-input-group"><input class="ab-input" id="sgBonusPct" type="number" min="0" max="50" step="1" value="5"><span class="ab-suffix">%</span></div></div>' +
        '<div class="ab-field"><label for="sgGratPct" title="Gratuity provision most CTCs carry (4.81% of basic is about 2% of CTC)">Gratuity % of CTC</label><div class="ab-input-group"><input class="ab-input" id="sgGratPct" type="number" min="0" max="10" step="0.01" value="2"><span class="ab-suffix">%</span></div></div>' +
        '<div class="ab-field"><label for="sgNpsPct" title="Employer NPS under 80CCD(2) - up to 14% of basic in the new regime">Employer NPS % of basic</label><div class="ab-input-group"><input class="ab-input" id="sgNpsPct" type="number" min="0" max="14" step="1" value="0"><span class="ab-suffix">%</span></div></div>' +
        '<div class="ab-field"><label for="sgPfMode">Employer PF mode</label><select class="ab-select" id="sgPfMode"><option value="cap">Statutory cap ₹1,800/mo</option><option value="full">12% of full basic</option></select></div>' +
        '</div>' +
        '<div class="ab-field"><label for="sgRent" title="Annual rent paid - used for the old-regime HRA exemption (the new regime has no HRA)">Annual rent (old-regime HRA)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="sgRent" type="number" min="0" step="10000" value="0"></div></div>' +
        '<label class="ab-compare-toggle"><input type="checkbox" id="sgMetro"> Rent in a 50% city (Rule 279: Delhi, Mumbai, Kolkata, Chennai, Bengaluru, Hyderabad, Pune, Ahmedabad)</label>' +
        '<p class="ab-small ab-neg" id="sgCtcNote" style="margin:0"></p>' +
        '<div class="ab-row" style="gap:8px"><button class="ab-btn ab-btn-sm" type="button" id="sgCtcPdf">Download CTC breakdown (PDF)</button></div></div>' +
        '<div><div class="ab-grid-3">' + sgKpi('Monthly in-hand — new regime', '<span id="sgInNew">—</span>', 'after employee PF, prof tax &amp; tax', 'teal') + sgKpi('Monthly in-hand — old regime', '<span id="sgInOld">—</span>', 'assumes only employee PF as 80C', 'indigo') + sgKpi('Annual tax + PF outflow', '<span id="sgOut">—</span>', 'employee side, new regime', 'amber') + '</div>' +
        '<div class="ab-chart" style="height:150px;margin-top:10px"><canvas id="sgFlow" role="img" aria-label="Monthly CTC split between in-hand cash, taxes and locked employer contributions"></canvas></div>' +
        '<div class="ab-chart" style="height:150px;margin-top:8px"><canvas id="sgDonut" role="img" aria-label="Monthly take-home versus deductions"></canvas></div></div></div>') +
        '<p class="ab-card-note" style="margin-top:8px">Model: employer PF and the gratuity provision are not taxable perquisites; employer NPS stays in salary and is deducted u/s 80CCD(2) (up to 14% of basic, new regime). The old-regime estimate uses no deductions beyond employee PF (80C), professional tax and HRA-from-rent. Bonus is paid annually, not monthly - it is in the tax figure but not in the monthly in-hand. Verify against your actual structure.</p>';
      sgUpdateCtc();
    }
    function ctcSplit() {
      var ctc = C.num($('#sgCtc').value), bp = C.num($('#sgBasicPct').value), hp = C.num($('#sgHraPct').value), bo = C.num($('#sgBonusPct').value), gr = C.num($('#sgGratPct').value), np = C.num($('#sgNpsPct').value), cap = $('#sgPfMode').value === 'cap';
      var basic = ctc * bp / 100, hra = ctc * hp / 100, bonus = ctc * bo / 100, grat = ctc * gr / 100;
      var pfE = cap ? 21600 : basic * 0.12, npsE = basic * np / 100;
      var special = Math.max(0, ctc - basic - hra - bonus - grat - pfE - npsE);
      return { ctc: ctc, basic: basic, hra: hra, bonus: bonus, grat: grat, pfE: pfE, npsE: npsE, special: special, overflow: basic + hra + bonus + grat + pfE + npsE > ctc };
    }
    function sgUpdateCtc() {
      if (!$('#sgInNew')) return;
      var s = ctcSplit(), rent = C.num($('#sgRent').value), metro = $('#sgMetro').checked;
      var gross = Math.max(0, s.ctc - s.pfE - s.grat);
      var npsDed = Math.min(s.npsE, 0.14 * s.basic);
      var newT = taxRegime('new', Math.max(0, gross - rules.new_regime.standard_deduction - npsDed), 0).total;
      var hraEx = rent > 0 ? Math.max(0, Math.min(s.hra, rent - 0.1 * s.basic, (metro ? 0.5 : 0.4) * s.basic)) : 0;
      var oldT = taxRegime('old', Math.max(0, gross - rules.old_regime.standard_deduction - hraEx - 21600 - 2400), 0).total;
      var empPF = s.pfE, prof = 2400;
      var inNew = (s.ctc - s.bonus - s.grat - s.npsE - empPF - prof - newT) / 12;
      var inOld = (s.ctc - s.bonus - s.grat - s.npsE - empPF - prof - oldT) / 12;
      $('#sgInNew').textContent = money(inNew); $('#sgInOld').textContent = money(inOld);
      $('#sgOut').textContent = money(newT + empPF) + ' / yr';
      $('#sgCtcNote').textContent = s.overflow ? 'Structure exceeds CTC - special allowance floored at zero.' : '';
      var col = themeColors(), cv1 = document.getElementById('sgFlow'), cv2 = document.getElementById('sgDonut');
      if (root.Chart && cv1) {
        killChart('sgflow');
        charts.sgflow = new root.Chart(cv1, { type: 'bar', data: { labels: ['Monthly cash', 'Employer-locked (non-cash)'], datasets: [
          { label: 'In-hand', data: [inNew, 0].map(Math.round), backgroundColor: col.teal },
          { label: 'Income tax', data: [newT / 12, 0].map(Math.round), backgroundColor: col.rose },
          { label: 'Employee PF', data: [empPF / 12, 0].map(Math.round), backgroundColor: col.amber },
          { label: 'Prof tax', data: [200, 0].map(Math.round), backgroundColor: col.muted },
          { label: 'Employer PF / NPS / gratuity', data: [0, (s.pfE + s.npsE + s.grat) / 12].map(Math.round), backgroundColor: col.indigo },
          { label: 'Variable bonus (annual)', data: [0, s.bonus / 12].map(Math.round), backgroundColor: col.grid }] },
          options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { color: col.muted, boxWidth: 10, font: { size: 9 } } }, tooltip: { callbacks: { label: function (c) { return c.dataset.label + ': ' + money(c.raw) + '/mo'; } } } }, scales: { x: { stacked: true, ticks: { color: col.muted, font: { size: 9 }, callback: function (v) { return '₹' + (v / 1000) + 'k'; } }, grid: { color: col.grid } }, y: { stacked: true, ticks: { color: col.muted, font: { size: 10 } }, grid: { display: false } } } } });
      }
      if (root.Chart && cv2) {
        killChart('sgdonut');
        charts.sgdonut = new root.Chart(cv2, { type: 'doughnut', data: { labels: ['In-hand (new)', 'Income tax', 'Employee PF + prof tax'], datasets: [{ data: [Math.round(inNew), Math.round(newT / 12), Math.round((empPF + prof) / 12)], backgroundColor: [col.teal, col.rose, col.amber], borderWidth: 0 }] }, options: { responsive: true, maintainAspectRatio: false, cutout: '62%', plugins: { legend: { position: 'right', labels: { color: col.muted, boxWidth: 10, font: { size: 10 } } }, tooltip: { callbacks: { label: function (c) { return c.label + ': ' + money(c.raw) + '/mo'; } } } } } });
      }
    }
    function sgCtcPdf() {
      var s = ctcSplit();
      var rs = function (x) { return String(x).replace(/₹/g, 'Rs '); };
      var t = C.pdfOpen('CTC breakdown — FY 2026-27', 'Salary-structure split computed in-browser from your inputs. Employer PF and gratuity provision are treated as non-taxable; employer NPS deducted u/s 80CCD(2) up to 14% of basic.');
      if (!t) { C.toast('PDF library unavailable'); return; }
      C.pdfSection(t, 'Components');
      C.pdfTable(t,
        [{ x: 40, w: 300, label: 'Component' }, { x: 340, w: 215, label: 'Amount', align: 'right' }],
        [
          ['Annual CTC', rmoney(s.ctc)],
          ['Basic (' + C.num($('#sgBasicPct').value) + '%)', rmoney(s.basic)],
          ['HRA (' + C.num($('#sgHraPct').value) + '%)', rmoney(s.hra)],
          ['Special allowance (residual)', rmoney(s.special)],
          ['Variable bonus (' + C.num($('#sgBonusPct').value) + '%)', rmoney(s.bonus)],
          ['Gratuity provision (' + C.num($('#sgGratPct').value) + '%)', rmoney(s.grat)],
          ['Employer PF', rmoney(s.pfE)],
          ['Employer NPS 80CCD(2)', rmoney(s.npsE)],
          ['Monthly in-hand — new regime', rs($('#sgInNew').textContent)],
          ['Monthly in-hand — old regime', rs($('#sgInOld').textContent)],
          ['Annual tax + employee PF (new regime)', rs($('#sgOut').textContent)],
        ], { bold: function (r) { return r[0].indexOf('Monthly in-hand') === 0; } });
      C.pdfLine(t, 'Indicative model computed in-browser on saralhelp.com — employer PF and gratuity provision treated as non-taxable, employer NPS deducted u/s 80CCD(2) up to 14% of basic. Verify against your actual offer letter and payslips.', 8.5);
      C.pdfFoot(t, 'Indicative salary model; verify against your offer letter and payslips.');
      t.doc.save('ctc-breakdown.pdf'); C.toast('PDF downloaded');
    }

    // Tool 2 - offer comparator
    function sgOffer() {
      $('#sgBox').innerHTML = sgCard('Job offer comparator', 'post-tax liquid cash vs equity notional', '<div class="ab-grid-2" style="margin-top:12px">' +
        ['A', 'B'].map(function (x) {
          return '<div class="ab-card" style="box-shadow:none;background:var(--ab-canvas)"><h4 class="ab-card-title" style="font-size:13px">' + (x === 'A' ? 'Current / Offer A' : 'New Offer B') + '</h4><div class="ab-tool-grid" style="grid-template-columns:1fr 1fr;margin-top:8px">' +
            '<div class="ab-field"><label for="sgF' + x + '">Fixed CTC (₹/yr)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="sgF' + x + '" type="number" min="0" step="50000" value="' + (x === 'A' ? 1800000 : 2400000) + '"></div></div>' +
            '<div class="ab-field"><label for="sgV' + x + '">Variable %</label><div class="ab-input-group"><input class="ab-input" id="sgV' + x + '" type="number" min="0" max="100" step="1" value="' + (x === 'A' ? 10 : 15) + '"><span class="ab-suffix">%</span></div></div>' +
            '<div class="ab-field"><label for="sgJ' + x + '">Joining bonus (₹, year 1)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="sgJ' + x + '" type="number" min="0" step="25000" value="0"></div></div>' +
            '<div class="ab-field"><label for="sgE' + x + '">ESOP / RSU vest (₹/yr, notional)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="sgE' + x + '" type="number" min="0" step="100000" value="0"></div></div></div></div>';
        }).join('') + '</div>' +
        '<div id="sgOfferOut" style="margin-top:12px"></div>' +
        '<div class="ab-chart" style="height:190px;margin-top:8px"><canvas id="sgCmp" role="img" aria-label="Offer A versus Offer B cash and equity comparison"></canvas></div>');
      sgUpdateOffer();
    }
    function sgUpdateOffer() {
      var out = $('#sgOfferOut'); if (!out) return;
      var m = null;
      var rows = ['A', 'B'].map(function (x) {
        var f = C.num($('#sgF' + x).value), vp = C.num($('#sgV' + x).value), j = C.num($('#sgJ' + x).value), e = C.num($('#sgE' + x).value);
        var v = f * vp / 100;
        if (m == null) m = marginalPct(Math.max(0, f + v - rules.new_regime.standard_deduction)) * 1.04 / 100;
        var cash = (f + v + j) * (1 - m);
        return { x: x, f: f, v: v, j: j, e: e, cash: cash };
      });
      var diff = (rows[1].cash - rows[0].cash) / 12;
      var winner = diff >= 0 ? 'Offer B' : 'Offer A';
      out.innerHTML = '<div class="ab-grid-3">' +
        sgKpi('Monthly liquid cash — A', money(rows[0].cash / 12), 'post-tax fixed + variable' + (rows[0].j ? ' + joining bonus' : ''), 'indigo') +
        sgKpi('Monthly liquid cash — B', money(rows[1].cash / 12), 'post-tax fixed + variable' + (rows[1].j ? ' + joining bonus' : ''), 'teal') +
        sgKpi('True cash difference', money(Math.abs(diff)) + '/mo', winner + ' pays more liquid cash', Math.abs(diff) > 5000 ? 'rose' : 'amber') + '</div>' +
        '<div class="ab-verdict ab-mt">' + winner + ' wins on liquid cash by ' + money(Math.abs(diff)) + '/mo (' + money(Math.abs(diff) * 12) + '/yr). ESOP value is shown as pre-tax notional - it becomes cash only after vesting, exercise tax at your slab rate and sale (see the ESOP tool). Joining bonus is one-time and included in year-1 cash.</div>';
      var cv = document.getElementById('sgCmp');
      if (root.Chart && cv) {
        killChart('sgcmp');
        var col = themeColors();
        charts.sgcmp = new root.Chart(cv, { type: 'bar', data: { labels: ['Offer A', 'Offer B'], datasets: [
          { label: 'Post-tax liquid cash (yr 1)', data: rows.map(function (r) { return Math.round(r.cash); }), backgroundColor: col.teal },
          { label: 'Tax on cash', data: rows.map(function (r) { return Math.round((r.f + r.v + r.j) * m - r.cash); }), backgroundColor: col.rose },
          { label: 'ESOP notional (pre-tax)', data: rows.map(function (r) { return Math.round(r.e); }), backgroundColor: col.indigo }] },
          options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { color: col.muted, boxWidth: 10, font: { size: 10 } } } }, scales: { x: { stacked: true, grid: { display: false }, ticks: { color: col.muted } }, y: { stacked: true, ticks: { color: col.muted, callback: function (v) { return '₹' + (v / 100000) + 'L'; } }, grid: { color: col.grid } } } } });
      }
    }

    // Tool 3 - HRA optimizer
    function sgHra() {
      $('#sgBox').innerHTML = sgCard('HRA exemption optimizer', 'Rule 279 · FY 2026-27 metro list', '<div class="ab-tool-grid" style="margin-top:12px">' +
        '<div class="ab-field"><label for="sgHBasic">Basic + DA (₹/month)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="sgHBasic" type="number" min="0" step="1000" value="60000"></div></div>' +
        '<div class="ab-field"><label for="sgHRec">HRA received (₹/month)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="sgHRec" type="number" min="0" step="500" value="25000"></div></div>' +
        '<div class="ab-field"><label for="sgHRent">Rent paid (₹/month)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="sgHRent" type="number" min="0" step="500" value="22000"></div></div>' +
        '<div class="ab-field"><label for="sgHCity">City</label><select class="ab-select" id="sgHCity">' + SG_METROS.map(function (c) { return '<option>' + c + '</option>'; }).join('') + '<option>Other city (40%)</option></select></div></div>' +
        '<div id="sgHraOut" style="margin-top:12px"></div>' +
        '<div class="ab-chart" style="height:160px;margin-top:8px"><canvas id="sgHra" role="img" aria-label="The three HRA exemption clauses compared"></canvas></div>');
      sgUpdateHra();
    }
    function sgUpdateHra() {
      var out = $('#sgHraOut'); if (!out) return;
      var b = C.num($('#sgHBasic').value), rec = C.num($('#sgHRec').value), rent = C.num($('#sgHRent').value);
      var metro = $('#sgHCity').value !== 'Other city (40%)', f = metro ? 0.5 : 0.4;
      var c1 = rec, c2 = f * b, c3 = Math.max(0, rent - 0.1 * b);
      var ex = Math.max(0, Math.min(c1, c2, c3));
      var optRent = rec + 0.1 * b;
      out.innerHTML = '<div class="ab-grid-3">' +
        sgKpi('Exempt HRA', money(ex) + '/mo', money(ex * 12) + '/yr — the least of the three clauses', 'teal') +
        sgKpi('Taxable HRA', money(Math.max(0, rec - ex)) + '/mo', 'added back to taxable salary', 'rose') +
        sgKpi('City factor', metro ? '50% of basic' : '40% of basic', metro ? $('#sgHCity').value + ' is a Rule 279 50% city (FY 2026-27)' : 'Non-metro cities keep the 40% limit', 'indigo') + '</div>' +
        '<div class="ab-verdict ab-mt">Binding clause: ' + (ex === c3 ? 'rent − 10% of basic' : ex === c2 ? (metro ? '50' : '40') + '% of basic' : 'actual HRA received') + '. To claim your full ' + money(rec) + '/mo HRA you would need rent of at least <strong' + SG_TIPS + '>' + money(optRent) + '/mo</strong> (HRA + 10% of basic) - only worth it if the extra rent is below the tax you save.</div>';
      var cv = document.getElementById('sgHra');
      if (root.Chart && cv) {
        killChart('sghra');
        var col = themeColors();
        var vals = [c1, c2, c3], labels = ['Actual HRA received', (metro ? '50' : '40') + '% of basic', 'Rent − 10% of basic'];
        var minV = Math.min.apply(null, vals);
        charts.sghra = new root.Chart(cv, { type: 'bar', data: { labels: labels, datasets: [{ data: vals.map(Math.round), backgroundColor: vals.map(function (v) { return v === minV ? col.teal : col.grid; }), borderRadius: 4, maxBarThickness: 26 }] }, options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { return money(c.raw) + '/mo'; } } } }, scales: { x: { ticks: { color: col.muted, font: { size: 9 }, callback: function (v) { return '₹' + (v / 1000) + 'k'; } }, grid: { color: col.grid } }, y: { ticks: { color: col.muted, font: { size: 10 } }, grid: { display: false } } } } });
      }
    }

    // Tool 4 - gratuity, leave encashment, NPS shield
    function sgExit() {
      $('#sgBox').innerHTML = sgCard('Gratuity &amp; leave encashment exit pay', '10(10) ₹20L · 10(10AA) ₹25L', '<div class="ab-tool-grid" style="margin-top:12px">' +
        '<div class="ab-field"><label for="sgGLast">Last drawn Basic + DA (₹/month)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="sgGLast" type="number" min="0" step="1000" value="80000"></div></div>' +
        '<div class="ab-field"><label for="sgGYrs" title="Completed years - a stint over 6 months rounds up">Completed years of service</label><div class="ab-input-group"><input class="ab-input" id="sgGYrs" type="number" min="0" step="1" value="12"><span class="ab-suffix">yrs</span></div></div>' +
        '<div class="ab-field"><label for="sgGCov">Gratuity Act coverage</label><select class="ab-select" id="sgGCov"><option value="covered">Covered (15/26 × last salary)</option><option value="non">Not covered (15/30 × 10-month avg)</option></select></div>' +
        '<div class="ab-field"><label for="sgGLeave">Unavailed leave days (earned leave balance)</label><div class="ab-input-group"><input class="ab-input" id="sgGLeave" type="number" min="0" step="1" value="180"><span class="ab-suffix">days</span></div></div></div>' +
        '<div id="sgExitOut" style="margin-top:12px"></div>' +
        '<div class="ab-row" style="gap:12px;flex-wrap:wrap;margin-top:8px">' +
        '<div style="flex:1;min-width:220px"><div class="ab-kpi-k">Gratuity vs ₹20L exempt</div><div class="ab-meter" role="img" aria-label="Gratuity against the 20 lakh exemption"><div id="sgMeterG" class="ab-meter-fill" style="width:0%"></div></div><span class="ab-small ab-muted" id="sgMeterGT"></span></div>' +
        '<div style="flex:1;min-width:220px"><div class="ab-kpi-k">Leave encashment vs ₹25L exempt</div><div class="ab-meter" role="img" aria-label="Leave encashment against the 25 lakh exemption"><div id="sgMeterL" class="ab-meter-fill" style="width:0%"></div></div><span class="ab-small ab-muted" id="sgMeterLT"></span></div></div>') +
        '<p class="ab-small ab-muted" style="margin-top:10px"><strong>Bonus — the 80CCD(2) NPS shield:</strong> every ₹1,00,000 of employer NPS saves about ₹43,680 of new-regime tax at the 30% slab (30% + 4% cess), at zero cash-flow cost because the money was employer compensation anyway. Model your exact structure with the "CTC → in-hand" tool above — it deducts employer NPS u/s 80CCD(2) up to 14% of basic live.</p>';
      sgUpdateExit();
    }
    function sgUpdateExit() {
      var out = $('#sgExitOut'); if (!out) return;
      var sal = C.num($('#sgGLast').value), yrs = Math.max(0, Math.floor(C.num($('#sgGYrs').value))), leave = Math.max(0, C.num($('#sgGLeave').value));
      var covered = $('#sgGCov').value === 'covered';
      var grat = covered ? 15 / 26 * sal * yrs : 15 / 30 * sal * yrs;
      var gratEx = Math.min(grat, 2000000);
      var leaveCapDays = Math.min(leave, 30 * yrs);
      var leaveVal = leaveCapDays * (sal / 30);
      var leaveEx = Math.min(leaveVal, 10 * sal, 2500000);
      out.innerHTML = '<div class="ab-result-rows"' + SG_TIPS + '>' +
        '<div><span>Gratuity payable (' + (covered ? '15/26 × last salary × yrs' : '15/30 × salary × yrs') + ')</span><span>' + money(grat) + '</span></div>' +
        '<div><span>Tax-exempt gratuity (cap ₹20,00,000)</span><span class="ab-pos"><strong>' + money(gratEx) + '</strong></span></div>' +
        (grat > 2000000 ? '<div><span>Taxable gratuity above cap</span><span class="ab-neg">' + money(grat - 2000000) + '</span></div>' : '') +
        '<div><span>Leave encashment value (' + Math.round(leaveCapDays) + ' days counted, max 30/yr × ' + yrs + ' yrs)</span><span>' + money(leaveVal) + '</span></div>' +
        '<div><span>Tax-exempt leave encashment (least of value, 10-mo avg salary, ₹25L)</span><span class="ab-pos"><strong>' + money(leaveEx) + '</strong></span></div>' +
        (leaveVal > 2500000 ? '<div><span>Taxable leave encashment above ₹25L cap</span><span class="ab-neg">' + money(leaveVal - 2500000) + '</span></div>' : '') + '</div>' +
        '<p class="ab-small ab-muted" style="margin-top:8px">Non-covered employers use the 10-month average salary in place of the last drawn salary. Government employees are fully exempt from both. The ₹25L leave cap is a lifetime limit across employers (notified May 2023).</p>';
      var gPct = Math.min(100, grat / 2000000 * 100), lPct = Math.min(100, leaveVal / 2500000 * 100);
      var mg = document.getElementById('sgMeterG'), ml = document.getElementById('sgMeterL');
      if (mg) { mg.style.width = gPct + '%'; $('#sgMeterGT').textContent = money(grat) + ' of ₹20L (' + Math.round(gPct) + '%)'; }
      if (ml) { ml.style.width = lPct + '%'; $('#sgMeterLT').textContent = money(leaveVal) + ' of ₹25L (' + Math.round(lPct) + '%)'; }
    }
    // Tool 5 - equity & 112A harvester
    function sgEq() {
      $('#sgBox').innerHTML = sgCard('Equity &amp; MF capital gains + sec 112A harvester', '111A 20% STCG · 112A 12.5% above ₹1.25L', '<div class="ab-row" style="gap:8px;flex-wrap:wrap;margin-top:12px"><button class="ab-btn ab-btn-sm" type="button" id="sgEqSample">Load sample trades</button><span class="ab-small ab-muted">Broker CSVs are not parsed - enter totals from your broker P&amp;L (formats differ per broker, and mis-parsing tax figures is worse than typing them).</span></div>' +
        '<div class="ab-tool-grid" style="margin-top:12px">' +
        sgField('sgEqBuy', 'Buy value — this lot (₹)', 400000, 10000) +
        sgField('sgEqSell', 'Sell value — this lot (₹)', 700000, 10000) +
        '<div class="ab-field"><label for="sgEqHold">Holding period</label><select class="ab-select" id="sgEqHold"><option value="st">12 months or less (STCG)</option><option value="lt">More than 12 months (LTCG)</option></select></div>' +
        sgField('sgEqUsed', 'LTCG gains already booked this FY (₹)', 0, 10000, 'Gains on listed equity/equity MFs already realised since 1 April - they consume the ₹1.25L exemption first.') + '</div>' +
        '<div id="sgEqOut" style="margin-top:12px"></div>' +
        '<div class="ab-grid-2" style="margin-top:8px"><div class="ab-chart" style="height:180px"><canvas id="sgBucket" role="img" aria-label="Rs 1.25 lakh tax-free LTCG bucket usage"></canvas></div><div class="ab-chart" style="height:180px"><canvas id="sgEqBar" role="img" aria-label="STCG versus LTCG tax comparison"></canvas></div></div>');
      sgUpdateEq();
    }
    function sgUpdateEq() {
      var out = $('#sgEqOut'); if (!out) return;
      var buy = C.num($('#sgEqBuy').value), sell = C.num($('#sgEqSell').value), lt = $('#sgEqHold').value === 'lt', used = C.num($('#sgEqUsed').value);
      var gain = Math.max(0, sell - buy);
      var bucketCap = 125000;
      var room = Math.max(0, bucketCap - used);
      var ltTax = Math.max(0, gain - room) * 0.125 * 1.04;
      var stTax = gain * 0.20 * 1.04;
      var chosen = lt ? ltTax : stTax;
      out.innerHTML = '<div class="ab-grid-3">' +
        sgKpi('Gain on this lot', money(gain), lt ? 'long-term (>12 months)' : 'short-term (≤12 months)', 'indigo') +
        sgKpi('Tax on this sale', money(chosen), lt ? '12.5% + cess after ₹' + Math.min(gain, room).toLocaleString('en-IN') + ' exemption room' : '20% + cess — sec 111A, no exemption', 'rose') +
        sgKpi('Same gain via the other route', lt ? money(stTax) : money(ltTax), lt ? 'if you had sold within 12 months (STCG 20%)' : 'if you hold past 12 months (LTCG 12.5%)', 'amber') + '</div>' +
        '<div class="ab-verdict ab-mt">' + (lt ? '' : 'This lot is short-term: ' + money(stTax - ltTax) + ' more tax than the LTCG route on the same gain. ') + 'Unused ₹1.25L exemption room this FY: <strong' + SG_TIPS + '>' + money(room) + '</strong>. Harvesting that much LTCG before 31 March books it at zero tax - a saving of ' + money(room * 0.125 * 1.04) + ' versus realising the same gains next year. You can re-buy immediately (India has no wash-sale rule); just avoid buying and selling the identical stock the same day for the fresh lot.</div>';
      var col = themeColors(), cb = document.getElementById('sgBucket'), cbar = document.getElementById('sgEqBar');
      if (root.Chart && cb) {
        killChart('sgbucket');
        var usedNow = Math.min(bucketCap, used + (lt ? Math.min(gain, room) : 0));
        charts.sgbucket = new root.Chart(cb, { type: 'doughnut', data: { labels: ['Exemption used', 'Room left'], datasets: [{ data: [Math.round(usedNow), Math.round(bucketCap - usedNow)], backgroundColor: [col.amber, col.teal], borderWidth: 0 }] }, options: { responsive: true, maintainAspectRatio: false, cutout: '62%', plugins: { legend: { position: 'bottom', labels: { color: col.muted, boxWidth: 10, font: { size: 10 } } }, tooltip: { callbacks: { label: function (c) { return c.label + ': ' + money(c.raw); } } } } } });
      }
      if (root.Chart && cbar) {
        killChart('sgeqbar');
        charts.sgeqbar = new root.Chart(cbar, { type: 'bar', data: { labels: ['Sell now — ' + (lt ? 'LTCG 12.5%' : 'STCG 20%'), lt ? 'If sold within 12m — STCG 20%' : 'If held past 12m — LTCG 12.5%'], datasets: [{ data: [Math.round(chosen), Math.round(lt ? stTax : ltTax)], backgroundColor: [col.teal, col.rose], borderRadius: 4, maxBarThickness: 50 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { return money(c.raw); } } } }, scales: { x: { ticks: { color: col.muted, font: { size: 9 } }, grid: { display: false } }, y: { ticks: { color: col.muted, callback: function (v) { return '₹' + (v / 1000) + 'k'; }, font: { size: 10 } }, grid: { color: col.grid } } } } });
      }
    }

    // Tool 6 - property grandfathering
    function sgFyOpts(sel) {
      return Object.keys(SG_CII).map(function (y) { return '<option value="' + y + '"' + (y === sel ? ' selected' : '') + '>FY ' + y + '-' + (String(+y + 1)).slice(2) + '</option>'; }).join('');
    }
    function sgProp() {
      $('#sgBox').innerHTML = sgCard('Property capital gains &amp; grandfathering comparator', 'sec 112 · acquired before 23 Jul 2024', '<div class="ab-tool-grid" style="margin-top:12px">' +
        '<div class="ab-field"><label for="sgPBuyY">Financial year of purchase</label><select class="ab-select" id="sgPBuyY">' + sgFyOpts('2010') + '</select></div>' +
        sgField('sgPBuy', 'Purchase price (₹)', 4000000, 100000) +
        '<div class="ab-field"><label for="sgPImpY" title="Improvements get their own indexed year">Improvement year (optional)</label><select class="ab-select" id="sgPImpY"><option value="">None</option>' + sgFyOpts('2018') + '</select></div>' +
        sgField('sgPImp', 'Improvement cost (₹)', 0, 50000) +
        sgField('sgPSell', 'Sale price (₹)', 12000000, 100000) +
        sgField('sgPExp', 'Transfer expenses - brokerage, stamp, legal (₹)', 100000, 10000) + '</div>' +
        '<div id="sgPropOut" style="margin-top:12px"></div>' +
        '<div class="ab-chart" style="height:190px;margin-top:8px"><canvas id="sgProp" role="img" aria-label="12.5 percent without indexation versus 20 percent with indexation"></canvas></div>') +
        sgCard('Sec 54 / 54EC reinvestment shield', 'applied to the optimal option', '<div class="ab-tool-grid" style="margin-top:12px">' +
        '<div class="ab-field"><label for="sgP54" title="Reinvested in one new residential house in India - the exemption is capped at ₹10 crore of the gain for transfers on/after 23 July 2024">New residential house u/s 54 (₹)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="sgP54" type="number" min="0" step="100000" value="0"></div></div>' +
        '<div class="ab-field"><label for="sgP54ec" title="NHAI/REC/PFC/IRFC capital-gains bonds within 6 months, 5-year lock, ₹50L cap per FY">54EC bonds (₹, cap ₹50L)</label><div class="ab-input-group"><span class="ab-prefix">₹</span><input class="ab-input" id="sgP54ec" type="number" min="0" step="50000" value="0"></div></div></div>' +
        '<div id="sgPExOut" style="margin-top:10px"></div>');
      sgUpdateProp();
    }
    function sgUpdateProp() {
      var out = $('#sgPropOut'); if (!out) return;
      var buyY = $('#sgPBuyY').value, impY = $('#sgPImpY').value;
      var cost = C.num($('#sgPBuy').value), imp = impY ? C.num($('#sgPImp').value) : 0, sell = C.num($('#sgPSell').value), exp = C.num($('#sgPExp').value);
      var net = Math.max(0, sell - exp);
      var gainA = Math.max(0, net - cost - imp);
      var ciiB = SG_CII[buyY] || 100, ciiI = impY ? (SG_CII[impY] || ciiB) : null;
      var indexed = cost * 384 / ciiB + (impY ? imp * 384 / ciiI : 0);
      var gainB = Math.max(0, net - indexed);
      var taxA = gainA * 0.125 * 1.04, taxB = gainB * 0.20 * 1.04;
      var grand = +buyY <= 2024;
      var option = grand ? (taxA <= taxB ? 'A' : 'B') : 'A';
      var taxWin = option === 'A' ? taxA : taxB;
      var gainWin = option === 'A' ? gainA : gainB;
      var saved = grand ? Math.abs(taxA - taxB) : 0;
      out.innerHTML = '<div class="ab-grid-3">' +
        sgKpi('Option A — 12.5% no indexation', money(taxA), 'gain ' + money(gainA), 'indigo') +
        (grand ? sgKpi('Option B — 20% with CII 384', money(taxB), 'gain ' + money(gainB) + ' after indexation', 'amber') : sgKpi('Option B — unavailable', '—', 'only for acquisition before 23 Jul 2024', 'muted')) +
        sgKpi('Optimal tax', money(taxWin), grand ? 'Option ' + option + ' saves ' + money(saved) + ' vs the other' : 'no grandfathering choice', 'teal') + '</div>' +
        '<div class="ab-verdict ab-mt">' + (grand ? 'Acquired in FY ' + buyY + '-' + (String(+buyY + 1)).slice(2) + ' — ' + (+buyY < 2024 ? 'grandfathering applies: as a resident individual/HUF you pay the lower of the two options.' : 'grandfathering applies only if the actual purchase date was before 23 July 2024 - check your sale deed.') : 'Acquired on/after 23 July 2024 - only the 12.5% no-indexation rate applies.') + (net - cost - imp < 0 ? ' Note: the no-indexation computation shows a loss (tax ₹0) while indexation can still produce taxable gain - check both.' : '') + '</div>';
      var cv = document.getElementById('sgProp');
      if (root.Chart && cv) {
        killChart('sgprop');
        var col = themeColors();
        charts.sgprop = new root.Chart(cv, { type: 'bar', data: { labels: ['Option A — 12.5% (no indexation)', grand ? 'Option B — 20% (CII indexed)' : 'Option B — n/a'], datasets: [{ data: [Math.round(taxA), grand ? Math.round(taxB) : 0], backgroundColor: [option === 'A' ? col.teal : col.indigo, grand ? (option === 'B' ? col.teal : col.amber) : col.grid], borderRadius: 4, maxBarThickness: 60 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { return money(c.raw); } } } }, scales: { x: { ticks: { color: col.muted, font: { size: 10 } }, grid: { display: false } }, y: { ticks: { color: col.muted, callback: function (v) { return '₹' + (v / 1000) + 'k'; }, font: { size: 10 } }, grid: { color: col.grid } } } } });
      }
      var ex = $('#sgPExOut');
      if (ex) {
        var inv54 = Math.min(C.num($('#sgP54').value), 10000000), inv54ec = Math.min(C.num($('#sgP54ec').value), 500000);
        var rem = Math.max(0, gainWin - Math.min(inv54, gainWin));
        var exempt = Math.min(inv54, gainWin) + Math.min(inv54ec, rem);
        var after = Math.max(0, gainWin - exempt);
        ex.innerHTML = '<div class="ab-result-rows"' + SG_TIPS + '>' +
          '<div><span>Gain carried into exemptions (optimal option)</span><span>' + money(gainWin) + '</span></div>' +
          '<div><span>Sec 54 — new residential house</span><span>− ' + money(Math.min(inv54, gainWin)) + '</span></div>' +
          '<div><span>Sec 54EC — bonds (₹50L cap)</span><span>− ' + money(Math.min(inv54ec, rem)) + '</span></div>' +
          '<div style="border-top:2px solid var(--ab-border-strong)"><span>Taxable gain after exemptions</span><span>' + money(after) + '</span></div>' +
          '<div><span>Tax after exemptions @ ' + (option === 'A' ? '12.5' : '20') + '% + cess</span><span class="ab-pos"><strong>' + money(after * (option === 'A' ? 0.13 : 0.208)) + '</strong></span></div></div>' +
          '<p class="ab-small ab-muted" style="margin-top:8px">Sec 54 applies to residential-property LTCG reinvested in one residential house in India (bought 1 year before to 2 years after, or under-construction within 3 years; exemption capped at ₹10 crore for transfers on/after 23 Jul 2024). Sec 54EC: land/building LTCG into notified bonds within 6 months, ₹50L per FY, 5-year lock-in.</p>';
      }
    }

    // Tool 7 - ESOP / RSU 2-stage
    function sgEsop() {
      $('#sgBox').innerHTML = sgCard('ESOP / RSU 2-stage tax visualizer', 'stage 1 perquisite @ slab · stage 2 capital gain', '<div class="ab-tool-grid" style="margin-top:12px">' +
        '<div class="ab-field"><label for="sgEType">Share type</label><select class="ab-select" id="sgEType"><option value="listed">Indian listed (STT paid)</option><option value="unlisted">Unlisted / foreign listed (incl. US RSUs)</option></select></div>' +
        '<div class="ab-field"><label for="sgEShares">Shares vesting / exercised</label><div class="ab-input-group"><input class="ab-input" id="sgEShares" type="number" min="0" step="1" value="500"><span class="ab-suffix">nos</span></div></div>' +
        sgField('sgEEx', 'Exercise price per share (₹)', 500, 10) +
        sgField('sgEFmv', 'FMV on exercise / vest date (₹)', 2200, 10) +
        sgField('sgESale', 'Sale price per share (₹)', 2600, 10) +
        '<div class="ab-field"><label for="sgEMonths" title="Holding counts from the exercise/allotment date. Indian listed: 12 months. Unlisted or foreign: 24 months.">Months between exercise and sale</label><div class="ab-input-group"><input class="ab-input" id="sgEMonths" type="number" min="0" step="1" value="8"><span class="ab-suffix">mo</span></div></div>' +
        sgField('sgEIncome', 'Your other annual taxable income (₹, for the slab rate)', 2000000, 50000) + '</div>' +
        '<div id="sgEsopOut" style="margin-top:12px"></div>' +
        '<div class="ab-chart" style="height:170px;margin-top:8px"><canvas id="sgEsop" role="img" aria-label="Tax at vesting versus tax at sale"></canvas></div>');
      sgUpdateEsop();
    }
    function sgUpdateEsop() {
      var out = $('#sgEsopOut'); if (!out) return;
      var type = $('#sgEType').value, n = Math.max(0, C.num($('#sgEShares').value)), ex = C.num($('#sgEEx').value), fmv = C.num($('#sgEFmv').value), sale = C.num($('#sgESale').value), months = Math.max(0, C.num($('#sgEMonths').value)), income = C.num($('#sgEIncome').value);
      var peri = Math.max(0, fmv - ex) * n;
      var mRate = marginalPct(Math.max(0, income - rules.new_regime.standard_deduction)) * 1.04 / 100;
      var t1 = peri * mRate;
      var gain = Math.max(0, sale - fmv) * n;
      var lt = type === 'listed' ? months > 12 : months > 24;
      var t2, t2Lbl;
      if (type === 'listed') { t2 = lt ? Math.max(0, gain - 125000) * 0.125 * 1.04 : gain * 0.20 * 1.04; t2Lbl = lt ? '112A — 12.5% above ₹1.25L' : '111A — 20% STCG'; }
      else { t2 = lt ? gain * 0.125 * 1.04 : gain * mRate; t2Lbl = lt ? '12.5% LTCG (24m+)' : 'slab rate STCG (≤24m)'; }
      var cash = n * sale - t1 - t2;
      var sellToCover = sale > 0 ? Math.ceil((t1 + t2) / sale) : 0;
      out.innerHTML = '<div class="ab-grid-3">' +
        sgKpi('Stage 1 — perquisite at vest', money(t1), money(peri) + ' × ' + (mRate * 100).toFixed(1) + '% effective slab', 'amber') +
        sgKpi('Stage 2 — tax on sale', money(t2), gain === 0 ? 'no gain over FMV' : t2Lbl + ' on ' + money(gain), 'rose') +
        sgKpi('Net cash in bank', money(cash), 'sell ' + sellToCover + ' shares to cover both taxes', 'teal') + '</div>' +
        '<div class="ab-row ab-mt" style="gap:10px;flex-wrap:wrap">' +
        '<div class="ab-card" style="box-shadow:none;flex:1;min-width:200px;background:var(--ab-canvas)"><strong>Stage 1 — Grant → Vest/Exercise</strong><p class="ab-small ab-muted" style="margin-top:4px">Perquisite = (FMV on exercise − exercise price) × shares. Taxed as salary at your slab rate + cess, via TDS or advance tax in the exercise month.</p></div>' +
        '<span aria-hidden="true" style="font-size:20px;color:var(--ab-muted)">→</span>' +
        '<div class="ab-card" style="box-shadow:none;flex:1;min-width:200px;background:var(--ab-canvas)"><strong>Stage 2 — Sale</strong><p class="ab-small ab-muted" style="margin-top:4px">Capital gain = (sale price − FMV at exercise) × shares. Holding runs from exercise: ' + (type === 'listed' ? 'Indian listed → 12 months' : 'unlisted/foreign → 24 months') + ' for the long-term rate. The vest-date FMV becomes your cost of acquisition.</p></div></div>';
      var cv = document.getElementById('sgEsop');
      if (root.Chart && cv) {
        killChart('sgesop');
        var col = themeColors();
        charts.sgesop = new root.Chart(cv, { type: 'bar', data: { labels: ['Stage 1 — perquisite tax', 'Stage 2 — capital-gains tax'], datasets: [{ data: [Math.round(t1), Math.round(t2)], backgroundColor: [col.amber, col.rose], borderRadius: 4, maxBarThickness: 50 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { return money(c.raw); } } } }, scales: { x: { ticks: { color: col.muted, font: { size: 10 } }, grid: { display: false } }, y: { ticks: { color: col.muted, callback: function (v) { return '₹' + (v / 1000) + 'k'; }, font: { size: 10 } }, grid: { color: col.grid } } } } });
      }
    }

    // Tool 8 - asset tax matrix
    var SG_MATRIX = [
      ['Listed equity shares / equity MF / equity ETF (STT paid)', '12 months', '20% (sec 111A)', '12.5% above ₹1.25L (sec 112A)', 'The ₹1.25L LTCG exemption renews every FY - harvest up to it each March.'],
      ['Gold ETFs / other listed ETFs & bonds', '12 months', 'Slab rate', '12.5% without indexation', 'No ₹1.25L exemption - that is equity-only (sec 112A).'],
      ['Immovable property (land / building)', '24 months', 'Slab rate', '12.5% without indexation; pre-23-Jul-2024 resident sellers may choose 20% with CII instead', 'TDS u/s 194-IA on sale: 1% (2% where consideration exceeds ₹50L and seller is not a senior citizen).'],
      ['Physical gold / jewellery / sovereign gold bonds (market sale)', '24 months', 'Slab rate', '12.5% without indexation', 'SGBs held to maturity by the original allottee are fully tax-free.'],
      ['Unlisted shares / foreign shares (incl. US RSUs after vest)', '24 months', 'Slab rate', '12.5% without indexation', 'Foreign shares need Schedule FA reporting regardless of gain size.'],
      ['Debt mutual funds (bought on/after 1 Apr 2023)', '—', 'Slab rate always', 'Slab rate always', 'No LTCG status since April 2023 - plan redemptions around your slab year.']
    ];
    function sgMatrix() {
      $('#sgBox').innerHTML = sgCard('Holding periods &amp; tax by asset class', 'FY 2026-27 · post-July-2024 rates', '<div class="ab-table-wrap" style="margin-top:12px"><table class="ab-table"' + SG_TIPS + '><thead><tr><th>Asset</th><th>Long-term after</th><th>STCG</th><th>LTCG</th></tr></thead><tbody id="sgMxRows">' +
        SG_MATRIX.map(function (r, i) { return '<tr data-smx="' + i + '" style="cursor:pointer"><td style="font-weight:600">' + esc(r[0]) + '</td><td>' + r[1] + '</td><td>' + r[2] + '</td><td>' + r[3] + '</td></tr>'; }).join('') + '</tbody></table></div>' +
        '<div id="sgMxNote" class="ab-verdict" style="margin-top:10px">Tap a row for the planning note.</div>' +
        '<div class="ab-card" style="box-shadow:none;background:var(--ab-canvas);margin-top:10px"><strong>Holding-period timeline</strong><svg viewBox="0 0 720 96" role="img" aria-label="Holding period timeline showing 12 month and 24 month thresholds" style="width:100%;max-width:720px;margin-top:8px;height:auto">' +
        '<line x1="20" y1="60" x2="700" y2="60" stroke="var(--ab-border-strong)" stroke-width="2"/>' +
        '<rect x="20" y="52" width="220" height="16" rx="4" fill="#b45309" opacity="0.55"/><rect x="240" y="52" width="220" height="16" rx="4" fill="#0B7A3E" opacity="0.55"/><rect x="460" y="52" width="240" height="16" rx="4" fill="#0B7A3E" opacity="0.55"/>' +
        '<text x="20" y="34" font-size="12" fill="currentColor">0</text><text x="228" y="34" font-size="12" fill="currentColor">12m</text><text x="448" y="34" font-size="12" fill="currentColor">24m</text><text x="672" y="34" font-size="12" fill="currentColor">36m+</text>' +
        '<text x="26" y="86" font-size="10" fill="currentColor">equity / equity-MF / gold-ETF STCG zone</text><text x="246" y="86" font-size="10" fill="currentColor">LTCG from 12m</text><text x="466" y="86" font-size="10" fill="currentColor">property / unlisted / gold LTCG from 24m</text></svg></div>');
      sgUpdateMatrix(0);
    }
    function sgUpdateMatrix(i) {
      var r = SG_MATRIX[i]; if (!r || !$('#sgMxNote')) return;
      $('#sgMxNote').innerHTML = '<strong>' + esc(r[0]) + ':</strong> ' + esc(r[4]);
    }

    function sgInput(e) {
      var id = e.target.id; if (id.indexOf('sg') !== 0) return;
      if (id === 'sgFA' || id === 'sgVA' || id === 'sgJA' || id === 'sgEA' || id === 'sgFB' || id === 'sgVB' || id === 'sgJB' || id === 'sgEB') sgUpdateOffer();
      else if (id === 'sgHBasic' || id === 'sgHRec' || id === 'sgHRent' || id === 'sgHCity') sgUpdateHra();
      else if (id === 'sgGLast' || id === 'sgGYrs' || id === 'sgGCov' || id === 'sgGLeave') sgUpdateExit();
      else if (id === 'sgEqBuy' || id === 'sgEqSell' || id === 'sgEqHold' || id === 'sgEqUsed') sgUpdateEq();
      else if (id === 'sgPBuyY' || id === 'sgPBuy' || id === 'sgPImpY' || id === 'sgPImp' || id === 'sgPSell' || id === 'sgPExp' || id === 'sgP54' || id === 'sgP54ec') sgUpdateProp();
      else if (id === 'sgEType' || id === 'sgEShares' || id === 'sgEEx' || id === 'sgEFmv' || id === 'sgESale' || id === 'sgEMonths' || id === 'sgEIncome') sgUpdateEsop();
      else if (id === 'sgCtc' || id === 'sgBasicPct' || id === 'sgHraPct' || id === 'sgBonusPct' || id === 'sgGratPct' || id === 'sgNpsPct' || id === 'sgPfMode' || id === 'sgRent' || id === 'sgMetro') sgUpdateCtc();
    }
    function sgClick(e) {
      var pill = e.target.closest ? e.target.closest('[data-st]') : null;
      if (pill) { showSgTool(pill.getAttribute('data-st')); return true; }
      var pre = e.target.closest ? e.target.closest('[data-spreset]') : null;
      if (pre) { $('#sgCtc').value = pre.getAttribute('data-spreset'); sgUpdateCtc(); return true; }
      if (e.target.closest && e.target.closest('#sgCtcPdf')) { sgCtcPdf(); return true; }
      if (e.target.closest && e.target.closest('#sgEqSample')) { $('#sgEqBuy').value = 400000; $('#sgEqSell').value = 700000; $('#sgEqHold').value = 'st'; $('#sgEqUsed').value = 90000; sgUpdateEq(); return true; }
      var row = e.target.closest ? e.target.closest('[data-smx]') : null;
      if (row) { sgUpdateMatrix(+row.getAttribute('data-smx')); return true; }
      return false;
    }

    var SG_FAQ = [
      { q: 'Which cities get the 50% HRA exemption for FY 2026-27?', a: 'Rule 279 of the Income-tax Rules 2026 expanded the 50% list from four cities to eight with effect from FY 2026-27: Delhi, Mumbai, Kolkata, Chennai, Bengaluru, Hyderabad, Pune and Ahmedabad. Every other city keeps the 40% of salary limit. The exemption is still the least of actual HRA received, the city percentage of basic plus DA, and rent paid minus 10% of salary.' },
      { q: 'How much salary can I convert to tax-free wealth with employer NPS under 80CCD(2)?', a: 'In the new regime, employer NPS contributions are deductible up to 14% of basic salary with no rupee cap. At the 30% slab with 4% cess, every ₹1,00,000 of employer NPS saves about ₹43,680 of tax at zero cash-flow cost to you, since the money was employer compensation anyway. The trade-off is lock-in until age 60 and NPS withdrawal rules.' },
      { q: 'How does the ₹1.25 lakh LTCG exemption on equity work?', a: 'Section 112A taxes long-term gains on listed shares and equity mutual funds at 12.5% only on the portion above ₹1.25 lakh per financial year. You can deliberately sell and re-buy before 31 March to book gains up to that limit tax-free every year - India has no wash-sale rule, though avoid buying and selling the same stock the same day for the harvested lot. STCG on the same assets is 20% with no exemption.' },
      { q: 'I bought a flat before 23 July 2024 - do I pay 12.5% or 20% on the sale?', a: 'If you are a resident individual or HUF and sell land or a building acquired before 23 July 2024, you pay the lower of 12.5% without indexation and 20% with indexation using the Cost Inflation Index (FY 2026-27 CII is 384). Non-residents and properties acquired on or after that date get only the 12.5% no-indexation route. Section 54 (new residential house, exemption capped at ₹10 crore) and section 54EC bonds (₹50 lakh within six months, five-year lock-in) can reduce the taxable gain further.' },
      { q: 'How are ESOPs and RSUs taxed at vest and at sale?', a: 'Two stages. At vest or exercise, the difference between fair market value and your exercise price is a perquisite taxed at your income-tax slab rate - for RSUs this shows in your Form 16 and the employer deducts TDS. At sale, the gain over the vest-date FMV is a capital gain: Indian listed shares get 12 months to reach the 12.5% LTCG rate (20% STCG before that, sharing the ₹1.25L exemption), while unlisted and foreign shares need 24 months for 12.5% and are taxed at slab rates before that. Selling just enough shares to cover both taxes is standard practice.' }
    ];
    function injectSgSchema() {
      if (document.getElementById('sh-sg-jsonld')) return;
      var graph = [
        { '@type': 'WebApplication', name: 'Salary & Gains Suite - SaralHelp', url: 'https://saralhelp.com/finance/#tax/salary-gains', applicationCategory: 'FinanceApplication', operatingSystem: 'Web', isAccessibleForFree: true, offers: { '@type': 'Offer', price: 0, priceCurrency: 'INR' }, description: 'Eight FY 2026-27 salary and capital-gains tools: CTC-to-monthly-in-hand decoder for both regimes, job offer comparator, Rule 279 eight-city HRA optimizer, gratuity and leave-encashment exit calculator with the 80CCD(2) NPS shield, section 112A LTCG harvester, property grandfathering comparator (12.5% vs 20% with CII), ESOP/RSU two-stage tax visualizer and a multi-asset holding-period matrix. Runs entirely in the browser.' },
        { '@type': 'FAQPage', mainEntity: SG_FAQ.map(function (x) { return { '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } }; }) }
      ];
      var s = document.createElement('script');
      s.id = 'sh-sg-jsonld'; s.type = 'application/ld+json';
      s.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
      document.head.appendChild(s);
    }
    function renderSalary() {
      $('#txBody').innerHTML = sgNav();
      showSgTool('ctc');
      injectSgSchema(); injectFaqCss();
      var faq = document.createElement('section');
      faq.className = 'ab-section'; faq.setAttribute('aria-labelledby', 'sgFaqTitle');
      faq.innerHTML = '<div class="ab-between"><h3 class="ab-card-title" id="sgFaqTitle">Salary &amp; gains rules, in plain terms</h3><span class="ab-small ab-muted">Rule 279 · 80CCD(2) · 112A · 112 · ESOP</span></div><div class="fqg-host" id="sgFaq"></div>';
      $('#txBody').appendChild(faq);
      txFaq('sgFaq', SG_FAQ, 'sg', [{ id: 'c1', label: 'HRA' }, { id: 'c2', label: 'Employer NPS' }, { id: 'c3', label: 'Capital gains' }, { id: 'c4', label: 'ESOPs & RSUs' }], ['c1', 'c2', 'c3', 'c3', 'c4'], 'Salary and gains FAQ categories');
    }

    function gstInput(e) {
      var id = e.target.id, t = e.target;
      if (id === 'txGstAmt' || id === 'txGstRate' || id === 'txGstMode' || id === 'txGstSupply') updateGst();
      else if (id === 'gstGstin') gstDecode();
      else if (id.indexOf('inv') === 0 && id !== 'invLogo') invUpdate();
      else if (t.getAttribute && t.getAttribute('data-li') != null) {
        var i = +t.getAttribute('data-li'), f = t.getAttribute('data-f');
        invLines[i][f] = (f === 'd' || f === 'h') ? t.value : C.num(t.value);
        invUpdate();
      }
      else if (id === 'hsnQ' || id === 'hsnRate') hsnRender();
      else if (id === 'gstCompType' || id === 'gstCompTno' || id === 'gstCompItc' || id === 'gstCompRate') updateComp();
      else if (id.indexOf('gstEw') === 0) updateEway();
      else if (id === 'itcOutI' || id === 'itcOutC' || id === 'itcOutS' || id === 'itcCredI' || id === 'itcCredC' || id === 'itcCredS') updateItc();
      else if (id === 'r42T' || id === 'r42E' || id === 'r42F') update42();
      else if (id === 'lfTax' || id === 'lfItc') updateLate();
      else if (id === 'rcmQ') rcmRender();
    }
    function gstChange(e) {
      var id = e.target.id;
      if (id === 'lfType' || id === 'lfBracket' || id === 'lfDue' || id === 'lfFiled' || id === 'lfNil') updateLate();
      else if (id === 'r42D2') update42();
      else if (id === 'calFreq') renderCal();
      else if (id === 'rec2bFile') {
        var f = e.target.files && e.target.files[0];
        if (!f) return;
        var rd = new FileReader();
        rd.onload = function () {
          try { rec2b = invFrom2B(JSON.parse(rd.result)); $('#rec2bStat').textContent = f.name + ' · ' + rec2b.length + ' invoices'; updateRec(); }
          catch (err) { $('#rec2bStat').textContent = 'could not parse JSON'; C.toast('That file is not valid GSTR-2B JSON'); }
        };
        rd.readAsText(f);
      } else if (id === 'recCsvFile') {
        var f2 = e.target.files && e.target.files[0];
        if (!f2) return;
        var rd2 = new FileReader();
        rd2.onload = function () {
          var res = booksFromCsv(rd2.result);
          if (res && res.error) { recBooks = null; C.toast(res.error); }
          else { recBooks = res || []; }
          updateRec();
        };
        rd2.readAsText(f2);
      }
    }
    function gstClick(e) {
      var t = e.target.closest ? e.target.closest('[data-gt],[data-gamt],[data-li-del],[data-b175],[data-hsn]') : null;
      if (t) {
        if (t.getAttribute('data-gt')) { showGstTool(t.getAttribute('data-gt')); return true; }
        if (t.getAttribute('data-gamt')) { $('#txGstAmt').value = t.getAttribute('data-gamt'); updateGst(); return true; }
        if (t.getAttribute('data-b175') != null) { update175(C.num(t.getAttribute('data-b175'))); return true; }
        if (t.getAttribute('data-hsn')) { C.copyText(t.getAttribute('data-hsn')); C.toast('Code copied'); return true; }
      }
      if (e.target.closest && e.target.closest('#invAddLine')) { invLines.push({ d: '', h: '', q: 1, r: 0, g: 18 }); renderInvLines(); invUpdate(); return true; }
      var del = e.target.closest ? e.target.closest('[data-del]') : null;
      if (del) { invLines.splice(C.num(del.getAttribute('data-del')), 1); renderInvLines(); invUpdate(); return true; }
      if (e.target.closest && e.target.closest('#invPdf')) { invPdf(); return true; }
      if (e.target.closest && e.target.closest('#recSample')) { recLoadSample(); return true; }
      if (e.target.closest && e.target.closest('#recExport')) { recExportCsv(); return true; }
      if (e.target.closest && e.target.closest('#calIcs')) { calIcs(); return true; }
      return false;
    }

    function renderSub(sub) {
      activeSub = sub;
      injectF16Css();
      var titles = { 'income-tax': ['Income Tax', 'Compare the old and new regimes with slab-wise tax, 87A rebate, surcharge, charts and advance-tax planning.'], 'form-16-helper': ['Form 16 Helper', ''], 'gst-tools': ['GST Tools', 'Add or remove GST and check the current rate slabs.'], 'salary-gains': ['Salary & Gains', 'CTC-to-in-hand decoder, offer comparator, Rule 279 HRA, gratuity & leave, 112A harvester, property grandfathering, ESOP and asset matrix.'] };
      $('#txTitle').textContent = titles[sub][0]; $('#txSub').textContent = titles[sub][1];
      var hd = $('.ab-head'); if (hd) hd.classList.toggle('is-center', sub === 'form-16-helper');
      Object.keys(charts).forEach(killChart);
      if (sub === 'gst-tools') withRules(renderGst);
      else if (sub === 'form-16-helper') withRules(renderForm16);
      else if (sub === 'salary-gains') withRules(renderSalary);
      else withRules(renderIncomeTax);
    }

    el.addEventListener('input', function (e) {
      if (activeSub === 'gst-tools') { gstInput(e); return; }
      if (activeSub === 'salary-gains') { sgInput(e); return; }
      var id = e.target.id;
      if (id === 'txGross' || id === 'txOther' || id === 'txDed') updateIncomeTax();
      else if (e.target.getAttribute && e.target.getAttribute('data-f16')) updateF16();
      else if (id === 'advLiab' || id === 'advTds' || id === 'advPaid') updateAdv();
      else if (id === 'wifCtc' || id === 'wifHike' || id === 'wifBonus') updateWif();
      else if (id === 'gapGross' || id === 'gapC80' || id === 'gapD80' || id === 'gapNps' || id === 'gapHome') updateGap();
      else if (id === 'trLiab' || id === 'trTds' || id === 'trAdv') updateTr();
      else if (id === 'rrRent' || id === 'rrCount' || id === 'rrPan' || id === 'rrTenant' || id === 'rrLandlord') updateRr();
      else if (id === 'f16AisSal' || id === 'f16AisTds' || id === 'f16AisInt' || id === 'f16AisDiv') updateMismatch();
      else if (id === 'jsG1' || id === 'jsT1' || id === 'jsG2' || id === 'jsT2') { updateConsol(); if ($('#f16MismatchOut')) updateMismatch(); }
    });
    el.addEventListener('change', function (e) {
      if (activeSub === 'gst-tools') { gstChange(e); return; }
      var id = e.target.id;
      if (id === 'txMetro') updateF16();
      else if (id === 'txAge') updateIncomeTax();
      else if (id === 'rrStart') updateRr();
      else if (id === 'itrSal' || id === 'itrHP2' || id === 'itrHPmore' || id === 'itrCG' || id === 'itrBiz' || id === 'itrPres' || id === 'itrLo') updateItr();
      else if (e.target.getAttribute && e.target.getAttribute('data-chk') != null) saveChecklist(C.num(e.target.getAttribute('data-chk')), e.target.checked);
    });
    el.addEventListener('click', function (e) {
      var f16t = e.target.closest ? e.target.closest('[data-f16tab]') : null;
      if (f16t) { f16Tab(f16t.getAttribute('data-f16tab'), true); return; }
      if (activeSub === 'gst-tools' && gstClick(e)) return;
      if (activeSub === 'salary-gains' && sgClick(e)) return;
      if (e.target.closest && e.target.closest('#txCompPdf')) { exportCompPdf(); return; }
      if (e.target.closest && e.target.closest('#rrPdf')) { exportRentReceipts(); return; }
      if (e.target.closest && e.target.closest('#f16Pdf')) { exportPreFilingPdf(); return; }
    });
    el.addEventListener('keydown', function (e) {
      var f16t = e.target.closest ? e.target.closest('[data-f16tab]') : null;
      if (!f16t || ['ArrowRight', 'ArrowLeft', 'Home', 'End'].indexOf(e.key) < 0) return;
      var i = F16_TABS.indexOf(f16t.getAttribute('data-f16tab'));
      var next = e.key === 'Home' ? 0 : e.key === 'End' ? F16_TABS.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : F16_TABS.length - 1)) % F16_TABS.length;
      e.preventDefault(); f16Tab(F16_TABS[next], true);
    });
    document.addEventListener('sh-finance-route', function (e) { if (e.detail && e.detail.studio === 'tax') renderSub(e.detail.sub || 'income-tax'); });
    if (C.onThemeChange) C.onThemeChange(function () {
      if (!rules) return;
      if (activeSub === 'income-tax' && $('#txGross')) updateIncomeTax();
      if (activeSub === 'form-16-helper' && $('#f16Gross')) updateF16();
      if (activeSub === 'salary-gains' && $('#sgBox')) showSgTool();
    });

    function show(sub) { renderSub(sub || 'income-tax'); }
    root.SHDashboards.tax.show = show;
  }
  root.SHDashboards.tax = { mount: mount, show: null };
})(typeof window !== 'undefined' ? window : globalThis);
