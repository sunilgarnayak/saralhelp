// Stage 3: Triage, cluster, rank, generate cards/articles, validate, write drafts (Blueprint §4.2 Steps 2-7).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { REPO_ROOT, loadEnv } from '../lib/env.mjs';
import { loadConfig, slugify } from '../lib/config.mjs';
import { readState, writeState, istNow, istDate } from '../lib/state.mjs';
import { chatJson } from '../lib/ai.mjs';
import { clusterItems } from '../cluster/cluster.mjs';
import { validateArticle, validateCard, DISCLAIMERS, words } from '../validate/validate.mjs';
import { enforceRegion } from '../lib/region.mjs';

loadEnv();
const readPrompt = (f) => readFileSync(join(REPO_ROOT, 'agent', 'prompts', f), 'utf8');
const shared = readPrompt('shared-preamble.md');
const styleGuard = readPrompt('style-guard.md');
const MODULES = {
  // Per-category style modules (agent/prompts/category/<slug>.md), 2026-12-19.
  'top-stories': 'category/top-stories.md', 'india-civic': 'category/india-civic.md', 'politics': 'category/politics.md',
  'schemes-policy': 'category/schemes-policy.md', 'economy': 'category/economy.md', 'education-jobs': 'category/education-jobs.md',
  'tech-cyber': 'category/tech-cyber.md', 'entertainment': 'category/entertainment.md', 'sports': 'category/sports.md',
  'travel-weather': 'category/travel-weather.md', 'opinion': 'category/opinion.md',
  'geopolitics-conflict': 'category/geopolitics-conflict.md', 'us-americas': 'category/us-americas.md',
  'asia-neighbourhood': 'category/asia-neighbourhood.md', 'global-economy-markets': 'category/global-economy-markets.md',
  'tech-ai': 'category/tech-ai.md', 'climate-science': 'category/climate-science.md',
  'global-sports': 'category/global-sports.md', 'culture-entertainment': 'category/culture-entertainment.md',
  'opinion-explainers': 'category/opinion-explainers.md',
  // Legacy desks keep the Blueprint group modules.
  'stock-market': 'module-markets-companies.md', 'company-news': 'module-markets-companies.md',
  'mf-insurance': 'module-money-tax-insurance.md', 'finance-tax': 'module-money-tax-insurance.md',
  'international': 'module-tech-international.md', 'horoscope-panchang': 'module-entertainment-travel-weather.md',
};
const fillPrompt = (s, catLabel) => String(s)
  .replaceAll('{{SHARED_PREAMBLE}}', '')
  .replaceAll('{{TODAY_IST}}', istDate())
  .replaceAll('{{PILLAR}}', 'news')
  .replaceAll('{{CATEGORY_LABEL}}', catLabel || 'News');
const chain = (route) => [route.model, ...(route.fallbacks || [])];
const categoryMap = () => Object.fromEntries(loadConfig('categories').categories.map((c) => [c.slug, c]));

function triageValidator(v) {
  if (!Array.isArray(v)) return 'expected JSON array';
  return true;
}

export async function generateAll(opts = {}) {
  const models = loadConfig('models').routing;
  const cats = categoryMap();
  const incoming = readState('incoming.json', { items: [] });
  const items = incoming.items || [];
  if (!items.length) return { note: 'no incoming items', triaged: 0, drafts: 0, cards: 0 };
  const today = istDate();
  const draftDir = join(REPO_ROOT, 'state', 'drafts');
  const quarantineDir = join(REPO_ROOT, 'state', 'quarantine');
  mkdirSync(draftDir, { recursive: true }); mkdirSync(quarantineDir, { recursive: true });

  // Stage 1: Triage (Prompt T), batched so a full hourly ingest fits model context.
  const triagePrompt = fillPrompt(shared + '\n\n' + readPrompt('prompt-t-triage.md'), 'News');
  const triRowOf = (it) => ({ id: it.id, title: it.title, summary: String(it.summary || '').slice(0, 300), url: it.url, source: it.source, category_hint: it.category_hint || null, published_at: it.published_at_utc });
  const triRows = [];
  for (let i = 0; i < items.length; i += 20) {
    const chunk = items.slice(i, i + 20);
    // Transient upstream storms (model degradation, 429 bursts) recover in seconds; retry the
    // whole batch with backoff before giving up - triage failure crashes the entire run.
    // 20-row batches: probed 12-26s/model 2026-12-20; 60-row batches blew the 120s timeout
    // in CI (run 50546347894) and starved every fallback model in the chain.
    let tri = null, triErr = null;
    for (let retry = 0; retry < 3 && !tri; retry++) {
      if (retry) await new Promise((r) => setTimeout(r, 20000 * retry));
      try {
        tri = await chatJson({ models: chain(models.triage), system: triagePrompt, user: JSON.stringify(chunk.map(triRowOf)), temperature: models.triage.temperature ?? 0.1, max_tokens: 6000, timeoutMs: 120000, validate: triageValidator });
      } catch (e) { triErr = e; console.error(`[triage] batch ${i / 60 + 1} try ${retry + 1} failed: ${String(e.message || e).slice(0, 140)}`); }
    }
    if (!tri) throw triErr;
    triRows.push(...tri.json);
  }
  const enriched = [];
  for (let i = 0; i < items.length; i++) {
    const t = triRows[i] || triRows.find((r) => r.id === items[i].id) || {};
    if (!cats[t.category_slug]) continue;
    if ((t.importance ?? 0) < 35) continue;
    if (t.publish_mode === 'skip') continue;
    if (t.category_slug === 'opinion') t.category_slug = 'top-stories';
    // Region lock (owner directive, D-072): India-category and International-category stories never cross over.
    const locked = enforceRegion(t.category_slug, items[i]);
    if (locked !== t.category_slug) { t.category_slug_llm = t.category_slug; t.category_slug = locked; }
    enriched.push({ ...items[i], triage: t });
  }
  if (!enriched.length) return { triaged: items.length, kept: 0, drafts: 0, cards: 0 };

  // Stage 2: Cluster (existing clusters persisted in state/clusters.json)
  const clusterState = readState('clusters.json', { clusters: [] });
  const { clusters } = await clusterItems(enriched, clusterState.clusters || []);
  writeState('clusters.json', { updated_at: istNow(), clusters });
  const fresh = clusters.filter((c) => !c.post_id && !c.status?.startsWith('published'));

  // Stage 3: Rank (Blueprint §4.2 Step 5)
  const catsWithDraftToday = new Set();
  const scoreOf = (c) => {
    const t = c.lead_item?.triage || {};
    const pub = Date.parse(c.lead_item?.published_at_utc || '') || Date.now();
    const ageH = Math.max(0, (Date.now() - pub) / 3600000);
    const freshScore = ageH <= 6 ? 1 : ageH <= 24 ? 0.5 : 0.2;
    const srcScore = Math.min(1, (c.independent_sources || 1) / 3);
    const gapScore = catsWithDraftToday.has(t.category_slug) ? 0 : 1;
    return 0.4 * ((t.importance || 50) / 100) + 0.2 * freshScore + 0.2 * srcScore + 0.2 * gapScore;
  };
  const ranked = [...fresh].sort((a, b) => scoreOf(b) - scoreOf(a));
  const full = [], cardsOnly = [];
  for (const c of ranked) {
    const t = c.lead_item?.triage || {};
    const slugCat = t.category_slug || 'top-stories';
    if (t.publish_mode === 'full_article' && full.length < (opts.maxArticles ?? 6)) { full.push({ c, t, cat: cats[slugCat] }); catsWithDraftToday.add(slugCat); }
    else if ((t.publish_mode === 'card_only' || t.publish_mode === 'full_article') && cardsOnly.length < (opts.maxCards ?? 30)) cardsOnly.push({ c, t, cat: cats[slugCat] });
  }

  const sourceList = (c) => { const m = new Map(); for (const it of c.members || []) if (it.url) m.set(it.url, { name: it.source, url: it.url }); return [...m.values()].slice(0, 5); };
  const clusterPay = (c) => ({
    cluster_id: c.cluster_id,
    lead_headline: c.lead_item.title, lead_summary: c.lead_item.summary,
    category_slug: c.lead_item.triage.category_slug,
    members: (c.members || []).slice(0, 8).map((m) => ({ source: m.source, url: m.url, title: m.title, summary: String(m.summary || '').slice(0, 1200), published_at_utc: m.published_at_utc, raw_text: String(m.raw_text || '').slice(0, 2500) })),
  });

  const cards = readState('card-drafts.json', { items: [] });
  const out = { triaged: items.length, kept: enriched.length, articles: 0, cards: 0, quarantined: 0 };

  async function makeCard(c, t, article = null) {
    const cardPrompt = fillPrompt(shared + '\n\n' + readPrompt('prompt-b-card.md') + '\n\n' + styleGuard, cats[t.category_slug]?.label);
    const data = article ? { cluster_id: c.cluster_id, headline: article.title, summary: article.direct_answer, category: t.category_slug, sources: sourceList(c) } : clusterPay(c);
    let lastErr = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await chatJson({ models: chain(models.triage), system: cardPrompt, user: JSON.stringify(data) + (attempt ? `\nPrevious validation errors: ${lastErr}` : ''), temperature: 0.1, max_tokens: 1200 });
        const built = (j) => ({ ...normalizeCard(j), id: c.cluster_id, category: t.category_slug, url: null, published_at: istNow() });
        const cand = built(res.json);
        let v = validateCard(cand, { category: t.category_slug });
        if (!v.ok) {
          try {
            const rep = await chatJson({ models: chain(models.triage), system: 'You revise a news card JSON to pass validation. You receive the card and the exact validation errors. Return the COMPLETE corrected card JSON. Fix only what the errors name; never invent facts; keep sources and points grounded in the cluster data.', user: JSON.stringify({ errors: v.errors, rules: { headline_seo: 'max 65 chars', dek: 'max 130 chars, 2 short sentences', means_for_you: 'max 110 chars, ONE sentence', points: 'exactly 3, each max 85 chars, distinct, not repeating dek', card_visual_theme: 'one of civic-slate, market-green, bullion-ochre, policy-navy, editorial-umber, rail-teal', svg_spark_or_badge: 'inline <svg viewBox="0 0 120 48" width="120" height="48" aria-hidden="true"> with currentColor/var(--sh-accent) only' }, cluster: clusterPay(c), card: res.json }), temperature: 0.1, max_tokens: 1200 });
            const cand2 = built(rep.json);
            const v2 = validateCard(cand2, { category: t.category_slug });
            if (!v2.ok) throw new Error(v2.errors.join('; '));
            cards.items.push(cand2); out.cards++; return cand2;
          } catch (e2) { lastErr = String(e2.message || e2).slice(0, 300); continue; }
        }
        cards.items.push(cand); out.cards++; return cand;
      } catch (e) { lastErr = String(e.message || e).slice(0, 300); }
    }
    return null;
  }

  for (const { c, t, cat } of full) {
    const route = models.article;
    const modFile = MODULES[t.category_slug] || '';
    const ymyl = t.ymyl && t.ymyl !== 'none' ? t.ymyl : (cat.ymyl || 'none');
    // The validator requires the disclaimer sentence verbatim in the article JSON; the model can only include it if the prompt states it.
    const disclaimer = DISCLAIMERS[ymyl] ? `\n\nMANDATORY DISCLAIMER: end the final section with this exact sentence as its own short paragraph: "${DISCLAIMERS[ymyl]}"` : '';
    const system = fillPrompt(shared + '\n\n' + readPrompt('prompt-c-article.md') + (modFile ? '\n\n' + readPrompt(modFile) : '') + disclaimer + '\n\n' + styleGuard, cat.label);
    // Stage B is a focused UPSC-desk call: one giant 19-field JSON made models write terse prose (D-046/D-047).
    const bitsSystem = fillPrompt(shared + '\n\n' + readPrompt('prompt-e-upsc-bits.md') + (modFile ? '\n\n' + readPrompt(modFile) : ''), cat.label);
    let article = null, errors = [];
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await chatJson({ models: chain(route), system, user: JSON.stringify({ cluster: clusterPay(c), category_module: modFile, previous_errors: attempt ? errors : undefined }), temperature: route.temperature ?? 0.3, max_tokens: route.max_tokens ?? 7000, timeoutMs: 240000 });
        article = normalizeArticle(res.json, ymyl); article.generated_by = res.model;
        let bits = null, bitErr = '';
        for (let b = 0; b < 2; b++) {
          try {
            const resB = await chatJson({ models: chain(route), system: bitsSystem, user: JSON.stringify({ cluster: clusterPay(c), article: { title: article.title, direct_answer: article.direct_answer, body_sections: article.body_sections }, previous_errors: b ? bitErr : undefined }), temperature: 0.3, max_tokens: 4500, timeoutMs: 240000 });
            const bj = Array.isArray(resB.json) ? resB.json : resB.json?.upsc_bits;
            if (Array.isArray(bj) && bj.length === 5) { bits = bj; break; }
            bitErr = 'return exactly 5 bit objects as a JSON array';
          } catch (e) { bitErr = String(e.message || e).slice(0, 200); }
        }
        if (bits) article.upsc_bits = bits;
        let v = validateArticle(article, { category: t.category_slug, ymyl, word_range: cat.word_range });
        const totalW = (a) => words(a.title) + words(a.direct_answer) + (a.key_takeaways || []).map(words).reduce((x, y) => x + y, 0) + (a.body_sections || []).map((s) => words(s.heading) + (s.paragraphs || []).map(words).reduce((x, y) => x + y, 0)).reduce((x, y) => x + y, 0) + (a.faqs || []).map((f) => words(f.q) + words(f.a)).reduce((x, y) => x + y, 0);
        if (!v.ok) {
          let prevCount = v.errors.length;
          for (let r = 0; r < 2 && v.errors.length; r++) {
            try {
              const rep = await repairArticle(article, v.errors, route, clusterPay(c));
              article = normalizeArticle(rep, ymyl); article.generated_by = article.generated_by || res.model;
              v = validateArticle(article, { category: t.category_slug, ymyl, word_range: cat.word_range });
              console.error(`[repair${r + 1}] ${c.cluster_id} attempt ${attempt}: ${totalW(article)}w, ${v.errors.length ? 'errors: ' + v.errors.join('; ').slice(0, 220) : 'PASS'}`);
            } catch (e) { console.error(`[repair-fail] ${c.cluster_id}:`, String(e.message || e).slice(0, 140)); break; }
            if (r === 0 && v.errors.length >= prevCount) break;   // no progress: second call would repeat it
            prevCount = v.errors.length;
          }
        } else console.error(`[gen] ${c.cluster_id} attempt ${attempt}: ${totalW(article)}w PASS`);
        if (v.ok) { errors = []; break; }
        errors = v.errors;
        if (attempt === 1) {
          writeFileSync(join(quarantineDir, `${c.cluster_id}.json`), JSON.stringify({ cluster_id: c.cluster_id, article, errors, at: istNow() }, null, 2) + '\n');
          out.quarantined++;
        }
      } catch (e) { errors = [String(e.message || e).slice(0, 300)]; if (attempt === 1) { writeFileSync(join(quarantineDir, `${c.cluster_id}.json`), JSON.stringify({ cluster_id: c.cluster_id, errors, at: istNow() }, null, 2) + '\n'); out.quarantined++; } }
    }
    if (!article || errors.length) continue;

    const card = await makeCard(c, t, article);
    const slug = slugify(article.slug || article.title);
    const draft = {
      ...article, slug, cluster_id: c.cluster_id, category_slug: t.category_slug, category_label: cat.label,
      theme: cat.theme, ymyl, disclaimer: DISCLAIMERS[ymyl] || '', sources: sourceList(c),
      linked_tool_slug: t.linked_tool_slug || cat.default_tool || null,
      card: card || { headline_seo: article.title.slice(0, 65), dek: (article.meta_description || '').slice(0, 130), means_for_you: String(article.citizen_impact || '').split(/(?<=[.!?])\s+/)[0]?.slice(0, 110) || '', points: [...(article.key_takeaways || []), ...(String(article.direct_answer || '').match(/[^.!?]+[.!?]/g) || [])].slice(0, 3).map((s) => String(s).trim().slice(0, 85)).filter(Boolean), tag: (article.primary_keyword || '').slice(0, 40), card_visual_theme: cat.theme, linked_tool_slug: t.linked_tool_slug || cat.default_tool || null, freshness_label: 'Today', sources: sourceList(c), alt_text: (article.image_alt_hint || 'Editorial illustration').slice(0, 100) },
      status: 'draft', generated_at: istNow(), publish_date_ist: istNow(),
    };
    writeFileSync(join(draftDir, `${slug}.json`), JSON.stringify(draft, null, 2) + '\n', 'utf8');
    c.status = 'drafted'; c.draft_slug = slug; c.category_slug = t.category_slug; out.articles++;
    checkDuplicateSlugs(slug);
  }

  for (const { c, t } of cardsOnly) {
    if (c.status === 'drafted') continue;
    const card = await makeCard(c, t);
    if (!card) continue;
    c.status = 'card_drafted';
    // Card-only clusters still publish as short brief posts — otherwise whole categories stay empty.
    const briefYmyl = t.ymyl && t.ymyl !== 'none' ? t.ymyl : (cats[t.category_slug]?.ymyl || 'none');
    const slug = slugify(card.headline_seo || c.lead_item.title);
    writeFileSync(join(draftDir, `${slug}.json`), JSON.stringify({
      title: card.headline_seo, slug, cluster_id: c.cluster_id, category_slug: t.category_slug,
      category_label: cats[t.category_slug]?.label, theme: cats[t.category_slug]?.theme, ymyl: briefYmyl,
      disclaimer: DISCLAIMERS[briefYmyl] || '', direct_answer: card.dek, key_takeaways: card.points,
      citizen_impact: card.means_for_you, body_sections: [{ heading: 'The brief', paragraphs: [card.dek] }],
      card, publish_mode: 'card_only', sources: sourceList(c),
      linked_tool_slug: t.linked_tool_slug || cats[t.category_slug]?.default_tool || null,
      status: 'draft', generated_at: istNow(), publish_date_ist: istNow(),
    }, null, 2) + '\n', 'utf8');
  }
  writeState('card-drafts.json', { updated_at: istNow(), items: cards.items.slice(-100) });
  writeState('clusters.json', { updated_at: istNow(), clusters });
  return out;
}

function checkDuplicateSlugs(slug) {
  // unique slugs: if a same slug file exists, overwrite idempotently (cluster_id-keyed reruns update draft)
  return existsSync(join(REPO_ROOT, 'state', 'drafts', `${slug}.json`));
}

// Deterministic fixes for over-limit values (models can't count characters reliably); never invents content.
const cutLen = (s, n) => { s = String(s || '').trim(); return s.length > n ? (s.slice(0, n).replace(/\s+\S*$/, '').trim() || s.slice(0, n)) : s; };
export function normalizeArticle(a, ymyl) {
  // Clamp arrays and invisible metadata only. Title stays for repair (H1 quality matters);
  // meta_description is a SERP snippet where truncation is normal, so it is cut safely here.
  if (a.image_alt_hint) a.image_alt_hint = cutLen(a.image_alt_hint, 200);
  if (a.meta_description) a.meta_description = cutLen(a.meta_description, 155);
  // Over-80-word paragraphs are split at sentence boundaries (greedy) - sentence-safe, no content change.
  const splitSentences = (text) => {
    const s = String(text || '').trim();
    const out = []; let start = 0;
    for (let i = 0; i < s.length; i++) {
      if (!'.!?'.includes(s[i]) || i < start) continue;
      const prev = s[i - 1] || '', next = s[i + 1] || '', after = (s.slice(i + 1).match(/\S/) || [''])[0];
      if (/\d/.test(prev) && /\d/.test(next)) continue;                      // 2.75 percent
      if (/[A-Z]/.test(prev) && (i < 2 || s[i - 2] === ' ')) continue;       // U.S. / J. Doe initials
      if (after && !/[A-Z"“(]/.test(after)) continue;                        // sentence start must be capital/quote
      let end = i + 1; while (end < s.length && /[")\]'’”]/.test(s[end])) end++;
      out.push(s.slice(start, end).trim()); start = end;
    }
    if (start < s.length) out.push(s.slice(start).trim());
    return out.filter(Boolean);
  };
  for (const s of a.body_sections || []) {
    if (!Array.isArray(s.paragraphs)) continue;
    const out = [];
    for (const p of s.paragraphs) {
      if (words(p) <= 80) { out.push(p); continue; }
      let cur = '';
      for (const sn of splitSentences(p)) {
        if (cur && words(cur) + words(sn) > 80) { out.push(cur.trim()); cur = sn; }
        else cur = cur ? cur + ' ' + sn : sn;
      }
      if (cur.trim()) out.push(cur.trim());
    }
    s.paragraphs = out;
  }
  for (const k of ['image_subjects', 'image_keywords', 'secondary_keywords', 'tags']) if (Array.isArray(a[k])) a[k] = a[k].slice(0, 6);
  if (Array.isArray(a.image_subjects)) a.image_subjects = a.image_subjects.slice(0, 3);
  // Keep exactly one disclaimer occurrence; the template renders it in a styled box, so extra
  // in-body copies (model-written or re-appended) would display twice on the page.
  const disc = DISCLAIMERS[ymyl];
  if (disc) {
    let seen = false;
    for (const s of a.body_sections || []) {
      s.paragraphs = (s.paragraphs || []).filter((p) => {
        const isDisc = String(p || '').includes(disc.slice(0, 40));
        if (isDisc && seen) return false;
        if (isDisc) seen = true;
        return true;
      });
    }
    if (!seen) {
      const last = (a.body_sections || [])[(a.body_sections || []).length - 1];
      if (last) last.paragraphs = [...(last.paragraphs || []), disc];
    }
  }
  // Merge sub-20-word fragments (model artefacts) into the neighbouring paragraph; keeps rhythm,
  // never exceeds the 80-word paragraph cap.
  for (const s of a.body_sections || []) {
    if (!Array.isArray(s.paragraphs) || s.paragraphs.length < 2) continue;
    const out = [];
    for (const p of s.paragraphs) {
      if (!out.length) { out.push(p); continue; }
      const prev = out[out.length - 1];
      if ((words(prev) < 20 || words(p) < 20) && words(prev) + words(p) <= 80) out[out.length - 1] = prev.trim() + ' ' + String(p || '').trim();
      else out.push(p);
    }
    s.paragraphs = out;
  }
  return a;
}
function normalizeCard(c) {
  // Keep only array clamps. Text-length limits are NOT silently truncated: an over-length
  // headline/dek must fail validation so the card repair call rewrites it as a complete,
  // natural sentence (silent word-boundary chops leave mid-clause endings on live cards).
  if (Array.isArray(c.points) && c.points.length > 3) c.points = c.points.slice(0, 3);
  return c;
}
// Models undershoot/overshoot lengths; vague "expand" prompts don't converge. The repair call
// receives exact numbers (current counts vs targets) and a per-section paragraph plan (D-048).
async function repairArticle(article, errors, route, cluster) {
  const sys = 'You revise a news article JSON to pass validation. You receive the article, the exact validation errors, the current word counts and the source cluster. Return the COMPLETE corrected article JSON object. Rules: fix only what the fix list says; never invent a fact beyond the cluster and the article; do not change fields the fix list does not mention; plain Indian English; keep every fact, source anchor and static: prefix exactly.';
  const secs = article.body_sections || [];
  const total = words(article.title) + words(article.direct_answer) + (article.key_takeaways || []).map(words).reduce((a, b) => a + b, 0) + secs.map((s) => words(s.heading) + (s.paragraphs || []).map(words).reduce((a, b) => a + b, 0)).reduce((a, b) => a + b, 0) + (article.faqs || []).map((f) => words(f.q) + words(f.a)).reduce((a, b) => a + b, 0);
  const fixes = [];
  if (total < 750) {
    const need = Math.max(60, 820 - total);
    const per = Math.round(need / Math.max(1, secs.length));
    fixes.push(`TOTAL is ${total} words, must be 750-950. Add ${need} words total: ${per} more words to EACH body section as 2-3 new paragraphs of 40-80 words drawn from cluster facts (real numbers, context, what-happens-next). New paragraphs must not duplicate existing sentences.`);
  } else if (total > 950) {
    fixes.push(`TOTAL is ${total} words, must be 750-950: trim padding sentences, keep every fact.`);
  }
  const daW = words(article.direct_answer);
  if (daW < 45 || daW > 60) fixes.push(`direct_answer is ${daW} words; rewrite it to 45-60 words (one standalone snippet, concrete facts).`);
  for (const [i, b] of (article.upsc_bits || []).entries()) {
    const ew = words(b.explain);
    if (ew < 100) fixes.push(`upsc_bit ${i + 1} explain is ${ew} words; expand to 120-180 words (definition, static background, news link, Prelims angle:, Mains angle:).`);
    else if (ew > 220) fixes.push(`upsc_bit ${i + 1} explain is ${ew} words; trim to 180-220 words.`);
    for (const [j, q] of (b.mcqs || []).entries()) if (words(q.explanation) < 15) fixes.push(`upsc_bit ${i + 1} mcq ${j + 1} explanation is too short; rewrite with at least 15 words (why correct + one line per wrong option).`);
  }
  for (const [i, tk] of (article.key_takeaways || []).entries()) if (words(tk) >= 25) fixes.push(`takeaway ${i + 1} is ${words(tk)} words; rewrite under 25 words.`);
  const user = JSON.stringify({
    validation_errors: errors,
    fix_list: fixes.length ? fixes : ['resolve the validation errors listed above'],
    cluster,
    article,
  });
  const res = await chatJson({ models: chain(route), system: sys, user, temperature: 0.2, max_tokens: 8000, timeoutMs: 240000 });
  return res.json;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const res = await generateAll().catch((e) => ({ error: String(e.stack || e) }));
  console.log(JSON.stringify(res, null, 2));
  process.exit(res.error ? 1 : 0);
}
