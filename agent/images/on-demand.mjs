#!/usr/bin/env node
// SaralHelp Stage 3b on-demand image selector — Blueprint v2 §13.7 (per-article generation).
// 1. Catalogue hit first (data/images/catalogue.json + embeddings).
// 2. Sensitive articles get a typographic header and NEVER generate.
// 3. On a miss, generate via NVIDIA FLUX with rotating keys, QA/encode through catalogue.mjs ingest,
//    cache by prompt sha256, upload variants to R2 when configured, else fall back to typographic header.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { REPO_ROOT, loadEnv } from '../lib/env.mjs';
import { loadTaxonomy } from '../lib/taxonomy.mjs';
import { EMBED_MODEL, nimEmbed } from '../lib/nvidia.mjs';
import { generateFluxImage, FLUX_MODEL, FLUX_WIDTH, FLUX_HEIGHT, KEY_STATE_PATH } from './nvidia-flux.mjs';
import { createNewsHero } from './news-hero.mjs';
import { createBobbleheadHero, isPublicFigureStory } from './bobblehead-hero.mjs';
import { createOpinionHero } from './opinion-hero.mjs';
import { uploadCatalogueRecordMedia } from '../lib/r2.mjs';

loadEnv();

export const PATHS = {
  catalogue: join(REPO_ROOT, 'data', 'images', 'catalogue.json'),
  embeddings: join(REPO_ROOT, 'data', 'images', 'embeddings.json'),
  promptCache: join(REPO_ROOT, 'state', 'image-prompt-cache.json'),
  newsHeroes: join(REPO_ROOT, 'state', 'news-heroes.json'),
  usage: join(REPO_ROOT, 'state', 'image-usage.json'),
  inbox: join(REPO_ROOT, 'inbox'),
};

const sha256 = (s) => createHash('sha256').update(s).digest('hex');
const loadJson = (p, fallback) => {
  try { if (existsSync(p)) return JSON.parse(readFileSync(p, 'utf8')); } catch {}
  return fallback;
};
const saveJson = (p, obj) => {
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, JSON.stringify(obj, null, 2) + '\n');
};

const COMPOSITIONS = [
  'eye-level wide shot, main subject slightly left of centre with clean open space right',
  'slightly low angle, main subject centred on a simple uncluttered foreground',
  'overhead view looking straight down, main subject centred on a plain surface',
  'gentle side view, main subject in the foreground against a quiet neutral background',
];
const LIGHTS = [
  'soft morning daylight from the left',
  'warm late-afternoon window light',
  'overcast diffused daylight',
  'gentle early-evening side light',
];

const PROMPT_TEMPLATE = `Create a photorealistic editorial stock-style image, 16:9 landscape aspect ratio, highest resolution.
SUBJECT: {{SUBJECT}}
SCENE AND COMPOSITION: {{COMPOSITION}}; main subject occupies the centre 60% of the frame; keep the outer 8% of every edge plain and uncluttered, and keep the bottom-right corner empty (no objects) for safe cropping.
STYLE: natural documentary look, soft real-world lighting ({{LIGHT}}), muted realistic colour, shallow but believable depth, authentic Indian setting where relevant, clean and uncluttered.
PEOPLE: no faces. If people are needed, show only hands, backs, or distant silhouettes.
NEGATIVE: no legible text, no letters, no numbers, no logos, no brand names, no watermarks, no flags, no national emblem or seals, no real person, no recognisable people, no celebrity, no glossy 3D render look, no neon, no purple or magenta tint, no gradients, no lens flare, no sparkles, no futuristic holograms, no extra fingers or distorted hands, no cartoon.`;

export function buildOnDemandPrompt(article, subjectKey) {
  const subjectName = String(subjectKey || '').split('/')[1] || 'news subject';
  const altHint = String(article?.image_alt_hint || '').trim().slice(0, 220);
  const entities = [...new Set([
    article?.primary_keyword,
    ...(article?.image_keywords || []),
    ...(article?.tags || []),
    ...(article?.entities_ok_for || []),
  ].map((s) => String(s || '').trim()).filter(Boolean))].slice(0, 8).join(', ');
  // Detailed story context (not headline alone): lead fact + first takeaway, translated to visual cues.
  const firstSentence = (v) => {
    const s = String(v || '').replace(/\s+/g, ' ').trim();
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === '.' && /\d/.test(s[i - 1] || '') && /\d/.test(s[i + 1] || '')) continue;
      if ('.!?'.includes(c)) return s.slice(0, i + 1).trim();
    }
    return s;
  };
  const facts = [firstSentence(article?.direct_answer), Array.isArray(article?.key_takeaways) ? article.key_takeaways[0] : ''].map((s) => String(s || '').trim()).filter(Boolean).join(' ');
  const seed = sha256([article?.slug || '', article?.title || '', subjectKey || '', altHint].join('|'));
  const composition = COMPOSITIONS[parseInt(seed.slice(0, 2), 16) % COMPOSITIONS.length];
  const light = LIGHTS[parseInt(seed.slice(2, 4), 16) % LIGHTS.length];
  const subjectDescription = `a generic editorial illustration of ${subjectName.replace(/-/g, ' ')}${entities ? ' for the topic of ' + entities : ''}${facts ? '; story context to visualise generically: ' + facts.slice(0, 260) : ''}${altHint ? '; preferred scene: ' + altHint : ''} (generic stock-style scene, not a depiction of any specific real event, person or place; translate names and numbers into generic objects, no likenesses, no text or logos)`;
  const fixedLength = PROMPT_TEMPLATE.replace('{{SUBJECT}}', '').replace('{{COMPOSITION}}', composition).replace('{{LIGHT}}', light).length;
  const maxSubject = Math.max(60, 2000 - fixedLength);
  return PROMPT_TEMPLATE
    .replace('{{SUBJECT}}', subjectDescription.slice(0, maxSubject))
    .replace('{{COMPOSITION}}', composition)
    .replace('{{LIGHT}}', light);
}

export function pickTaxonomySubject(article, taxonomy = loadTaxonomy()) {
  const list = Array.isArray(article?.image_subjects) ? article.image_subjects : [];
  for (const raw of list) {
    if (typeof raw !== 'string') continue;
    const [category, subject] = raw.split('/');
    if (category && subject && taxonomy[category]?.includes(subject)) return { category, subject, key: `${category}/${subject}` };
  }
  return null;
}

function resolveMediaUrl(u) {
  const base = (process.env.MEDIA_BASE_URL || '').replace(/\/+$/, '');
  return u && u.startsWith('/') && base ? base + u : u || null;
}

function recordToHero(record) {
  return {
    id: record.id,
    source_type: record.source_type || 'ai_generated',
    url_hero: resolveMediaUrl(record.files?.hero),
    url_thumb: resolveMediaUrl(record.files?.thumb),
    url_og: resolveMediaUrl(record.files?.og),
    width: record.dimensions?.hero?.[0] || 1600,
    height: record.dimensions?.hero?.[1] || 900,
    alt: record.alt || '',
    caption: record.caption_default || 'Illustration (AI-generated)',
    credit: 'Illustration (AI-generated)',
    ai_generated: true,
  };
}

function typographicHeader(reason) {
  return { mode: 'typographic_header', ai_generated: false, hero_image: null, reason };
}

function cosine(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return -1;
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  if (!na || !nb) return -1;
  return dot / Math.sqrt(na * nb);
}

function storyText(article) {
  return [
    article?.title, article?.primary_keyword, article?.image_alt_hint,
    ...(article?.tags || []), ...(article?.image_keywords || []),
    ...(article?.key_takeaways || []), article?.direct_answer,
  ].filter(Boolean).join(' ').toLowerCase();
}

function notForConflict(record, article) {
  const text = storyText(article);
  if (!text) return false;
  return (record.not_for || []).some((term) => {
    const t = String(term).toLowerCase().trim();
    if (!t) return false;
    return new RegExp(`(?:^|[^a-z0-9])${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|[^a-z0-9])`).test(text);
  });
}

function usageBlocked(record, usage, article, nowMs) {
  const uses = Array.isArray(usage?.uses) ? usage.uses : [];
  return uses.some((u) => {
    if (u.imageId !== record.id) return false;
    const age = nowMs - Date.parse(u.at || 0);
    if (!Number.isFinite(age) || age < 0) return false;
    if (u.surface === 'category' && u.category === article?.category && age < 7 * 24 * 3600 * 1000) return true;
    if (u.surface === 'home' && age < 48 * 3600 * 1000) return true;
    return false;
  });
}

export async function selectCatalogueCandidate(article, opts = {}) {
  const catalogue = opts.catalogue || loadJson(opts.paths?.catalogue || PATHS.catalogue, { images: [] });
  const embeddings = opts.embeddings || loadJson(opts.paths?.embeddings || PATHS.embeddings, { vectors: {} });
  const usage = opts.usage || loadJson(opts.paths?.usage || PATHS.usage, { uses: [] });
  const nowMs = opts.nowMs ?? Date.now();
  const subjectKeys = (Array.isArray(article?.image_subjects) ? article.image_subjects : [])
    .map((s) => (typeof s === 'string' ? s.trim() : '')).filter((s) => /^[a-z0-9-]+\/[a-z0-9-]+$/.test(s));
  if (!subjectKeys.length) return null;
  const active = (catalogue.images || []).filter((r) => r && r.status === 'active' && r.files?.hero);
  const eligible = active.filter((r) => !notForConflict(r, article) && !usageBlocked(r, usage, article, nowMs));
  const exact = eligible
    .map((r) => ({ r, rank: subjectKeys.indexOf(`${r.category}/${r.subject}`) }))
    .filter((x) => x.rank >= 0)
    .sort((a, b) => a.rank - b.rank || (a.r.usage?.count || 0) - (b.r.usage?.count || 0) || String(a.r.id).localeCompare(String(b.r.id)));
  if (exact.length) return { record: exact[0].r, confidence: 0.9, via: 'taxonomy_subject' };

  // Widen to the same category, then rank by embedding cosine (only accept >= 0.70; never substitute a wrong image).
  const categories = new Set(subjectKeys.map((s) => s.split('/')[0]));
  const widen = eligible.filter((r) => categories.has(r.category));
  if (!widen.length || !embeddings?.vectors || !Object.keys(embeddings.vectors).length) return null;
  const embedFn = opts.embedFn || (async (text) => nimEmbed(EMBED_MODEL, text));
  let articleVec;
  try {
    const res = await embedFn(storyText(article));
    if (res?.model && embeddings.model && res.model !== embeddings.model) return null;
    articleVec = res?.vectors?.[0] || res?.vector || null;
    if (!Array.isArray(articleVec)) return null;
  } catch { return null; }
  const scored = widen
    .map((r) => ({ r, score: cosine(articleVec, embeddings.vectors[r.id]) }))
    .filter((x) => x.score >= 0.70)
    .sort((a, b) => b.score - a.score || (a.r.usage?.count || 0) - (b.r.usage?.count || 0));
  return scored.length ? { record: scored[0].r, confidence: scored[0].score, via: 'embedding_category' } : null;
}

function runCatalogueIngest({ file, category, subject, descriptor, requestId, repoRoot = REPO_ROOT, timeoutMs = 240000 }) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [
      join(repoRoot, 'agent', 'images', 'catalogue.mjs'), 'ingest',
      '--file', file, '--category', category, '--subject', subject,
      '--descriptor', descriptor, '--request-id', requestId,
      '--generator', FLUX_MODEL,
    ], { cwd: repoRoot, env: process.env, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '', stderr = '', settled = false;
    const timer = setTimeout(() => { if (!settled) { settled = true; try { child.kill(); } catch {} resolve({ ok: false, reason: 'ingest_timeout' }); } }, timeoutMs);
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    child.on('error', () => { if (!settled) { settled = true; clearTimeout(timer); resolve({ ok: false, reason: 'ingest_spawn_error' }); } });
    child.on('close', () => {
      if (settled) return;
      settled = true; clearTimeout(timer);
      const m = stdout.match(/OK id=([a-z0-9-]+)/i);
      if (m) return resolve({ ok: true, id: m[1], stdout, stderr });
      const last = stderr.trim().split(/\r?\n/).filter(Boolean).pop() || 'ingest_failed';
      resolve({ ok: false, reason: last.slice(0, 240), stdout, stderr });
    });
  });
}

/**
 * Full Stage 3b selector for one article. Never blocks publish: any generation failure returns typographic_header.
 */
export async function selectImageForArticle(article, opts = {}) {
  const paths = { ...PATHS, ...(opts.paths || {}) };
  if (article?.image_sensitive === true) return typographicHeader('image_sensitive');

  // Politician/celebrity stories: generic bobblehead figurine hero (no real-person likeness),
  // story-suited background, FLUX-generated, headline typeset, WebP. Falls through on failure.
  if (article?.category_slug && isPublicFigureStory(article)) {
    const bh = await (opts.bobbleheadFn || createBobbleheadHero)(article, { ...opts, paths }).catch(() => null);
    if (bh) return { mode: 'bobblehead_hero', via: 'nvidia_flux_bobblehead+typeset', ai_generated: true, hero_image: bh };
  }

  // D-023/D-024: news full posts get a realistic photo with the headline on a white gradient; opinion/editorial get the surreal illustration with the headline on a cloud + aurora rim.
  // Drafts from generate/run.mjs carry category_slug; self-test fixtures omit it on purpose and stay on the catalogue path.
  if (article?.category_slug) {
    const opinion = article.category_slug === 'opinion';
    const nh = await (opts.newsHeroFn || (opinion ? createOpinionHero : createNewsHero))(article, { ...opts, paths });
    if (nh) return { mode: opinion ? 'opinion_hero' : 'news_hero', via: 'nvidia_flux+typeset', ai_generated: true, hero_image: nh };
  }

  const hit = await selectCatalogueCandidate(article, opts);
  if (hit) {
    return {
      mode: 'catalogue', via: hit.via, confidence: hit.confidence, ai_generated: true,
      hero_image: recordToHero(hit.record), record: hit.record,
    };
  }

  const taxonomy = opts.taxonomy || loadTaxonomy();
  const chosen = pickTaxonomySubject(article, taxonomy);
  if (!chosen) return typographicHeader('no_taxonomy_subject');

  const prompt = buildOnDemandPrompt(article, chosen.key);
  const promptSha = sha256(prompt);
  const requestId = `ondemand-${promptSha.slice(0, 16)}`;
  const descriptor = `ondemand-${promptSha.slice(0, 8)}`;
  const cache = loadJson(paths.promptCache, { entries: {} });
  const cached = cache.entries?.[promptSha];
  if (cached?.status === 'rejected') return typographicHeader(`cached_rejection:${cached.reason || 'qa'}`);
  if (cached?.status === 'accepted') {
    const cat = loadJson(paths.catalogue, { images: [] });
    const rec = (cat.images || []).find((r) => r.id === cached.imageId && r.status === 'active');
    if (rec) return { mode: 'catalogue', via: 'prompt_cache', confidence: 1, ai_generated: true, hero_image: recordToHero(rec), record: rec };
  }

  const gen = await (opts.generateImage || generateFluxImage)({
    prompt, width: FLUX_WIDTH, height: FLUX_HEIGHT, ...(opts.generateOpts || {}),
  });
  if (!gen?.ok || !gen.buffer) {
    return { ...typographicHeader(`generation_unavailable:${gen?.reason || 'unknown'}`), prompt_sha256: promptSha, taxonomy_subject: chosen.key };
  }

  const inboxDir = join(paths.inbox, 'images', chosen.category, chosen.subject);
  mkdirSync(inboxDir, { recursive: true });
  const file = join(inboxDir, requestId + '.jpg');
  writeFileSync(file, gen.buffer);

  const ingest = await (opts.ingestFn || runCatalogueIngest)({ file, category: chosen.category, subject: chosen.subject, descriptor, requestId });
  let record = null;
  if (ingest?.ok) {
    const cat = loadJson(paths.catalogue, { images: [] });
    record = (cat.images || []).find((r) => r.id === ingest.id || r.generator_prompt_id === requestId);
  }
  if (!record) {
    cache.entries = cache.entries || {};
    cache.entries[promptSha] = { status: 'rejected', reason: ingest?.reason || 'qa_rejected', subject: chosen.key, at: new Date().toISOString() };
    saveJson(paths.promptCache, cache);
    return { ...typographicHeader(`qa_rejected:${(ingest?.reason || 'qa').slice(0, 120)}`), prompt_sha256: promptSha, taxonomy_subject: chosen.key };
  }

  cache.entries = cache.entries || {};
  cache.entries[promptSha] = { status: 'accepted', imageId: record.id, subject: chosen.key, at: new Date().toISOString() };
  saveJson(paths.promptCache, cache);

  let r2 = { ok: false, skipped: true, reason: 'upload_disabled' };
  if (opts.uploadToR2 !== false) {
    r2 = await (opts.uploadFn || uploadCatalogueRecordMedia)(record).catch((e) => ({ ok: false, reason: String(e.message || e), uploaded: [] }));
  }
  return { mode: 'generated', via: 'nvidia_flux', ai_generated: true, hero_image: recordToHero(record), record, prompt_sha256: promptSha, taxonomy_subject: chosen.key, r2 };
}

// ---------- self-test (mocked providers; no network, no catalogue mutation) ----------
async function selfTest() {
  const assert = (cond, msg) => { if (!cond) throw new Error('SELFTEST FAIL: ' + msg); };
  const tmp = join(tmpdir(), 'saralhelp-on-demand-test-' + process.pid + '-' + Date.now());
  mkdirSync(tmp, { recursive: true });
  try {
    // 1) request validation
    const { validateFluxRequest } = await import('./nvidia-flux.mjs');
    assert(validateFluxRequest({ prompt: 'x', width: 1280, height: 720 }).ok, 'valid 1280x720');
    assert(!validateFluxRequest({ prompt: 'x'.repeat(2001) }).ok, 'prompt >2000 rejected');
    assert(!validateFluxRequest({ prompt: 'x', width: 1281 }).ok, 'non-multiple-of-16 rejected');
    assert(!validateFluxRequest({ prompt: 'x', width: 1600, height: 900 }).ok, 'area >1062400 rejected');

    // 2) key rotation + cooldown persistence (injected dummy keys only)
    const statePath = join(tmp, 'keys.json');
    let calls = 0; const seenAuth = [];
    // minimal JPEG envelope padded past the 20KB placeholder-blank-frame rejection in nvidia-flux.mjs
    const fakeJpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]), Buffer.alloc(20000, 1)]);
    const dummyKeys = [1, 2, 3, 4, 5, 6].map((n) => ({ n, key: 'test-key-' + n }));
    const fetchMock = async (url, init) => {
      calls++; seenAuth.push(init.headers.authorization);
      if (calls === 1) return new Response('too many', { status: 429, headers: { 'retry-after': '2' } });
      return new Response(JSON.stringify({ artifacts: [{ base64: fakeJpeg.toString('base64') }] }), { status: 200 });
    };
    const fixedNow = 1000000;
    const gen = await generateFluxImage({ prompt: 'a test prompt', keys: dummyKeys, statePath, fetchImpl: fetchMock, now: () => fixedNow, rng: () => 0.5 });
    assert(gen.ok && gen.keyIndex === 2 && gen.attempts === 2, 'rotation: key1 429 -> key2 success');
    assert(seenAuth[0] !== seenAuth[1], 'different keys used');
    const st = JSON.parse(readFileSync(statePath, 'utf8'));
    assert(st.keys['1']?.cooldown_until && Date.parse(st.keys['1'].cooldown_until) === fixedNow + 2000, 'Retry-After cooldown persisted');
    assert(!JSON.stringify(st).includes('test-key-'), 'state file has no key values');
    assert(st.next === 3, 'round-robin pointer advanced');

    // 3) all keys cooling -> fail soft
    const state2 = join(tmp, 'keys2.json');
    const gen2 = await generateFluxImage({
      prompt: 'p', keys: dummyKeys, statePath: state2, now: () => fixedNow, rng: () => 0.5,
      fetchImpl: async () => new Response('busy', { status: 503 }),
    });
    assert(!gen2.ok && gen2.attempts === 6, 'all six keys tried then fail soft');
    const st2 = JSON.parse(readFileSync(state2, 'utf8'));
    assert(Object.keys(st2.keys).length === 6, 'all six cooldowns persisted');

    // 4) prompt builder requirements
    const p = buildOnDemandPrompt({ title: 'GST rule change', tags: ['gst'], image_alt_hint: 'tax paperwork on a desk', image_subjects: ['tax-personal-finance/gst-invoice-desk'] }, 'tax-personal-finance/gst-invoice-desk');
    assert(p.length <= 2000, 'prompt <= 2000 chars');
    for (const term of ['no legible text', 'no numbers', 'no logos', 'no flags', 'no national emblem or seals', 'no real person', 'no recognisable people', 'no neon', 'no purple or magenta tint', 'no gradients', '16:9']) assert(p.toLowerCase().includes(term.toLowerCase()), 'prompt contains ' + term);

    // 5) selector fixtures
    const catPath = join(tmp, 'catalogue.json');
    const paths = {
      catalogue: catPath,
      embeddings: join(tmp, 'embeddings.json'),
      promptCache: join(tmp, 'cache.json'),
      usage: join(tmp, 'usage.json'),
      inbox: join(tmp, 'inbox'),
    };
    const seedRecord = {
      id: 'law--court-gavel--wooden-desk-warm-light--001', category: 'law', subject: 'court-gavel', status: 'active',
      title: 'Wooden gavel', alt: 'Wooden gavel on a desk', caption_default: 'Illustration (AI-generated)',
      files: { hero: '/media/catalogue/law/court-gavel/x--hero.webp', thumb: '/media/catalogue/law/court-gavel/x--thumb.webp', og: '/media/catalogue/law/court-gavel/x--og.jpg' },
      dimensions: { hero: [1600, 900] }, usage: { count: 0, last_used: null }, not_for: ['communal'],
    };
    saveJson(catPath, { images: [seedRecord] });
    saveJson(paths.embeddings, { model: EMBED_MODEL, dims: 2, vectors: { [seedRecord.id]: [1, 0] } });

    const sensitive = await selectImageForArticle({ title: 'Riot story', image_sensitive: true, image_subjects: ['law/court-gavel'] }, { paths, generateImage: async () => { throw new Error('must not generate'); } });
    assert(sensitive.mode === 'typographic_header' && sensitive.reason === 'image_sensitive', 'sensitive -> header, no generation');

    const hit = await selectImageForArticle({ title: 'Gavel order', category: 'law', image_subjects: ['law/court-gavel'], tags: ['court'] }, { paths });
    assert(hit.mode === 'catalogue' && hit.record.id === seedRecord.id && hit.hero_image.caption === 'Illustration (AI-generated)', 'catalogue hit first');

    // generation + cache
    let genCalls = 0;
    const mockGenerate = async () => { genCalls++; return { ok: true, buffer: fakeJpeg }; };
    const mockIngest = async ({ category, subject, descriptor }) => {
      const cat = JSON.parse(readFileSync(catPath, 'utf8'));
      const id = `${category}--${subject}--${descriptor}--001`;
      cat.images.push({ id, category, subject, status: 'active', alt: 'Tax desk generic', caption_default: 'Illustration (AI-generated)', files: { hero: `/media/catalogue/${category}/${subject}/${id}--hero.webp`, thumb: `/media/catalogue/${category}/${subject}/${id}--thumb.webp`, og: `/media/catalogue/${category}/${subject}/${id}--og.jpg` }, dimensions: { hero: [1600, 900] }, usage: { count: 0 } });
      writeFileSync(catPath, JSON.stringify(cat));
      return { ok: true, id };
    };
    const article = { title: 'New GST invoice rule', slug: 'new-gst-invoice-rule', category: 'tax-personal-finance', image_subjects: ['tax-personal-finance/gst-invoice-desk'], image_alt_hint: 'invoice form and pen on a tidy desk', tags: ['gst', 'invoice'] };
    const g1 = await selectImageForArticle(article, { paths, generateImage: mockGenerate, ingestFn: mockIngest, uploadToR2: false });
    assert(g1.mode === 'generated' && g1.ai_generated && g1.hero_image.caption === 'Illustration (AI-generated)', 'on-demand generation path');
    const g2 = await selectImageForArticle(article, { paths, generateImage: mockGenerate, ingestFn: mockIngest, uploadToR2: false });
    assert(g2.mode === 'catalogue' && genCalls === 1, 'same subject+entities reuse (no regenerate)');
    assert(g2.record?.id === g1.record?.id || g2.via === 'prompt_cache', 'reuses generated record/cache');

    // rejection cache -> header
    const rejectArticle = { title: 'Another story', slug: 'another-story', category: 'tax-personal-finance', image_subjects: ['tax-personal-finance/household-budget-notebook'], image_alt_hint: 'notebook and calculator' };
    let rejCalls = 0;
    const r1 = await selectImageForArticle(rejectArticle, { paths, generateImage: async () => { rejCalls++; return { ok: true, buffer: fakeJpeg }; }, ingestFn: async () => ({ ok: false, reason: 'qa: contains_text_or_logo' }), uploadToR2: false });
    assert(r1.mode === 'typographic_header' && /qa_rejected/.test(r1.reason), 'QA reject -> typographic header');
    const r2 = await selectImageForArticle(rejectArticle, { paths, generateImage: async () => { rejCalls++; return { ok: true, buffer: fakeJpeg }; }, ingestFn: async () => ({ ok: true, id: 'nope' }), uploadToR2: false });
    assert(r2.mode === 'typographic_header' && /cached_rejection/.test(r2.reason) && rejCalls === 1, 'rejected prompt cached (no regenerate)');

    // all keys cooling -> header (without throwing)
    const gFail = await selectImageForArticle({ title: 'Third story', slug: 'third-story', category: 'law', image_subjects: ['law/scales-of-justice'] }, { paths, generateImage: async () => ({ ok: false, reason: 'all_keys_cooling' }), uploadToR2: false });
    assert(gFail.mode === 'typographic_header' && /generation_unavailable/.test(gFail.reason), 'generation unavailable -> typographic header');

    console.log('SELFTEST PASS: 7 checks (limits, rotation/cooldown, fail-soft, prompt, selector/cache, rejection cache, fallback)');
  } finally {
    try { rmSync(tmp, { recursive: true, force: true }); } catch {}
  }
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--self-test')) { await selfTest(); return; }
  const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
  let article = null;
  const articleFile = arg('--article');
  const jsonArg = arg('--json');
  if (articleFile) article = JSON.parse(readFileSync(articleFile, 'utf8').replace(/^\uFEFF/, ''));
  else if (jsonArg) article = JSON.parse(jsonArg);
  else { console.error('usage: node agent/images/on-demand.mjs --self-test | --article <article.json> | --json <article-json>'); process.exit(2); }
  const res = await selectImageForArticle(article, { uploadToR2: !args.includes('--no-r2') });
  console.log(JSON.stringify(res, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error(String(e?.stack || e)); process.exit(1); });
}
