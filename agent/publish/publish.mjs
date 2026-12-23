// Stage 8: Render article HTML from the Blueprint template, publish to WordPress REST, attach featured media,
// update fast feeds and map cluster->post (Blueprint §4.2 Step 8, §5, §13.7).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { REPO_ROOT } from '../lib/env.mjs';
import { loadConfig } from '../lib/config.mjs';
import { readState, writeState, istNow } from '../lib/state.mjs';
import { wpConfig, wpAuthHeader, uploadWpMedia, setFeaturedMedia } from './wp-media.mjs';
import { validateArticle, validateCard } from '../validate/validate.mjs';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const strip = (s) => String(s ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
// WP returns titles HTML-entity-encoded (&#8217;); drafts hold the raw characters.
const normTitle = (t) => String(t ?? '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').toLowerCase().replace(/\s+/g, ' ').trim();

export function buildJsonLd(d) {
  const base = (wpConfig().base || 'https://saralhelp.com').replace(/\/+$/, '');
  const canonical = `${base}/${d.slug}/`;
  const categoryLabel = d.category_label || loadConfig('categories').categories.find((c) => c.slug === d.category_slug)?.label || 'News';
  const logoUrl = readState('site-assets.json', {}).publisher_logo_url || `${base}/wp-content/uploads/saralhelp-publisher-logo.png`;
  const isOpinion = d.category_slug === 'opinion';
  const articleType = isOpinion ? ['AnalysisNewsArticle', 'NewsArticle'] : 'NewsArticle';
  const graph = [
    { '@type': articleType, '@id': canonical + '#article', headline: d.title, description: d.meta_description, datePublished: d.publish_date_ist || istNow(), ...(d.updated_ist ? { dateModified: d.updated_ist } : {}), author: { '@type': 'Organization', name: 'SaralHelp Newsroom', url: base }, publisher: { '@type': 'Organization', name: 'SaralHelp', logo: { '@type': 'ImageObject', url: logoUrl } }, mainEntityOfPage: { '@type': 'WebPage', '@id': canonical }, image: (d.hero_image ? [d.hero_image.url_og || d.hero_image.url_hero].filter(Boolean) : [`${base}/wp-content/uploads/saralhelp-social-card.jpg`]), isBasedOn: (d.sources || []).map((s) => s.url), articleSection: categoryLabel, inLanguage: 'en-IN' },
  ];
  if (Array.isArray(d.faqs) && d.faqs.length) graph.push({ '@type': 'FAQPage', '@id': canonical + '#faq', mainEntity: d.faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
  graph.push({ '@type': 'BreadcrumbList', '@id': canonical + '#breadcrumb', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: `${base}/` }, { '@type': 'ListItem', position: 2, name: 'News', item: `${base}/news/` }, { '@type': 'ListItem', position: 3, name: categoryLabel, item: `${base}/category/${d.category_slug}/` }, { '@type': 'ListItem', position: 4, name: d.title, item: canonical }] });
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/<\//g, '<\\/');
}

export function humanIst(iso) {
  const d = new Date(iso || '');
  if (Number.isNaN(d.getTime())) return esc(iso || '');
  try {
    return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' }) + ' IST';
  } catch { return esc(iso || ''); }
}

// Server-rendered UPSC BITS widget: buttons + full panels in HTML (crawlable, no-JS readable source);
// wp/news-rewrite.js enhances clicks into a blurred <dialog> and makes MCQs interactive.
export function renderUpscBits(bits) {
  if (!Array.isArray(bits) || !bits.length) return '';
  const paras = (text) => String(text || '').split(/\n+/).map((p) => p.trim()).filter(Boolean).map((p) => {
    const m = p.match(/^(Prelims angle:|Mains angle:)\s*(.*)$/i);
    return m ? `<p><strong>${esc(m[1])}</strong> ${esc(m[2])}</p>` : `<p>${esc(p)}</p>`;
  }).join('\n');
  const mcqHtml = (mcqs) => (mcqs || []).map((q, qi) => {
    const opts = ['a', 'b', 'c', 'd'].map((k) => `<li><button type="button" class="sh-mcq-opt" data-correct="${q.answer === k ? '1' : '0'}">${esc(k)}. ${esc(q.options?.[k] || '')}</button></li>`).join('');
    return `<div class="sh-mcq" data-mcq><p class="sh-mcq-q"><strong>Q${qi + 1}.</strong> ${esc(q.question || '')}</p><ol class="sh-mcq-opts">${opts}</ol><div class="sh-mcq-explain" hidden><strong>Answer: ${esc(String(q.answer || '').toUpperCase())}.</strong> ${esc(q.explanation || '')}</div></div>`;
  }).join('\n');
  const mainsHtml = (m) => {
    if (!m?.question) return '';
    const g = m.guideline || {};
    const skel = (g.body_skeleton || []).map((s) => `<li>${esc(s)}</li>`).join('');
    return `<div class="sh-upsc-mains"><h4>Mains question</h4><p class="sh-mains-q">${esc(m.question)}</p>
<dl class="sh-guide">
<dt>What the question demands</dt><dd>${esc(g.demand || '')}</dd>
<dt>Word limit</dt><dd>${esc(g.word_limit || '')}</dd>
<dt>Intro (2-3 lines)</dt><dd>${esc(g.intro || '')}</dd>
<dt>Body skeleton</dt><dd><ol>${skel}</ol></dd>
<dt>Value addition</dt><dd>${esc(g.value_addition || '')}</dd>
<dt>Conclusion</dt><dd>${esc(g.conclusion || '')}</dd>
<dt>Common pitfall</dt><dd>${esc(g.pitfall || '')}</dd>
</dl></div>`;
  };
  const buttons = bits.map((b, i) => `<li><button type="button" class="sh-upsc-btn" data-bit="${i}" aria-haspopup="dialog"><span class="sh-upsc-num">${i + 1}</span><span class="sh-upsc-bit-title">${esc(b.title || '')}</span><span class="sh-upsc-tag">${esc(String(b.syllabus_tags?.[0] || '').split(/[\s›>]/)[0])}</span></button></li>`).join('\n');
  const panels = bits.map((b, i) => `<div class="sh-upsc-panel" data-panel="${i}" hidden>
<h3 class="sh-upsc-panel-title">${esc(b.title || '')}</h3>
<p class="sh-upsc-tags">${(b.syllabus_tags || []).map(esc).join(' · ')}</p>
<div class="sh-upsc-explain">${paras(b.explain)}</div>
<h4>Prelims practice</h4>
${mcqHtml(b.mcqs)}
${mainsHtml(b.mains)}
</div>`).join('\n');
  const count = bits.length;
  return `<section class="sh-upsc-widget" aria-label="UPSC BITS">
<h2 class="sh-upsc-title">UPSC BITS</h2>
<p class="sh-upsc-sub">${count} exam-ready idea${count === 1 ? '' : 's'} from this story. Tap one to revise it.</p>
<ol class="sh-upsc-list">
${buttons}
</ol>
${panels}
</section>`;
}

export function renderVisuals(visuals) {
  if (!Array.isArray(visuals) || !visuals.length) return '';
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  // Series colour order = the Fluent Glass oklch series (blue, green, amber, crimson, slate).
  const seriesCount = visuals.length;
  const fig = (inner, legend, v, i) => `<figure class="sh-viz sh-viz-${esc(v.type)}" data-vc="${i % 6}" style="--shv-n:${seriesCount}">${inner}${legend ? `<figcaption class="sh-viz-cap"><span class="sh-viz-title">${esc(v.title)}</span><ul class="sh-viz-legend">${legend}</ul></figcaption>` : ''}</figure>`;
  const fmt = (v, unit) => `${v}${!unit ? '' : unit === '%' ? '%' : ' ' + unit}`;
  return visuals.slice(0, 2).map((v, i) => {
    const items = (v.type === 'gauge' ? (v.series || []).filter((s) => Number.isFinite(+s.value)) : (v.series || []).filter((s) => Number.isFinite(+s.value) && +s.value > 0)).slice(0, 5);
    if (!items.length) return '';
    const vals = items.map((s) => +s.value);
    const legend = items.map((s, j) => `<li data-vl="${j}"><i></i>${esc(s.label)} <b>${fmt(+s.value, v.unit)}</b></li>`).join('');
    if (v.type === 'donut') {
      const total = vals.reduce((a, b) => a + b, 0) || 100;
      const R = 54, C = 2 * Math.PI * R;
      let off = 0;
      const segs = items.map((s, j) => {
        const frac = (+s.value) / total, dash = (frac * C).toFixed(1);
        const el = `<circle class="sh-viz-seg" data-vl="${j}" cx="70" cy="70" r="${R}" pathLength="100" stroke-dasharray="${(frac * 100).toFixed(2)} ${(100 - frac * 100).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" />`;
        off += frac * 100; return el;
      }).join('');
      return fig(`<svg viewBox="0 0 140 140" role="img" aria-label="${esc(v.title)}"><title>${esc(v.title)}</title><circle cx="70" cy="70" r="${R}" class="sh-viz-track" />${segs}</svg>`, legend, v, i);
    }
    if (v.type === 'gauge') {
      const pct = Math.max(0, Math.min(100, +vals[0]));
      return fig(`<svg viewBox="0 0 140 140" role="img" aria-label="${esc(v.title)}: ${fmt(pct, '%')}"><title>${esc(v.title)}</title><circle cx="70" cy="70" r="54" class="sh-viz-track" pathLength="100" /><circle class="sh-viz-arc" cx="70" cy="70" r="54" pathLength="100" stroke-dasharray="${pct.toFixed(1)} ${(100 - pct).toFixed(1)}" stroke-dashoffset="25" /><text x="70" y="66" class="sh-viz-big">${Math.round(pct)}%</text><text x="70" y="88" class="sh-viz-sub">${esc(items[0].label)}</text></svg>`, '', v, i);
    }
    if (v.type === 'sparkline') {
      const W = 640, H = 150, max = Math.max(...vals), min = Math.min(...vals), span = (max - min) || 1;
      const pts = vals.map((val, j) => `${(20 + (j * (W - 40)) / Math.max(1, vals.length - 1)).toFixed(1)},${(H - 25 - ((val - min) / span) * (H - 55)).toFixed(1)}`);
      const dots = pts.map((p, j) => `<circle class="sh-viz-dot" data-vl="${j}" cx="${p.split(',')[0]}" cy="${p.split(',')[1]}" r="4" />`).join('');
      return fig(`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(v.title)}"><title>${esc(v.title)}</title><polyline class="sh-viz-line" points="${pts.join(' ')}" />${dots}</svg>`, legend, v, i);
    }
    // bars (default)
    const W = 640, H = 210, max = Math.max(...vals);
    const bw = Math.min(84, (W - 40) / vals.length - 18);
    const bars = items.map((s, j) => {
      const h = ((+s.value) / max) * (H - 60);
      const x = 20 + j * ((W - 40) / vals.length) + ((W - 40) / vals.length - bw) / 2;
      return `<g class="sh-viz-bar" data-vl="${j}"><rect x="${x.toFixed(1)}" y="${(H - 34 - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="4" /><text class="sh-viz-val" x="${(x + bw / 2).toFixed(1)}" y="${(H - 42 - h).toFixed(1)}">${fmt(+s.value, v.unit)}</text><text class="sh-viz-lab" x="${(x + bw / 2).toFixed(1)}" y="${H - 12}">${esc(s.label)}</text></g>`;
    }).join('');
    return fig(`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(v.title)}"><title>${esc(v.title)}</title>${bars}</svg>`, '', v, i);
  }).join('\n');
}

// Owner round 2 (D-072): the short answer renders its first sentence as the serif lede span and the
// rest as supporting copy. Same rule as saralhelp_split_lead() in mu-plugins/saralhelp-article-skin.php.
const LEAD_ABBR = new Set(['mr', 'mrs', 'ms', 'dr', 'prof', 'sr', 'jr', 'st', 'vs', 'no', 'rs', 'sh', 'gen', 'col', 'lt', 'gov', 'min', 'max', 'inc', 'ltd', 'co', 'corp', 'jan', 'feb', 'mar', 'apr', 'jun', 'jul', 'aug', 'sep', 'sept', 'oct', 'nov', 'dec', 'etc', 'approx', 'dept', 'dist', 'est', 'fig', 'vol', 'eg', 'ie', 'u.s', 'u.k', 'u.n', 'u.s.a', 'a.i', 'b.j.p', 't.m.c']);
export function splitLeadSpan(text) {
  const s = String(text ?? '');
  const re = /[.!?](?=\s|$)/g;
  for (const m of s.matchAll(re)) {
    const tok = (s.slice(0, m.index).match(/([A-Za-z0-9.]+)$/) || [])[1]?.toLowerCase() || '';
    if (tok && (LEAD_ABBR.has(tok) || /^([a-z]\.)*[a-z]$/.test(tok))) continue;
    const rest = s.slice(m.index + 1).trimStart();
    if (!rest) return esc(s);
    return `<span class="sha-lead__lead">${esc(s.slice(0, m.index + 1))}</span><span class="sha-lead__rest">${esc(rest)}</span>`;
  }
  return esc(s);
}

// Deterministic inline article diagram from the structured spec (no model SVG). Chart specs
// reuse the Fluent Glass chart component (renderVisuals); timeline/flow/compare render as
// semantic, theme-token-driven HTML so labels stay readable in light and dark modes.
export function renderDiagram(d) {
  if (!d || typeof d !== 'object' || !d.title) return '';
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  if (['bars', 'donut', 'gauge', 'sparkline'].includes(d.type)) {
    return renderVisuals([{ ...d, type: d.type }]);
  }
  const cap = `<figcaption class="sh-viz-cap"><span class="sh-viz-title">${esc(d.title)}</span></figcaption>`;
  if (d.type === 'timeline' || d.type === 'flow') {
    const steps = (Array.isArray(d.steps) ? d.steps : []).map((s, j) => {
      const detail = s.detail ? `<span class="sh-diag-detail">${esc(s.detail)}</span>` : '';
      return `<li class="sh-diag-step"><span class="sh-diag-num" aria-hidden="true">${j + 1}</span><span class="sh-diag-body"><strong class="sh-diag-label">${esc(s.label)}</strong>${detail}</span></li>`;
    }).join('');
    if (!steps) return '';
    return `<figure class="sh-viz sh-viz-diagram sh-viz-${esc(d.type)}" data-diagram="${esc(d.type)}"><ol class="sh-diag-steps">${steps}</ol>${cap}</figure>`;
  }
  if (d.type === 'compare') {
    const items = (Array.isArray(d.items) ? d.items : []).map((it) => {
      const note = it.note ? `<span class="sh-diag-detail">${esc(it.note)}</span>` : '';
      return `<li class="sh-diag-item"><span class="sh-diag-label">${esc(it.label)}</span><strong class="sh-diag-value">${esc(it.value)}</strong>${note}</li>`;
    }).join('');
    if (!items) return '';
    return `<figure class="sh-viz sh-viz-diagram sh-viz-compare" data-diagram="compare"><ul class="sh-diag-compare">${items}</ul>${cap}</figure>`;
  }
  return '';
}

// Migration helper for legacy posts that stored a raw model SVG: read only its visible text plus
// its box/bar layout into a structured spec (never reuse model geometry, colour or coordinates).
export function diagramFromLegacySvg(svg) {
const s = String(svg || '');
if (!s) return null;
const dec = (x) => String(x || '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/\s+/g, ' ').trim();
const attrs = (raw) => Object.fromEntries([...String(raw).matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)].map((m) => [m[1], m[2]]));
const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };
const title = dec((s.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '').slice(0, 48);
if (!title) return null;
const rects = [...s.matchAll(/<rect\b([^>]*)>/gi)].map((m) => {
const a = attrs(m[1]); return { x: num(a.x), y: num(a.y), w: num(a.width), h: num(a.height) };
}).filter((r) => r.w > 0 && r.h > 0);
const texts = [...s.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/gi)].map((m) => {
const a = attrs(m[1]); const t = dec(m[2]).slice(0, 40);
return t ? { x: num(a.x), y: num(a.y), t } : null;
}).filter(Boolean);
if (!texts.length) return null;
const inside = (r, t) => t.x >= r.x - 2 && t.x <= r.x + r.w + 2 && t.y >= r.y - 2 && t.y <= r.y + r.h + 2;
// Box-and-arrow sequences: the text inside each box, ordered left-to-right then top-to-bottom.
const boxes = rects.map((r) => ({ r, t: texts.filter((x) => inside(r, x)).sort((a, b) => a.y - b.y) }))
.filter((g) => g.t.length).sort((a, b) => a.r.x - b.r.x || a.r.y - b.r.y);
if (boxes.length >= 3) {
return { type: 'flow', title, steps: boxes.slice(0, 5).map((g) => ({ label: g.t[0].t, ...(g.t[1] ? { detail: g.t[1].t } : {}) })) };
}
// Bars: axis label below the bar, value word/number above it.
const pairs = rects.map((r) => {
const near = (t) => t.x >= r.x - 4 && t.x <= r.x + r.w + 4 && !inside(r, t);
const below = texts.filter((t) => near(t) && t.y >= r.y + r.h / 2).sort((a, b) => a.y - b.y)[0];
const above = texts.filter((t) => near(t) && t.y < r.y + r.h / 2).sort((a, b) => b.y - a.y)[0];
return below && above ? { label: below.t, value: above.t } : null;
}).filter(Boolean);
if (pairs.length >= 2) return { type: 'compare', title, items: pairs.slice(0, 5) };
// Fallback: the distinct visible labels, in document order.
const uniq = [...new Set(texts.map((t) => t.t))];
if (uniq.length < 2) return null;
return { type: uniq.length >= 3 ? 'flow' : 'timeline', title, steps: uniq.slice(0, 5).map((label) => ({ label })) };
}

// Category -> presentation desk (CSS data-desk accent + opinion treatment + UPSC relevance).
const DESK_BY_CAT = {
  politics: 'civic', 'india-civic': 'civic', 'top-stories': 'civic', 'geopolitics-conflict': 'civic', international: 'civic', 'us-americas': 'civic', 'asia-neighbourhood': 'civic', 'tech-cyber': 'civic', 'tech-ai': 'civic',
  economy: 'market', 'stock-market': 'market', 'company-news': 'market', 'mf-insurance': 'market', 'global-economy-markets': 'market',
  'schemes-policy': 'schemes', 'finance-tax': 'schemes',
  'education-jobs': 'education',
  entertainment: 'entertainment', 'culture-entertainment': 'entertainment', 'horoscope-panchang': 'entertainment',
  sports: 'sports', 'global-sports': 'sports',
  'travel-weather': 'climate', 'climate-science': 'climate',
  opinion: 'opinion', 'opinion-explainers': 'opinion',
};
export const OPINION_CATS = new Set(['opinion', 'opinion-explainers']);
const NO_UPSC_CATS = new Set(['entertainment', 'culture-entertainment', 'horoscope-panchang', 'sports', 'global-sports']);
export const deskFor = (slug) => DESK_BY_CAT[slug] || 'civic';

// FAQ card (owner brief 2026-12-23): glass shell with sidebar category tabs, search and accordion.
// Server-rendered so every answer stays in the HTML for crawlers; JS (article-skin.js) only adds
// filtering and single-open behaviour. Categories come from each FAQ's optional `cat` label.
export function renderFaqCard(faqs) {
  const items = (Array.isArray(faqs) ? faqs : []).filter((f) => f && f.q && f.a);
  if (!items.length) return '';
  const cats = [];
  items.forEach((f) => {
    const c = String(f.cat || '').trim();
    if (c && !cats.includes(c)) cats.push(c);
  });
  const useCats = cats.length > 1 && items.every((f) => String(f.cat || '').trim());
  const itemHtml = items.map((f) => `<details class="sh-faq-item"${useCats ? ` data-faqcat="${esc(String(f.cat).trim())}"` : ''}><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('\n');
  const sideHtml = useCats ? `<div class="sha-faqside">
    <p class="sha-faqside__label" id="sha-faq-cats">Categories</p>
    <div class="sha-faqtabs" role="tablist" aria-labelledby="sha-faq-cats" aria-orientation="vertical">
      <button type="button" class="sha-faqtab" role="tab" id="sha-faqtab-all" aria-selected="true" aria-controls="sha-faqs" data-faqcat="*">All</button>
${cats.map((c, i) => `      <button type="button" class="sha-faqtab" role="tab" id="sha-faqtab-${i + 1}" aria-selected="false" aria-controls="sha-faqs" tabindex="-1" data-faqcat="${esc(c)}">${esc(c)}</button>`).join('\n')}
    </div>
  </div>` : '';
  return `<section class="sha-card sha-faqcard${useCats ? ' sha-faqcard--cats' : ''}" aria-labelledby="sha-faq-h">
  ${sideHtml}
  <div class="sha-faqmain">
    <header class="sha-faqhead">
      <h2 class="sha-faqtitle" id="sha-faq-h">Frequently asked questions</h2>
      <input type="search" class="sha-faqsearch" placeholder="Search questions" aria-label="Search questions" autocomplete="off" spellcheck="false">
    </header>
    <div class="sha-faqs" id="sha-faqs"${useCats ? ' role="tabpanel" aria-labelledby="sha-faqtab-all"' : ''}>${itemHtml}</div>
    <p class="sha-faqempty" hidden>No results for &ldquo;<span></span>&rdquo;. <button type="button" class="sha-faqclear">Clear</button></p>
  </div>
</section>`;
}

export function renderArticleHtml(d) {
  let tpl = readFileSync(join(REPO_ROOT, 'wp', 'article-template.html'), 'utf8');
  const cat = loadConfig('categories').categories.find((c) => c.slug === d.category_slug) || {};
  const categoryLabel = esc(d.category_label || cat.label || 'News');
  const isOpinion = OPINION_CATS.has(d.category_slug);
  const faqCard = renderFaqCard(d.faqs);
  const sec = d.body_sections || [];
  // Drafts written before the disclaimer-dedupe fix may carry the YMYL sentence as a body
  // paragraph; the template renders it in a styled box, so skip in-body copies at render time.
  const disc0 = d.disclaimer ? String(d.disclaimer).slice(0, 40) : '';
  const clean = (p) => !disc0 || !String(p || '').includes(disc0);
  const s2 = sec[0] || { heading: '', paragraphs: [] }, s3 = sec[1] || { heading: '', paragraphs: [] };
  const d2 = d.direct_answer || '';
  // The article embeds the hero itself; the article-skin mu-plugin adds body class sh-art-v2
  // on posts carrying sh-article-art, which hides the theme's own title/featured-image blocks.
  const hero = d.hero_image && d.hero_image.url_hero
    ? `<figure class="sha-hero"><img src="${esc(d.hero_image.url_hero)}" alt="${esc(d.hero_image.alt || d.title)}" width="${esc(d.hero_image.width || 1280)}" height="${esc(d.hero_image.height || 720)}" decoding="async" fetchpriority="high">${d.hero_image.caption ? `<figcaption class="sha-hero__cap">${esc(d.hero_image.caption)}</figcaption>` : ''}</figure>`
    : '';
  // Opinion is analysis, not a report: the "What to watch" points take the takeaways card and the
  // sources the old opinion markup listed stay visible in the rail. News keeps its own takeaways.
  const takeLabel = isOpinion ? 'What to watch' : 'Key takeaways';
  const takeItems = ((isOpinion ? d.what_to_watch : d.key_takeaways) || []).filter(Boolean);
  const takeawaysCard = takeItems.length ? `<section class="sha-card sha-take" aria-labelledby="sha-take-h">
  <h2 class="sha-card__label" id="sha-take-h">${takeLabel}</h2>
  <ul>${takeItems.map((t) => `<li><span>${esc(t)}</span></li>`).join('')}</ul>
</section>` : '';
  const sourceList = isOpinion ? (d.sources || []).filter((s) => s && s.url) : [];
  const sourcesHtml = sourceList.length ? `<section class="sha-card sha-sources" aria-labelledby="sha-sources-h">
  <h2 class="sha-card__label" id="sha-sources-h">Sources</h2>
  <ul>${sourceList.map((s) => `<li><a href="${esc(s.url)}" rel="noopener nofollow" target="_blank">${esc(s.name || s.url)}</a></li>`).join('')}</ul>
</section>` : '';
  const extraSections = sec.slice(2).filter((s) => s.heading);
  const tocEntries = [
    ...(takeItems.length ? [['sha-take-h', takeLabel]] : []),
    ...(s2.heading ? [['sha-s2', s2.heading]] : []),
    ...(s3.heading ? [['sha-s3', s3.heading]] : []),
    ...extraSections.map((s, j) => [`sha-s${j + 4}`, s.heading]),
    ...(faqCard ? [['sha-faq-h', 'Frequently Asked Questions']] : []),
  ];
  const tocHtml = tocEntries.length > 1 ? `<nav class="sha-toc" aria-labelledby="sha-toc-h">
  <div class="sha-toc__head"><h2 class="sha-toc__title" id="sha-toc-h">In this story</h2><span class="sha-toc__count" aria-hidden="true"><span class="sha-toc__now">01</span> / ${String(tocEntries.length).padStart(2, '0')}</span></div>
  <div class="sha-toc__bar" aria-hidden="true"><span class="sha-toc__fill"></span></div>
  <ol class="sha-toc__list">${tocEntries.map(([id, label]) => `<li><a class="sha-toc__link" href="#${id}">${esc(label)}</a></li>`).join('')}</ol>
</nav>` : '';
  const related = Array.isArray(d._related) ? d._related : [];
  // Single line: wpautop turns newlines inside the card markup into <br> (huge flex gaps).
  const relatedHtml = related.length ? `<section class="sha-rel" aria-labelledby="sha-rel-h"><h2 class="sha-rel__h" id="sha-rel-h">Related News</h2><div class="sha-rel__list">${related.map((r) => `<article class="sha-rel-card"><a class="sha-rel-card__link" href="${esc(r.link)}">${r.img ? `<img class="sha-rel-card__img" src="${esc(r.img)}" alt="" width="768" height="480" loading="lazy" decoding="async">` : ''}<span class="sha-rel-card__body"><span class="sha-rel-card__top"><span class="sha-rel-card__cat">${esc(r.cat || 'News')}</span><span class="sha-rel-card__sep" aria-hidden="true">&middot;</span><time class="sha-rel-card__date" datetime="${esc(r.iso || '')}">${esc(r.dateHuman || '')}</time></span><span class="sha-rel-card__title">${esc(r.title || '')}</span>${r.ex ? `<span class="sha-rel-card__ex">${esc(r.ex)}</span>` : ''}</span></a></article>`).join('')}</div></section>` : '';
  const extraHtml = extraSections.map((s, j) => `<section class="sha-card sha-sec"><h2 id="sha-s${j + 4}">${esc(s.heading)}</h2>\n${(s.paragraphs || []).filter(clean).map((p) => `<p>${esc(p)}</p>`).join('\n')}${s.table_html ? '\n<div class="sh-table-wrap" role="region" tabindex="0" aria-label="Data table">' + s.table_html + '</div>' : ''}</section>`).join('\n');
  const diagramSpec = d.diagram || diagramFromLegacySvg(d.svg_diagram_html);
  const diagramHtml = renderDiagram(diagramSpec);
  const upscHtml = d.category_slug && NO_UPSC_CATS.has(d.category_slug) ? '' : renderUpscBits(d.upsc_bits || []);
  const toolUrl = String(d.linked_tool_slug || '').trim();
  const ctaHtml = /^(\/|https?:\/\/)/.test(toolUrl) && d.linked_tool_label ? `<a class="sha-cta" href="${esc(toolUrl)}">${esc(d.linked_tool_label)}</a>` : '';
  const impactHtml = d.citizen_impact ? `<section class="sha-card sha-impact" aria-labelledby="sha-impact-h"><h2 class="sha-card__label" id="sha-impact-h">What this means for you</h2><p>${esc(d.citizen_impact)}</p>${ctaHtml}</section>` : '';
  const opinionNotice = isOpinion ? '<span class="sha-notice">Analysis &amp; opinion. Not a verified news report.</span>' : '';
  const map = {
    CATEGORY_SLUG: esc(d.category_slug), CLUSTER_ID: esc(d.cluster_id), CATEGORY_LABEL: categoryLabel, DESK_KEY: deskFor(d.category_slug), PUBLISHED_ISO: esc(d.publish_date_ist || istNow()), PUBLISHED_HUMAN: humanIst(d.publish_date_ist || istNow()),
    POST_TITLE: esc(d.title), DESK_BYLINE: 'SaralHelp News Bureau', UPDATED_HTML: d.updated_line ? `<p class="sha-updated">${esc(d.updated_line)}</p>` : '', OPINION_NOTICE_HTML: opinionNotice,
    HERO_HTML: hero, TOC_HTML: tocHtml, TAKEAWAYS_CARD_HTML: takeawaysCard, RELATED_HTML: relatedHtml, SOURCES_HTML: sourcesHtml, EXTRA_SECTIONS_HTML: extraHtml, UPSC_BITS_HTML: upscHtml, IMPACT_HTML: impactHtml,
    ANSWER_LABEL: isOpinion ? 'The argument' : 'The short answer',
    DIRECT_ANSWER_45_TO_60_WORDS: splitLeadSpan(d2),
    SECTION_2_HEADING: esc(s2.heading), SECTION_2_PROSE: (s2.paragraphs || []).filter(clean).map((p) => `<p>${esc(p)}</p>`).join('\n'),
    COMPARISON_TABLE_HTML: d.table_html ? '<div class="sh-table-wrap" role="region" tabindex="0" aria-label="Data table">' + d.table_html + '</div>' : '', VISUALS_HTML: renderVisuals(d.visuals), SECTION_3_HEADING: esc(s3.heading), SECTION_3_PROSE: (s3.paragraphs || []).filter(clean).map((p) => `<p>${esc(p)}</p>`).join('\n'), DIAGRAM_HTML: diagramHtml,
    FAQ_CARD_HTML: faqCard, JSON_LD_SCHEMA: buildJsonLd(d),
  };
  for (const [k, v] of Object.entries(map)) tpl = tpl.replaceAll(`{{${k}}}`, v);
  const left = tpl.match(/\{\{[A-Z0-9_]+\}\}/g);
  if (left) throw new Error('unfilled template placeholders: ' + [...new Set(left)].join(', '));
  return tpl;
}

export async function wpApi(path, { method = 'GET', body, headers = {}, base, auth }) {
  const res = await fetch(`${base}${path}`, { method, headers: { authorization: auth, accept: 'application/json', ...(body instanceof FormData ? {} : { 'content-type': 'application/json' }), ...headers }, body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined });
  const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch {}
  if (!res.ok) throw new Error(`WP ${method} ${path} -> ${res.status} ${(json?.message || text).slice(0, 200)}`);
  return json;
}

async function ensureCategory(cfg, auth, cat) {
  const cache = readState('wp-categories.json', {});
  if (cache[cat.slug]) return cache[cat.slug];
  const q = await wpApi(`/wp-json/wp/v2/categories?slug=${encodeURIComponent(cat.slug)}`, { base: cfg.base, auth });
  let id = Array.isArray(q) && q[0]?.id;
  if (!id) { const created = await wpApi('/wp-json/wp/v2/categories', { method: 'POST', body: { name: cat.name || cat.label || cat.slug, slug: cat.slug }, base: cfg.base, auth }); id = created.id; }
  cache[cat.slug] = id; writeState('wp-categories.json', cache); return id;
}

// Related posts for the article rail: 3 most recent same-category published posts (excluding one),
// with dek/excerpt, category label and featured-image URL via _embed. Never throws.
// WP REST returns titles/names HTML-entity-encoded; decode before esc() so cards render one level.
const decodeEnt = (s) => String(s ?? '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
export async function fetchRelated({ base, auth, categoryId, excludeId }) {
  const mapPost = (p) => {
    let dek = '';
    try { dek = JSON.parse(p.meta?._sh_card || '{}').dek || ''; } catch {}
    const media = p._embedded?.['wp:featuredmedia']?.[0];
    const sizes = media?.media_details?.sizes || {};
    const cat = p._embedded?.['wp:term']?.[0]?.[0]?.name || 'News';
    const dt = new Date(p.date);
    return {
      link: p.link, title: strip(decodeEnt(p.title?.rendered || '')),
      ex: dek || strip(decodeEnt(p.excerpt?.rendered || '')).slice(0, 110), cat: strip(decodeEnt(cat)),
      iso: Number.isNaN(dt.getTime()) ? '' : dt.toISOString(),
      dateHuman: Number.isNaN(dt.getTime()) ? '' : dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      img: sizes.medium_large?.source_url || sizes.large?.source_url || media?.source_url || '',
    };
  };
  try {
    const q = await wpApi(`/wp-json/wp/v2/posts?categories=${encodeURIComponent(categoryId)}&per_page=5&_embed`, { base, auth });
    const rel = (Array.isArray(q) ? q : []).filter((p) => p.id !== excludeId).slice(0, 3).map(mapPost);
    // Sparse category: fall back to the latest published posts in any category so the rail never
    // starves - prefer posts that carry a featured image so the cards stay visually consistent.
    if (rel.length < 2) {
      const any = await wpApi(`/wp-json/wp/v2/posts?per_page=100&_embed&orderby=date&order=desc`, { base, auth });
      const pool = Array.isArray(any) ? any : [];
      const withMedia = pool.filter((p) => p._embedded?.['wp:featuredmedia']?.[0]);
      const seen = new Set(rel.map((r) => r.link));
      for (const p of [...withMedia, ...pool]) {
        if (rel.length >= 3) break;
        if (p.id === excludeId || seen.has(p.link)) continue;
        seen.add(p.link); rel.push(mapPost(p));
      }
    }
    return rel;
  } catch { return []; }
}

export async function publishDraft(draftPath, opts = {}) {
  const d = JSON.parse(readFileSync(draftPath, 'utf8'));
  d.category_label = d.category_label || loadConfig('categories').categories.find((c) => c.slug === d.category_slug)?.label || 'News';
  // Never publish card-only briefs or incomplete template drafts (owner directive 2026-12-20).
  if (d.publish_mode === 'card_only') return { ok: true, skipped: 'card_only-brief', slug: d.slug };
  const catCfg = loadConfig('categories').categories.find((c) => c.slug === d.category_slug) || {};
  // Legacy drafts stored an ad-hoc model SVG; migrate its visible text into a structured diagram
  // spec before the validation gate (never carry model geometry forward).
  if (!d.diagram && d.svg_diagram_html) {
    const migrated = diagramFromLegacySvg(d.svg_diagram_html);
    if (migrated) { d.diagram = migrated; delete d.svg_diagram_html; }
  }
  const gate = validateArticle(d, { category: d.category_slug, ymyl: d.ymyl, word_range: catCfg.word_range });
  if (!gate.ok) {
    console.error('SKIP incomplete article', d.slug, gate.errors.slice(0, 4).join('; '));
    return { ok: true, skipped: 'incomplete-article', slug: d.slug, errors: gate.errors.slice(0, 6) };
  }
  const cardGate = d.card ? validateCard(d.card, { category: d.category_slug }) : { ok: false, errors: ['card missing'] };
  if (!cardGate.ok) {
    console.error('SKIP incomplete card', d.slug, cardGate.errors.slice(0, 4).join('; '));
    return { ok: true, skipped: 'incomplete-card', slug: d.slug, errors: cardGate.errors.slice(0, 6) };
  }
  const imgPath = draftPath.replace(/\.json$/i, '.image.json');
  if (existsSync(imgPath)) { try { const img = JSON.parse(readFileSync(imgPath, 'utf8')); if (img.hero_image) d.hero_image = img.hero_image; } catch {} }
  // Rail related-posts data (fetched before render; renderArticleHtml is sync).
  try {
    const cfg0 = wpConfig(); const auth0 = wpAuthHeader(cfg0);
    const cats0 = await wpApi('/wp-json/wp/v2/categories?slug=' + encodeURIComponent(d.category_slug), { base: cfg0.base, auth: auth0 });
    d._related = Array.isArray(cats0) && cats0[0]?.id ? await fetchRelated({ base: cfg0.base, auth: auth0, categoryId: cats0[0].id, excludeId: null }) : [];
  } catch { d._related = []; }
  const html = renderArticleHtml(d);
  if (opts.dryRun) {
    const outDir = join(REPO_ROOT, 'state', 'publish-preview'); mkdirSync(outDir, { recursive: true });
    const out = join(outDir, `${d.slug}.html`); writeFileSync(out, `<!doctype html><meta charset="utf-8"><title>${esc(d.title)}</title>\n${html}\n`, 'utf8');
    return { ok: true, dry_run: true, html: out, slug: d.slug };
  }
  const cfg = wpConfig(); const auth = wpAuthHeader(cfg);
  const cats = await wpApi('/wp-json/wp/v2/categories?slug=' + encodeURIComponent(d.category_slug), { base: cfg.base, auth });
  let catId = Array.isArray(cats) && cats[0]?.id;
  if (!catId) catId = await ensureCategory(cfg, auth, { slug: d.category_slug, name: d.category_label, label: d.category_label });
  const postBody = { title: d.title, slug: d.slug, excerpt: d.meta_description || strip(d.direct_answer).slice(0, 180), content: html, status: opts.status || process.env.WP_PUBLISH_STATUS || 'publish', categories: [catId], meta: { _sh_card: JSON.stringify({ headline_seo: d.card?.headline_seo || d.title, dek: d.card?.dek || d.meta_description || '', means_for_you: d.card?.means_for_you || '', points: d.card?.points || [] }), _sh_upsc: JSON.stringify(d.upsc_bits || []) } };
  // Slug guard: CI and local runs can both draft the same story (titles vary between runs, so
  // cluster state alone cannot dedupe cross-run) - never create a second post for an existing slug.
  const existing = await wpApi('/wp-json/wp/v2/posts?slug=' + encodeURIComponent(d.slug) + '&status=publish,draft,pending,private&_fields=id,link', { base: cfg.base, auth });
  if (Array.isArray(existing) && existing.length) return { ok: true, skipped: 'slug-exists', post_id: existing[0].id, link: existing[0].link, slug: d.slug };
  // Title guard: the same story re-clustered in a later run gets a different slug (title drift),
  // so also match on normalised title - search is loose, hence the exact comparison.
  const titleSearched = await wpApi('/wp-json/wp/v2/posts?search=' + encodeURIComponent(d.title) + '&status=publish,draft,pending,private&_fields=id,title,link&per_page=50', { base: cfg.base, auth });
  const hit = Array.isArray(titleSearched) && titleSearched.find((p) => normTitle(p.title?.rendered) === normTitle(d.title));
  if (hit) return { ok: true, skipped: 'title-exists', post_id: hit.id, link: hit.link, slug: d.slug };
  let post = await wpApi('/wp-json/wp/v2/posts', { method: 'POST', body: postBody, base: cfg.base, auth });
  let mediaId = null;
  if (d.hero_image && d.hero_image.url_hero) {
    try {
      const r = await fetch(d.hero_image.url_hero, { signal: AbortSignal.timeout(30000) });
      if (r.ok) {
        const buf = Buffer.from(await r.arrayBuffer());
        const ext = /\.webp$/i.test(d.hero_image.url_hero) ? '.webp' : /\.png$/i.test(d.hero_image.url_hero) ? '.png' : '.jpg';
        const media = await uploadWpMedia({ buffer: buf, filename: `${d.slug}--hero${ext}`, title: d.title, alt: d.hero_image.alt || '', caption: d.hero_image.caption || 'Illustration (AI-generated)' });
        mediaId = media.id;
        await setFeaturedMedia({ postId: post.id, mediaId: media.id });
      }
    } catch (e) { console.error('WARN featured media failed:', String(e.message || e).slice(0, 160)); }
  }
  d.wp_post_id = post.id; d.hero_image = d.hero_image || null; d.hero_media_id = mediaId; d.status = 'published'; d.publish_date_ist = d.publish_date_ist || istNow();
  writeFileSync(draftPath, JSON.stringify(d, null, 2) + '\n', 'utf8');
  // cluster mapping + seen URLs
  const cs = readState('clusters.json', { clusters: [] });
  const cl = (cs.clusters || []).find((c) => c.cluster_id === d.cluster_id);
  if (cl) { cl.post_id = post.id; cl.status = 'published'; cl.url = post.link; cl.draft_slug = d.slug; writeState('clusters.json', cs); for (const m of cl.members || []) if (m.url) { const seen = readState('seen-urls.json', { urls: [] }); if (!seen.urls.includes(m.url)) seen.urls.push(m.url); writeState('seen-urls.json', seen); } }
  // fast feeds (data/news-pulse.json + data/news/<category>.json)
  const card = d.card || {};
  const item = { id: d.cluster_id, category: d.category_slug, headline_seo: card.headline_seo || d.title, dek: card.dek || (d.meta_description || ''), tag: card.tag || '', theme: d.theme || 'civic-slate', svg: card.svg_spark_or_badge || '', tool: d.linked_tool_slug || card.linked_tool_slug || null, url: post.link, published_at: d.publish_date_ist, freshness_label: card.freshness_label || 'Today' };
  const feedPath = join(REPO_ROOT, 'data', 'news-pulse.json');
  const feed = existsSync(feedPath) ? JSON.parse(readFileSync(feedPath, 'utf8')) : { generated_at: null, items: [] };
  feed.items = [item, ...(feed.items || []).filter((x) => x.id !== item.id)].slice(0, 60); feed.generated_at = istNow(); mkdirSync(dirname(feedPath), { recursive: true }); writeFileSync(feedPath, JSON.stringify(feed, null, 2) + '\n', 'utf8');
  const catPath = join(REPO_ROOT, 'data', 'news', `${d.category_slug}.json`); mkdirSync(dirname(catPath), { recursive: true });
  const cf = existsSync(catPath) ? JSON.parse(readFileSync(catPath, 'utf8')) : { category: d.category_slug, generated_at: null, items: [] };
  cf.items = [item, ...(cf.items || []).filter((x) => x.id !== item.id)].slice(0, 60); cf.generated_at = istNow(); writeFileSync(catPath, JSON.stringify(cf, null, 2) + '\n', 'utf8');
  return { ok: true, post_id: post.id, link: post.link, slug: d.slug, featured_media: mediaId };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const files = args.filter((a) => !a.startsWith('--'));
  if (!files.length) { console.error('usage: node agent/publish/publish.mjs [--dry-run] <draft.json> [...]'); process.exit(2); }
  const results = [];
  for (const f of files) {
    try { results.push({ file: f, ...(await publishDraft(f, { dryRun })) }); }
    catch (e) { results.push({ file: f, ok: false, error: String(e.message || e).slice(0, 300) }); }
  }
  console.log(JSON.stringify(results, null, 2));
  process.exit(results.some((r) => r.ok === false) ? 1 : 0);
}
