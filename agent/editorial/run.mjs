// Daily Opinion & Editorial — one per IST day, enforced by state/editorial-lock.json (Blueprint §6.13).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { REPO_ROOT, loadEnv } from '../lib/env.mjs';
import { loadConfig } from '../lib/config.mjs';
import { readState, writeState, istNow, istDate } from '../lib/state.mjs';
import { chatJson } from '../lib/ai.mjs';
import { wpConfig, wpAuthHeader, uploadWpMedia, setFeaturedMedia } from '../publish/wp-media.mjs';
import { createOpinionHero } from '../images/opinion-hero.mjs';
import { createBobbleheadHero, isPublicFigureStory } from '../images/bobblehead-hero.mjs';
import { renderUpscBits, humanIst } from '../publish/publish.mjs';
import { words, stripHtml } from '../validate/validate.mjs';

loadEnv();
const readP = (f) => readFileSync(join(REPO_ROOT, 'agent', 'prompts', f), 'utf8');
function tokens(s) { return new Set(String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length > 3)); }
function overlap(a, b) { const A = tokens(a), B = tokens(b); if (!A.size || !B.size) return 0; let n = 0; for (const x of A) if (B.has(x)) n++; return n / (A.size + B.size - n); }

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function renderOpinionHtml(o, categoryLabel = 'Opinion & Editorial', hero = null) {
  const paras = (arr) => (arr || []).map((p) => `<p>${esc(p)}</p>`).join('\n');
  const sources = (o.sources_consulted || []).map((s) => `<a href="${esc(s.url)}" rel="noopener nofollow" target="_blank">${esc(s.name)}</a>`).join(', ');
  const heroHtml = hero?.url_hero ? `<figure class="sh-hero">\n<img src="${esc(hero.url_hero)}" width="${hero.width || 1280}" height="${hero.height || 720}" alt="${esc(hero.alt || o.title)}" fetchpriority="high" decoding="async" srcset="${esc(hero.url_thumb)} 400w, ${esc(hero.url_hero)} ${hero.width || 1280}w" sizes="(max-width: 720px) 100vw, 720px">\n<figcaption>${esc(hero.caption || 'Illustration (AI-generated)')}</figcaption>\n</figure>\n` : '';
  return `<article class="sh-article" data-pillar="news" data-category="opinion" data-cluster="editorial-${esc(o.topic_slug || 'daily')}">
  ${heroHtml}<nav class="sh-crumbs" aria-label="Breadcrumb">Home / News / ${esc(categoryLabel)}</nav>
  <div class="sh-answer-box"><span class="sh-badge">${esc(categoryLabel)} · <time datetime="${esc(istNow())}">${humanIst(istNow())}</time></span><p class="sh-lead">${esc(o.lead_thesis || '')}</p></div>
  ${renderUpscBits(o.upsc_bits || [])}
  <h2>Background</h2><p>${esc(o.background || '')}</p>
  <h2>The case for</h2>${paras(o.case_for)}
  <h2>The counter-view</h2>${paras(o.counter_view)}
  <h2>Common ground</h2><p>${esc(o.common_ground || '')}</p>
  ${o.tradeoff_table_html || ''}
  <h2>What to watch</h2><ul class="sh-bullets">${(o.what_to_watch || []).map((w) => `<li>${esc(w)}</li>`).join('')}</ul>
  <h2>Verdict</h2><p>${esc(o.verdict || '')}</p>
  <p class="sh-sources">Sources consulted: ${sources}</p>
</article>`;
}

function checkOpinion(o) {
  const errs = [];
  for (const k of ['title', 'meta_description', 'topic_slug', 'lead_thesis', 'background', 'case_for', 'counter_view', 'common_ground', 'tradeoff_table_html', 'what_to_watch', 'verdict', 'sources_consulted', 'neutrality_self_check']) if (!o[k]) errs.push('missing ' + k);
  if ((o.title || '').length > 68) errs.push('title > 68');
  if ((o.meta_description || '').length > 155) errs.push('meta > 155');
  const lw = words(o.lead_thesis); if (lw < 45 || lw > 55) errs.push('lead_thesis words ' + lw);
  if (!Array.isArray(o.case_for) || o.case_for.length !== 2) errs.push('case_for need 2 paragraphs');
  if (!Array.isArray(o.counter_view) || o.counter_view.length !== 2) errs.push('counter_view need 2 paragraphs');
  if (!Array.isArray(o.what_to_watch) || o.what_to_watch.length !== 3) errs.push('what_to_watch need 3');
  if (!Array.isArray(o.upsc_bits) || o.upsc_bits.length !== 5) errs.push('upsc_bits need 5');
  else o.upsc_bits.forEach((b, i) => { if (!b?.title || !b?.explain || !Array.isArray(b.mcqs) || b.mcqs.length !== 2 || !b?.mains?.question || !b?.mains?.guideline) errs.push(`upsc_bit ${i + 1} incomplete`); });
  if (!Array.isArray(o.sources_consulted) || o.sources_consulted.length < 3) errs.push('sources_consulted need >=3');
  const sc = o.neutrality_self_check || {};
  if (sc.both_sides_equal_length === false || sc.any_party_praised_or_blamed === true || sc.unsourced_numbers === true) errs.push('neutrality self check failed');
  return errs;
}

export async function runEditorial(opts = {}) {
  const today = istDate();
  const lock = readState('editorial-lock.json', { date: null, status: null });
  if (lock.date === today && lock.status === 'published') return { skipped: 'already published today', topic: lock.topic };
  if (lock.date === today && lock.status === 'skipped') return { skipped: 'no qualifying topic today' };
  if (lock.date === today && lock.status === 'in_progress' && Date.parse(lock.at || 0) > Date.now() - 45 * 60 * 1000) return { skipped: 'in progress' };
  writeState('editorial-lock.json', { date: today, status: 'in_progress', at: istNow() });
  try {
    const incoming = readState('incoming.json', { items: [] }).items || [];
    const eds = incoming.filter((i) => i.group === 'editorials').filter((i) => !i.published_at_utc || Date.now() - Date.parse(i.published_at_utc) < 72 * 3600 * 1000);
    // find a topic group: 3+ pieces from 2+ outlets with enough title overlap
    let best = null;
    for (const seed of eds) {
      const group = [seed, ...eds.filter((i) => i !== seed && overlap(seed.title, i.title) >= 0.25)];
      const outlets = new Set(group.map((g) => g.source));
      if (group.length >= 3 && outlets.size >= 2 && (!best || group.length > best.length)) best = group;
    }
    if (!best) { writeState('editorial-lock.json', { date: today, status: 'skipped', at: istNow() }); return { skipped: 'no qualifying topic (need 3 pieces from 2 outlets)' }; }
    const models = loadConfig('models').routing;
    const system = (readP('shared-preamble.md') + '\n\n' + readP('prompt-f-opinion.md') + '\n\n' + readP('style-guard.md')).replaceAll('{{TODAY_IST}}', today).replaceAll('{{PILLAR}}', 'news').replaceAll('{{CATEGORY_LABEL}}', 'Opinion & Editorial');
    const user = JSON.stringify({ date_ist: today, pieces: best.slice(0, 8).map((p) => ({ source: p.source, title: p.title, url: p.url, summary: String(p.summary || '').slice(0, 1800), published_at_utc: p.published_at_utc })) });
    let op = null, errs = [];
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await chatJson({ models: [models.opinion.model, ...(models.opinion.fallbacks || [])], system, user: user + (attempt ? `\nPrevious validation errors: ${errs.join('; ')}` : ''), temperature: models.opinion.temperature ?? 0.4, max_tokens: models.opinion.max_tokens ?? 6000, timeoutMs: 240000 });
      op = res.json; errs = checkOpinion(op);
      if (!errs.length) break;
    }
    if (errs.length) { writeState('editorial-lock.json', { date: today, status: 'failed', at: istNow(), errors: errs }); return { ok: false, errors: errs }; }
    const draftDir = join(REPO_ROOT, 'state', 'drafts-opinion'); mkdirSync(draftDir, { recursive: true }); mkdirSync(join(REPO_ROOT, 'state', 'drafts'), { recursive: true });
    const slug = String(op.topic_slug || 'daily-editorial').replace(/[^a-z0-9-]/g, '-').slice(0, 60);
    const heroArticle = { ...op, slug: `opinion-${slug}`, publish_date_ist: istNow() };
    let hero = null;
    if (isPublicFigureStory(heroArticle)) hero = await createBobbleheadHero(heroArticle).catch(() => null);
    if (!hero) hero = await createOpinionHero(heroArticle).catch(() => null);
    const html = renderOpinionHtml(op, 'Opinion & Editorial', hero);
    writeFileSync(join(draftDir, `${slug}.html`), html, 'utf8');
    writeFileSync(join(draftDir, `${slug}.json`), JSON.stringify(op, null, 2) + '\n', 'utf8');
    if (opts.dryRun) { writeState('editorial-lock.json', { date: today, status: 'published', at: istNow(), topic: op.topic_slug, dry_run: true }); return { ok: true, dry_run: true, html: join(draftDir, `${slug}.html`) }; }
    const cfg = wpConfig(); const auth = wpAuthHeader(cfg);
    const catQ = await fetch(`${cfg.base}/wp-json/wp/v2/categories?slug=opinion`, { headers: { authorization: auth, accept: 'application/json' } }).then((r) => r.json());
    let catId = Array.isArray(catQ) && catQ[0]?.id;
    if (!catId) { const cr = await fetch(`${cfg.base}/wp-json/wp/v2/categories`, { method: 'POST', headers: { authorization: auth, 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ name: 'Opinion & Editorial', slug: 'opinion' }) }).then((r) => r.json()); catId = cr.id; }
    const post = await fetch(`${cfg.base}/wp-json/wp/v2/posts`, { method: 'POST', headers: { authorization: auth, 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ title: op.title, slug: `opinion-${slug}`, excerpt: op.meta_description, content: html, status: process.env.WP_PUBLISH_STATUS || 'publish', categories: [catId], meta: { _sh_card: JSON.stringify({ headline_seo: op.title, dek: op.meta_description || '', means_for_you: String(op.verdict || '').split(/(?<=[.!?])\s+/)[0]?.slice(0, 110) || '', points: (op.what_to_watch || []).slice(0, 3).map((s) => String(s).trim().slice(0, 85)) }), _sh_upsc: JSON.stringify(op.upsc_bits || []) } }) }).then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.message || 'WP create failed'); return j; });
    if (hero?.url_hero) { try { const hr = await fetch(hero.url_hero, { signal: AbortSignal.timeout(30000) }); if (hr.ok) { const buf = Buffer.from(await hr.arrayBuffer()); const ext = hero.url_hero.match(/\.(webp|jpe?g|png)(?:\?|$)/i)?.[0]?.split('?')[0] || '.webp'; const nameSlug = String(op.title || slug).toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 80).replace(/^-|-$/g, '') || slug; const media = await uploadWpMedia({ buffer: buf, filename: `${nameSlug}--hero${ext}`, title: op.title, alt: op.title, caption: 'Illustration (AI-generated)' }); await setFeaturedMedia({ postId: post.id, mediaId: media.id }); } } catch (e) { console.error('WARN editorial featured media failed:', String(e.message || e).slice(0, 160)); } }
    writeState('editorial-lock.json', { date: today, status: 'published', at: istNow(), topic: op.topic_slug, post_id: post.id, url: post.link });
    return { ok: true, post_id: post.id, link: post.link, topic: op.topic_slug, title: op.title };
  } catch (e) {
    writeState('editorial-lock.json', { date: today, status: 'failed', at: istNow(), error: String(e.message || e).slice(0, 200) });
    return { ok: false, error: String(e.message || e).slice(0, 300) };
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const res = await runEditorial({ dryRun: process.argv.includes('--dry-run') });
  console.log(JSON.stringify(res, null, 2));
  process.exit(res.ok === false ? 1 : 0);
}
