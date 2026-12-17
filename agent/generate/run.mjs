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

loadEnv();
const readPrompt = (f) => readFileSync(join(REPO_ROOT, 'agent', 'prompts', f), 'utf8');
const shared = readPrompt('shared-preamble.md');
const styleGuard = readPrompt('style-guard.md');
const MODULES = {
  'top-stories': 'module-national-civic-politics.md', 'india-civic': 'module-national-civic-politics.md', 'politics': 'module-national-civic-politics.md',
  'schemes-policy': 'module-schemes-policy.md', 'economy': 'module-markets-companies.md', 'stock-market': 'module-markets-companies.md', 'company-news': 'module-markets-companies.md',
  'mf-insurance': 'module-money-tax-insurance.md', 'finance-tax': 'module-money-tax-insurance.md', 'education-jobs': 'module-education-jobs.md',
  'tech-cyber': 'module-tech-international.md', 'international': 'module-tech-international.md',
  'entertainment': 'module-entertainment-travel-weather.md', 'horoscope-panchang': 'module-entertainment-travel-weather.md', 'travel-weather': 'module-entertainment-travel-weather.md',
};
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

  // Stage 1: Triage (Prompt T)
  const triagePrompt = shared + '\n\n' + readPrompt('prompt-t-triage.md');
  const triageUser = JSON.stringify(items.map((it) => ({ id: it.id, title: it.title, summary: it.summary, url: it.url, source: it.source, published_at: it.published_at_utc })));
  const tri = await chatJson({ models: chain(models.triage), system: triagePrompt, user: triageUser, temperature: models.triage.temperature ?? 0.1, max_tokens: 4000, timeoutMs: 60000, validate: triageValidator });
  const triRows = tri.json;
  const enriched = [];
  for (let i = 0; i < items.length; i++) {
    const t = triRows[i] || triRows.find((r) => r.id === items[i].id) || {};
    if (!cats[t.category_slug]) continue;
    if ((t.importance ?? 0) < 35) continue;
    if (t.publish_mode === 'skip') continue;
    if (t.category_slug === 'opinion') t.category_slug = 'top-stories';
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
    const cardPrompt = shared + '\n\n' + readPrompt('prompt-b-card.md') + '\n\n' + styleGuard;
    const data = article ? { cluster_id: c.cluster_id, headline: article.title, summary: article.direct_answer, category: t.category_slug, sources: sourceList(c) } : clusterPay(c);
    let lastErr = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await chatJson({ models: chain(models.triage), system: cardPrompt, user: JSON.stringify(data) + (attempt ? `\nPrevious validation errors: ${lastErr}` : ''), temperature: 0.1, max_tokens: 1200 });
        const v = validateCard(res.json, { category: t.category_slug });
        if (!v.ok) throw new Error(v.errors.join('; '));
        const card = { ...res.json, id: c.cluster_id, category: t.category_slug, url: null, published_at: istNow() };
        cards.items.push(card); out.cards++; return card;
      } catch (e) { lastErr = String(e.message || e).slice(0, 300); }
    }
    return null;
  }

  for (const { c, t, cat } of full) {
    const route = models.article;
    const modFile = MODULES[t.category_slug] || '';
    const system = shared + '\n\n' + readPrompt('prompt-c-article.md') + (modFile ? '\n\n' + readPrompt(modFile) : '') + '\n\n' + styleGuard;
    let article = null, errors = [];
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await chatJson({ models: chain(route), system, user: JSON.stringify({ cluster: clusterPay(c), category_module: modFile, previous_errors: attempt ? errors : undefined }), temperature: route.temperature ?? 0.3, max_tokens: route.max_tokens ?? 3500, timeoutMs: 90000 });
        article = res.json; article.generated_by = res.model;
        const v = validateArticle(article, { category: t.category_slug, ymyl: t.ymyl && t.ymyl !== 'none' ? t.ymyl : (cat.ymyl || 'none'), word_range: cat.word_range });
        if (v.ok) { errors = []; break; }
        errors = v.errors;
        if (attempt === 1) {
          writeFileSync(join(quarantineDir, `${c.cluster_id}.json`), JSON.stringify({ cluster_id: c.cluster_id, article, errors, at: istNow() }, null, 2) + '\n');
          out.quarantined++;
        }
      } catch (e) { errors = [String(e.message || e).slice(0, 300)]; if (attempt === 1) { writeFileSync(join(quarantineDir, `${c.cluster_id}.json`), JSON.stringify({ cluster_id: c.cluster_id, errors, at: istNow() }, null, 2) + '\n'); out.quarantined++; } }
    }
    if (!article || errors.length) continue;

    const ymyl = t.ymyl && t.ymyl !== 'none' ? t.ymyl : (cat.ymyl || 'none');
    const card = await makeCard(c, t, article);
    const slug = slugify(article.slug || article.title);
    const draft = {
      ...article, slug, cluster_id: c.cluster_id, category_slug: t.category_slug, category_label: cat.label,
      theme: cat.theme, ymyl, disclaimer: DISCLAIMERS[ymyl] || '', sources: sourceList(c),
      linked_tool_slug: t.linked_tool_slug || cat.default_tool || null,
      card: card || { headline_seo: article.title.slice(0, 65), dek: (article.meta_description || '').slice(0, 130), tag: (article.primary_keyword || '').slice(0, 40), card_visual_theme: cat.theme, linked_tool_slug: t.linked_tool_slug || cat.default_tool || null, freshness_label: 'Today', sources: sourceList(c), alt_text: (article.image_alt_hint || 'Editorial illustration').slice(0, 100) },
      status: 'draft', generated_at: istNow(), publish_date_ist: istNow(),
    };
    writeFileSync(join(draftDir, `${slug}.json`), JSON.stringify(draft, null, 2) + '\n', 'utf8');
    c.status = 'drafted'; c.draft_slug = slug; c.category_slug = t.category_slug; out.articles++;
    checkDuplicateSlugs(slug);
  }

  for (const { c, t } of cardsOnly) {
    if (c.status === 'drafted') continue;
    const card = await makeCard(c, t);
    if (card) c.status = 'card_drafted';
  }
  writeState('card-drafts.json', { updated_at: istNow(), items: cards.items.slice(-100) });
  writeState('clusters.json', { updated_at: istNow(), clusters });
  return out;
}

function checkDuplicateSlugs(slug) {
  // unique slugs: if a same slug file exists, overwrite idempotently (cluster_id-keyed reruns update draft)
  return existsSync(join(REPO_ROOT, 'state', 'drafts', `${slug}.json`));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const res = await generateAll().catch((e) => ({ error: String(e.stack || e) }));
  console.log(JSON.stringify(res, null, 2));
  process.exit(res.error ? 1 : 0);
}
