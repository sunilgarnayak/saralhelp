// Quality gates — Blueprint v2 §9, §12.6. Pure functions; no network.
import { loadConfig } from '../lib/config.mjs';

export const DISCLAIMERS = {
  finance: 'This article is for general information only and is not investment advice. Markets and rates change; check the latest official data before deciding.',
  tax: 'This is a general explanation of tax rules, not personal tax advice. Rules and limits can change; confirm on incometax.gov.in or gst.gov.in or consult a Chartered Accountant.',
  insurance: 'This is general information, not a recommendation to buy or claim. Read the policy document and confirm terms with the insurer or IRDAI-approved channels.',
  health: 'General information only; not medical advice. Consult a qualified doctor.',
  legal: 'General information only; not legal advice. Consult a qualified advocate for your situation.',
  safety: 'Follow instructions from local authorities and official helplines.',
};

export const words = (s) => stripHtml(String(s || '')).trim().split(/\s+/).filter(Boolean).length;
export function stripHtml(s) { return String(s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(); }
const count = (s, re) => (String(s || '').match(re) || []).length;

export function validateArticle(a, ctx = {}) {
  const errors = [];
  const rules = loadConfig('slop-rules');
  const req = ['title', 'slug', 'meta_description', 'primary_keyword', 'secondary_keywords', 'direct_answer', 'key_takeaways', 'body_sections', 'table_html', 'svg_diagram_html', 'citizen_impact', 'linked_tool_label', 'faqs', 'what_is_unconfirmed', 'tags', 'image_subjects', 'image_keywords', 'image_sensitive', 'image_alt_hint'];
  for (const k of req) if (a[k] === undefined || a[k] === null || a[k] === '') errors.push(`missing field: ${k}`);
  if ((a.title || '').length > 65) errors.push('title > 65 chars');
  if ((a.meta_description || '').length > 155) errors.push('meta_description > 155 chars');
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(a.slug || '') || (a.slug || '').length > 70) errors.push('bad slug');
  const daW = words(a.direct_answer);
  if (daW < 45 || daW > 60) errors.push(`direct_answer words ${daW} not in 45-60`);
  if (!Array.isArray(a.key_takeaways) || a.key_takeaways.length < 3 || a.key_takeaways.length > 4) errors.push('key_takeaways must be 3-4');
  else a.key_takeaways.forEach((t, i) => { if (words(t) >= 25) errors.push(`takeaway ${i + 1} >= 25 words`); });
  if (!Array.isArray(a.body_sections) || a.body_sections.length < 2 || a.body_sections.length > 3) errors.push('body_sections must be 2-3');
  const totalWords = words(a.title + ' ' + a.direct_answer + ' ' + (a.key_takeaways || []).join(' ') + ' ' + (a.body_sections || []).map((s) => s.heading + ' ' + (s.paragraphs || []).join(' ')).join(' ') + ' ' + (a.faqs || []).map((f) => f.q + ' ' + f.a).join(' '));
  const range = ctx.word_range || (ctx.category === 'entertainment' ? [400, 600] : [750, 950]);
  if (totalWords < range[0] || totalWords > range[1]) errors.push(`article word count ${totalWords} not in ${range[0]}-${range[1]}`);
  for (const [i, s] of (a.body_sections || []).entries()) {
    if (!s.heading || !Array.isArray(s.paragraphs) || s.paragraphs.length < 2) errors.push(`section ${i + 1} invalid`);
    for (const p of s.paragraphs || []) if (words(p) > 80) errors.push(`section ${i + 1} paragraph > 80 words`);
  }
  if (!Array.isArray(a.faqs) || a.faqs.length !== 3) errors.push('faqs must be exactly 3');
  // visuals (Fluent Glass charts, 2026-12-20): optional, max 2; spec-only (no HTML from the model).
  if (a.visuals !== undefined) {
    if (!Array.isArray(a.visuals) || a.visuals.length > 2) errors.push('visuals must be an array of 0-2');
    else a.visuals.forEach((v, i) => {
      const at = `visual ${i + 1}`;
      if (!v || typeof v !== 'object') { errors.push(at + ' invalid'); return; }
      if (!['donut', 'bars', 'gauge', 'sparkline'].includes(v.type)) errors.push(at + ' type invalid');
      if (!v.title || v.title.length > 48) errors.push(at + ' title missing/>48');
      if (v.unit && String(v.unit).length > 8) errors.push(at + ' unit >8');
      if (!Array.isArray(v.series) || v.series.length < 2 || v.series.length > 5) { errors.push(at + ' series must be 2-5'); return; }
      v.series.forEach((s, j) => {
        if (!s || typeof s !== 'object' || !s.label || String(s.label).length > 24) errors.push(`${at} series ${j + 1} label missing/>24`);
        else if (!Number.isFinite(+s.value) || +s.value <= 0) errors.push(`${at} series ${j + 1} value must be positive number`);
      });
      if (v.type === 'donut') { const sum = v.series.reduce((x, s) => x + (+s.value || 0), 0); if (Math.abs(sum - 100) > 0.5) errors.push(`${at} donut values must sum to 100 (got ${sum.toFixed(1)})`); }
      if (v.type === 'gauge' && v.series.length !== 1) errors.push(at + ' gauge needs exactly 1 series item');
    });
  }
  if (!Array.isArray(a.secondary_keywords) || a.secondary_keywords.length < 3) errors.push('secondary_keywords < 3');
  if (!Array.isArray(a.tags) || a.tags.length < 3 || a.tags.length > 6) errors.push('tags must be 3-6');
  if (!Array.isArray(a.image_subjects) || a.image_subjects.length > 3) errors.push('image_subjects must be 0-3');
  if (!Array.isArray(a.image_keywords) || a.image_keywords.length < 3 || a.image_keywords.length > 6) errors.push('image_keywords must be 3-6');
  if (a.image_alt_hint && a.image_alt_hint.length > 200) errors.push('image_alt_hint > 200');
  if ((a.citizen_impact || '').split(/[.!?]/).filter(Boolean).length > 2) errors.push('citizen_impact must be exactly 2 sentences');

  // UPSC bits: exactly 5, each with explanation + 2 MCQs + 1 mains guideline (2026-12-19).
  if (!Array.isArray(a.upsc_bits) || a.upsc_bits.length !== 5) errors.push('upsc_bits must be exactly 5');
  else {
    const papers = new Set(['GS1', 'GS2', 'GS3', 'GS4', 'Essay', 'CSAT']);
    a.upsc_bits.forEach((b, i) => {
      const at = `upsc_bit ${i + 1}`;
      if (!b || typeof b !== 'object') { errors.push(at + ' invalid'); return; }
      if (!b.title || b.title.length > 60) errors.push(at + ' title missing/>60');
      if (!Array.isArray(b.syllabus_tags) || !b.syllabus_tags.length || !papers.has(String(b.syllabus_tags[0]).split(/[\s›>]/)[0])) errors.push(at + ' syllabus_tags primary invalid');
      const ew = words(b.explain);
      if (ew < 100 || ew > 220) errors.push(`${at} explain words ${ew} not in 100-220`);
      if (!/Prelims angle:/i.test(b.explain || '') || !/Mains angle:/i.test(b.explain || '')) errors.push(at + ' explain needs Prelims/Mains angle lines');
      if (!Array.isArray(b.mcqs) || b.mcqs.length !== 2) errors.push(at + ' mcqs must be exactly 2');
      else b.mcqs.forEach((q, j) => {
        const qt = `${at} mcq ${j + 1}`;
        if (!q.question || q.question.length > 400) errors.push(qt + ' question missing/>400');
        const opts = q.options || {};
        for (const k of ['a', 'b', 'c', 'd']) if (!opts[k] || String(opts[k]).length > 180) errors.push(qt + ' option ' + k + ' missing/>180');
        if (!['a', 'b', 'c', 'd'].includes(q.answer)) errors.push(qt + ' answer invalid');
        if (words(q.explanation) < 15) errors.push(qt + ' explanation <15 words');
      });
      const m = b.mains || {}, g = m.guideline || {};
      if (!m.question || m.question.length > 220) errors.push(at + ' mains question missing/>220');
      for (const k of ['demand', 'word_limit', 'intro', 'value_addition', 'conclusion', 'pitfall']) if (!g[k]) errors.push(at + ' guideline missing ' + k);
      if (!Array.isArray(g.body_skeleton) || g.body_skeleton.length < 3 || g.body_skeleton.length > 7) errors.push(at + ' body_skeleton must be 3-7');
    });
  }

  // disclaimers for YMYL
  if (ctx.ymyl && ctx.ymyl !== 'none' && DISCLAIMERS[ctx.ymyl] && !JSON.stringify(a).includes(DISCLAIMERS[ctx.ymyl].slice(0, 40))) errors.push(`missing ${ctx.ymyl} disclaimer`);

  // table + svg standards
  const table = String(a.table_html || '');
  if (!/<table[^>]*class=["'][^"']*sh-table/i.test(table)) errors.push('table missing class sh-table');
  if (!/<caption[\s>]/i.test(table)) errors.push('table missing caption');
  if (!/<thead[\s>]/i.test(table) || !/<th[^>]*scope=["']col["']/i.test(table)) errors.push('table missing thead/scope=col');
  const svg = String(a.svg_diagram_html || '');
  for (const t of ['viewBox="0 0 720 230"', 'role="img"', 'aria-label', '<title', '<desc']) if (!svg.includes(t)) errors.push('svg missing ' + t);
  for (const bad of ['<script', '<foreignObject', 'href="http', ' onload=', ' onerror=']) if (svg.toLowerCase().includes(bad.toLowerCase())) errors.push('svg forbidden ' + bad);

  // HTML sanitisation (allowlist + anti-slop scan)
  const htmlAll = [a.table_html, a.svg_diagram_html, ...(a.body_sections || []).flatMap((s) => s.paragraphs || []), ...(a.faqs || []).map((f) => f.a)].join('\n');
  const tags = [...htmlAll.matchAll(/<\/?([a-zA-Z0-9-]+)/g)].map((m) => m[1].toLowerCase());
  const allowed = new Set((rules.allowed_html_tags || []).map((x) => x.toLowerCase()));
  for (const t of tags) if (!allowed.has(t)) errors.push('disallowed html tag: ' + t);
  for (const rx of [/gradient/i, /box-shadow/i, /backdrop-filter/i, /filter\s*:/i, /feGaussianBlur/i, /background-clip\s*:\s*text/i, /animation\s*:/i, /@keyframes/i, /border-radius\s*:\s*(?:[7-9]|[1-9]\d+)px/i, /rounded-full/i, /style\s*=\s*["'][^"']*color\s*:/i, /fill\s*=\s*["']#/i]) if (rx.test(htmlAll)) errors.push('markup banned pattern ' + rx);

  // Copy scan
  const text = stripHtml([a.title, a.direct_answer, ...(a.key_takeaways || []), ...(a.body_sections || []).map((s) => s.heading + ' ' + s.paragraphs.join(' ')), ...(a.faqs || []).map((f) => f.q + ' ' + f.a)].join(' ')).toLowerCase();
  for (const phrase of rules.banned_phrases || []) {
    const p = phrase.toLowerCase();
    if (p && new RegExp(`(?:^|[^a-z])${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|[^a-z])`, 'i').test(text)) errors.push('banned phrase: ' + phrase);
  }
  if (count(text, /—/g) > (rules.max_em_dashes ?? 1)) errors.push('more than one em dash');
  if (/!/.test(text)) errors.push('exclamation mark in copy');
  if ((a.title || '').trim().endsWith('?')) errors.push('question-mark title');
  if (/[A-Z]{3,}\s+[A-Z]{2,}/.test(a.title || '')) errors.push('all-caps emphasis');
  const qHead = (a.body_sections || []).filter((s) => /\?\s*$/.test(s.heading || '')).length;
  if ((a.body_sections || []).length && qHead / a.body_sections.length > (rules.max_question_sections_ratio ?? 0.67)) errors.push('too many question headings');
  return { ok: errors.length === 0, errors, word_count: totalWords };
}

export function validateCard(card, ctx = {}) {
  const errors = [];
  if (!card || typeof card !== 'object') return { ok: false, errors: ['not an object'] };
  if (!card.headline_seo || card.headline_seo.length > 65) errors.push('headline_seo missing/>65');
  if (!card.dek || card.dek.length > 130) errors.push('dek missing/>130');
  if (!card.means_for_you || card.means_for_you.length > 110) errors.push('means_for_you missing/>110');
  if (!Array.isArray(card.points) || card.points.length !== 3) errors.push('points must be exactly 3');
  else {
    const seen = new Set();
    card.points.forEach((p, i) => {
      if (!p || p.length > 85) errors.push(`point ${i + 1} missing/>85`);
      const k = String(p || '').trim().toLowerCase();
      if (seen.has(k)) errors.push(`point ${i + 1} duplicates another point`);
      seen.add(k);
      if (k === String(card.dek || '').trim().toLowerCase()) errors.push(`point ${i + 1} repeats dek`);
    });
  }
  if (!card.tag) errors.push('tag missing');
  if (!['civic-slate','market-green','bullion-ochre','policy-navy','editorial-umber','rail-teal'].includes(card.card_visual_theme)) errors.push('bad card_visual_theme');
  if (!card.svg_spark_or_badge || !card.svg_spark_or_badge.includes('<svg')) errors.push('svg spark missing');
  if (!Array.isArray(card.sources) || !card.sources.length) errors.push('sources missing');
  if (!card.alt_text || card.alt_text.length > 100) errors.push('alt_text missing/>100');
  if (!['Breaking','Today','Update','Explainer'].includes(card.freshness_label)) errors.push('bad freshness_label');
  const rules = loadConfig('slop-rules');
  const low = JSON.stringify(card).toLowerCase();
  for (const phrase of rules.banned_phrases || []) if (low.includes('"' + phrase.toLowerCase())) errors.push('banned phrase: ' + phrase);
  return { ok: errors.length === 0, errors };
}
