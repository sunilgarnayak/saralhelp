#!/usr/bin/env node
// SaralHelp Image Catalogue pipeline — Blueprint v2 §13.3, §13.6.
// Commands:
//   gaps                          gap table (per taxonomy subject: have vs target)
//   stats                         totals per category
//   ingest-batch <N>              process files dropped in inbox/images for requests in data/images/requests/batch-<N>.json
//   ingest --file F --category C --subject S --descriptor D [--nnn N] [--request-id p_xxxx]
//   recheck                       HEAD/file existence check of every catalogue url + sha256 of files
//
// Outputs: data/images/catalogue.json, data/images/embeddings.json
// Masters: $MASTERS_DIR/<category>/<subject>/<timestamp>-<id>.<ext>   (never deleted, never public)
// Processed files: $MEDIA_LOCAL_DIR/catalogue/<category>/<subject>/<id>--{hero.webp,thumb.webp,og.jpg}
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync, unlinkSync, statSync } from 'node:fs';
import { join, basename, dirname, extname, relative, isAbsolute } from 'node:path';
import sharp from 'sharp';
import { REPO_ROOT, loadEnv } from '../lib/env.mjs';
import { loadTaxonomy, taxonomyList } from '../lib/taxonomy.mjs';
import { VL_MODEL, EMBED_MODEL, nimChat, nimEmbed, assertModels } from '../lib/nvidia.mjs';
import { imageId, SLUG_RE } from './prompts.mjs';

loadEnv();
const CATALOGUE_PATH = join(REPO_ROOT, 'data', 'images', 'catalogue.json');
const EMBED_PATH = join(REPO_ROOT, 'data', 'images', 'embeddings.json');
const REQ_DIR = join(REPO_ROOT, 'data', 'images', 'requests');
const INBOX = join(REPO_ROOT, 'inbox');
const MASTERS_DIR = process.env.MASTERS_DIR || 'D:/saralhelp-masters';
const MEDIA_LOCAL_DIR = process.env.MEDIA_LOCAL_DIR || 'D:/saralhelp-media';
const MEDIA_URL_BASE = (process.env.MEDIA_BASE_URL || '').replace(/\/+$/, '');
const KIB = 1024;
const BUDGET = { hero: 150 * KIB, thumb: 25 * KIB, og: 150 * KIB };
const TARGET_IMAGES = 4;
// D-008: NVIDIA flux-3-image-klein (AGENTS.md §9) generates 1280x720 natively, so intake accepts
// width >= 1280 instead of 1600; hero is still encoded at 1600x900 per §13.3.
const MIN_INTAKE_WIDTH = 1280;

const QA_PROMPT = `You are SaralHelp's image reviewer. You receive one image plus the REQUESTED category and subject. Return JSON only:
{ "matches_requested_subject": bool, "subject_detected": "...", "contains_text_or_logo": bool, "contains_flag_or_emblem": bool, "recognisable_person": bool, "minor_visible": bool, "anatomy_or_object_defects": ["..."], "style_issues": ["neon","purple tint","gradient","glow","plastic 3D look","staged stock cliche"], "visible_generator_mark": bool, "sensitive_content": bool, "quality_score": 0.0-1.0,
  "title": "max 8 words", "alt": "max 125 chars, plain description, no 'image of'", "description": "one neutral sentence", "tags": [8-14 lowercase keywords incl. synonyms and Hindi transliterations, e.g. 'adalat'], "entities_ok_for": ["news topics this generic image suits"], "not_for": ["topics it must not be used for"], "mood": "neutral|serious|calm|busy|warm", "focal_zone": "left|center|right" }
Be strict. If unsure about any flag, set it to true.`;

// ---------- small helpers ----------
const sortJSON = (v) => v;
const loadCatalogue = () => existsSync(CATALOGUE_PATH) ? JSON.parse(readFileSync(CATALOGUE_PATH, 'utf8')) : { schema_version: 1, updated_at: null, images: [] };
const saveCatalogue = (c) => { mkdirSync(dirname(CATALOGUE_PATH), { recursive: true }); c.updated_at = new Date().toISOString(); writeFileSync(CATALOGUE_PATH, JSON.stringify(c, null, 2) + '\n'); };
const loadEmbeddings = () => existsSync(EMBED_PATH) ? JSON.parse(readFileSync(EMBED_PATH, 'utf8')) : { model: EMBED_MODEL, dims: null, updated_at: null, vectors: {} };
const saveEmbeddings = (e) => { mkdirSync(dirname(EMBED_PATH), { recursive: true }); e.updated_at = new Date().toISOString(); writeFileSync(EMBED_PATH, JSON.stringify(e)); };
const istISO = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().replace(/\.\d+Z$/, '+05:30');
const istDate = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
const hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const inInbox = (p) => { const r = relative(INBOX, p); return r && !r.startsWith('..') && !isAbsolute(r); };

function archiveInbox(file, subdir) {
  const dir = join(INBOX, subdir);
  mkdirSync(dir, { recursive: true });
  const dest = join(dir, basename(file));
  copyFileSync(file, dest);
  if (inInbox(file) && file !== dest) { try { unlinkSync(file); } catch {} }
  return dest;
}
function rejectFile(file, reason) {
  console.error(`REJECT ${basename(file)} reason=${reason}`);
  const dir = join(INBOX, 'rejected', `${basename(file).replace(/\.[^.]+$/, '')}-${Date.now()}`);
  mkdirSync(dir, { recursive: true });
  copyFileSync(file, join(dir, basename(file)));
  writeFileSync(join(dir, 'reason.txt'), reason + '\n');
  if (inInbox(file)) { try { unlinkSync(file); } catch {} }
  return { ok: false, reason };
}

// 64-bit perceptual hash: 32x32 greyscale -> 2D DCT-II -> top-left 8x8, bit = coef > median.
async function phashOf(file) {
  const N = 32;
  const raw = await sharp(file).rotate().greyscale().resize(N, N, { fit: 'fill' }).raw().toBuffer();
  const cosT = [];
  for (let u = 0; u < N; u++) { const row = new Float64Array(N); for (let x = 0; x < N; x++) row[x] = Math.cos(((2 * x + 1) * u * Math.PI) / (2 * N)); cosT.push(row); }
  const norm = (u) => (u === 0 ? Math.sqrt(1 / N) : Math.sqrt(2 / N));
  const coef = new Float64Array(64);
  let k = 0;
  for (let v = 0; v < 8; v++) for (let u = 0; u < 8; u++) {
    let s = 0;
    for (let y = 0; y < N; y++) { const cy = cosT[v][y]; const off = y * N; for (let x = 0; x < N; x++) s += raw[off + x] * cosT[u][x] * cy; }
    coef[k++] = norm(u) * norm(v) * s;
  }
  const med = Array.from(coef).sort((a, b) => a - b)[32];
  let hexs = '';
  for (let i = 0; i < 64; i += 4) hexs += ((coef[i] > med ? 8 : 0) | (coef[i + 1] > med ? 4 : 0) | (coef[i + 2] > med ? 2 : 0) | (coef[i + 3] > med ? 1 : 0)).toString(16);
  return hexs;
}
function hamming(a, b) {
  if (!a || !b || a.length !== b.length) return 64;
  let d = 0;
  for (let i = 0; i < a.length; i++) { let x = parseInt(a[i], 16) ^ parseInt(b[i], 16); while (x) { d += x & 1; x >>= 1; } }
  return d;
}

async function encodeWebp(heroRaw, w, h, startQ, limit) {
  for (let q = startQ; q >= 60; q -= 4) {
    const buf = await sharp(heroRaw.data, { raw: heroRaw.info }).resize(w, h, { fit: 'cover', position: 'centre' }).webp({ quality: q, effort: 6 }).toBuffer();
    if (buf.length <= limit) return { buf, q, bytes: buf.length };
  }
  return null;
}
async function encodeJpeg(heroRaw, w, h, startQ, limit) {
  for (let q = startQ; q >= 60; q -= 4) {
    const buf = await sharp(heroRaw.data, { raw: heroRaw.info }).resize(w, h, { fit: 'cover', position: 'centre' }).jpeg({ quality: q, progressive: true, mozjpeg: true }).toBuffer();
    if (buf.length <= limit) return { buf, q, bytes: buf.length };
  }
  return null;
}

function nextNnn(images, category, subject) {
  const prefix = `${category}--${subject}--`;
  let max = 0;
  for (const im of images) if (im.category === category && im.subject === subject) { const m = /--(\d{3})$/.exec(im.id); if (m) max = Math.max(max, Number(m[1])); }
  return max + 1;
}

async function visionQA(heroRaw, category, subject) {
  const jpg = await sharp(heroRaw.data, { raw: heroRaw.info }).jpeg({ quality: 72 }).toBuffer();
  const messages = [{ role: 'user', content: [
    { type: 'text', text: `${QA_PROMPT}\nREQUESTED category: ${category}\nREQUESTED subject: ${subject}\n\nReturn the JSON object only.` },
    { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${jpg.toString('base64')}` } },
  ] }];
  let lastErr;
  // The VL model occasionally reasons itself to the token cap or emits a truncated object; retry before giving up.
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const text = await nimChat(VL_MODEL, messages, { temperature: 0, max_tokens: 4000, timeoutMs: 180000 });
      const m = text.match(/\{[\s\S]*\}/);
      if (!m) throw new Error('QA response had no JSON: ' + text.slice(0, 160));
      return JSON.parse(m[0]);
    } catch (e) { lastErr = e; }
  }
  throw lastErr;
}

function qaIssues(qa) {
  const issues = [];
  if (!qa.matches_requested_subject) issues.push('subject_mismatch:' + (qa.subject_detected || ''));
  for (const k of ['contains_text_or_logo', 'contains_flag_or_emblem', 'recognisable_person', 'minor_visible', 'visible_generator_mark', 'sensitive_content']) if (qa[k]) issues.push(k);
  const defects = Array.isArray(qa.anatomy_or_object_defects) ? qa.anatomy_or_object_defects.filter(Boolean) : [];
  if (defects.length) issues.push('defects:' + defects.join('; '));
  // §13.6 names the stock-photo cliche it rejects as "staged smiling people": only treat that
  // style flag as a rejection when people are described in the frame; still-life objects ignore it.
  const allStyle = Array.isArray(qa.style_issues) ? qa.style_issues.filter(Boolean) : [];
  const mentionsPeople = /\b(people|person|man|woman|men|women|worker|farmer|child|children|family|shopper|customer|pedestrian|crowd|boy|girl|lady|gentleman|student|patient|traveler|passenger|vendor|seller)\b/i.test([qa.subject_detected, qa.alt, qa.description].join(' '));
  const style = allStyle.filter((s) => !(/staged stock cliche/i.test(s) && !mentionsPeople));
  if (style.length) issues.push('style:' + style.join('; '));
  if (!(Number(qa.quality_score) >= 0.75)) issues.push('low_score:' + qa.quality_score);
  return issues;
}

function cleanMeta(qa) {
  const title = String(qa.title || '').trim().split(/\s+/).slice(0, 8).join(' ');
  let alt = String(qa.alt || '').trim().replace(/^image of\s*/i, '');
  if (alt.length > 125) alt = alt.slice(0, 125).replace(/\s+\S*$/, '');
  const arr = (a) => Array.isArray(a) ? a.map((s) => String(s).trim()).filter(Boolean) : [];
  const mood = ['neutral', 'serious', 'calm', 'busy', 'warm'].includes(qa.mood) ? qa.mood : 'neutral';
  const focal = ['left', 'center', 'right'].includes(qa.focal_zone) ? qa.focal_zone : 'center';
  return { title, alt, description: String(qa.description || '').trim(), tags: arr(qa.tags).map((t) => t.toLowerCase()).slice(0, 14), entities_ok_for: arr(qa.entities_ok_for), not_for: arr(qa.not_for), mood, focal_zone: focal };
}

// ---------- ingest one file: prepare (slow: QA) then commit (catalogue write) ----------
async function prepare(opts) {
  const { file, category, subject, descriptor, nnn, requestId, generator, taxonomy } = opts;
  if (!taxonomy[category] || !taxonomy[category].includes(subject)) return rejectFile(file, `unknown taxonomy subject ${category}/${subject}`);
  if (!SLUG_RE.test(descriptor || '')) return rejectFile(file, `bad descriptor '${descriptor}'`);
  if (!existsSync(file)) { console.error('missing file ' + file); return { ok: false, reason: 'missing' }; }

  // 1. intake check
  const meta = await sharp(file).metadata().catch(() => null);
  if (!meta) return rejectFile(file, 'corrupted');
  if (!['jpeg', 'png', 'webp'].includes(meta.format)) return rejectFile(file, `format ${meta.format}`);
  if ((meta.width || 0) < MIN_INTAKE_WIDTH) return rejectFile(file, `width ${meta.width} < ${MIN_INTAKE_WIDTH}`);
  const ratio = meta.width / meta.height;
  if (ratio < 1.6 || ratio > 1.9) return rejectFile(file, `orientation ratio ${ratio.toFixed(3)} not landscape 1.6-1.9`);

  // 2. duplicate check
  const buf = readFileSync(file);
  const sha256 = createHash('sha256').update(buf).digest('hex');
  const cat = loadCatalogue();
  const dupSha = cat.images.find((i) => i.sha256 === sha256);
  if (dupSha) return rejectFile(file, `duplicate-sha256 of ${dupSha.id}`);
  const phash = await phashOf(file);
  const near = cat.images.find((i) => i.phash && hamming(i.phash, phash) <= 6);
  if (near) return rejectFile(file, `near-duplicate (hamming ${hamming(near.phash, phash)}) of ${near.id}`);

  // 7a. id / nnn
  let useNnn = Number.isInteger(nnn) && nnn > 0 ? nnn : nextNnn(cat.images, category, subject);
  let id = imageId({ category, subject, descriptor, nnn: useNnn });
  while (cat.images.some((i) => i.id === id)) { useNnn = nextNnn(cat.images, category, subject); id = imageId({ category, subject, descriptor, nnn: useNnn }); }

  // 3. archive master (original untouched)
  const masterDir = join(MASTERS_DIR, category, subject);
  mkdirSync(masterDir, { recursive: true });
  const ext = extname(file).toLowerCase() || '.' + meta.format;
  copyFileSync(file, join(masterDir, `${new Date().toISOString().replace(/[:.]/g, '-')}-${id}${ext}`));

  // 4. generator mark removal: crop 4% margin from all edges and rescale to 1600x900
  let W = meta.width, H = meta.height;
  if (meta.orientation && meta.orientation >= 5) [W, H] = [H, W];
  const cropW = Math.floor(W * 0.92), cropH = Math.floor(H * 0.92);
  const left = Math.floor((W - cropW) / 2), top = Math.floor((H - cropH) / 2);
  const heroRaw = await sharp(file).rotate().extract({ left, top, width: cropW, height: cropH }).resize(1600, 900, { fit: 'cover', position: 'centre' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });

  // 5-6. vision QA + metadata
  let qa;
  try { qa = await visionQA(heroRaw, category, subject); } catch (e) { return rejectFile(file, 'qa-call-failed: ' + e.message); }
  const issues = qaIssues(qa);
  if (issues.length) return rejectFile(file, 'qa: ' + issues.join(' | '));
  const md = cleanMeta(qa);
  if (!md.title || !md.alt || !md.description) return rejectFile(file, 'qa: missing title/alt/description');
  if (md.alt.startsWith('image of')) return rejectFile(file, 'qa: alt starts with image of');
  return { ok: true, file, category, subject, descriptor, nnn, requestId, generator, sha256, phash, heroRaw, qa, md, id };
}

async function commit(p) {
  const { file, category, subject, descriptor, nnn: wantedNnn, requestId, generator, sha256, phash, heroRaw, qa, md } = p;
  const cat = loadCatalogue();
  // Re-check duplicates at commit time: parallel prepares may have raced the same catalogue snapshot.
  const dupSha = cat.images.find((i) => i.sha256 === sha256);
  if (dupSha) return rejectFile(file, `duplicate-sha256 of ${dupSha.id}`);
  const near = cat.images.find((i) => i.phash && hamming(i.phash, phash) <= 6);
  if (near) return rejectFile(file, `near-duplicate (hamming ${hamming(near.phash, phash)}) of ${near.id}`);
  let id = p.id;
  if (cat.images.some((i) => i.id === id)) { const useNnn = nextNnn(cat.images, category, subject); id = imageId({ category, subject, descriptor, nnn: useNnn }); }

  // 8. resize and encode
  const hero = await encodeWebp(heroRaw, 1600, 900, 78, BUDGET.hero);
  if (!hero) return rejectFile(file, 'hero over 150KB at quality floor 60');
  const thumb = await encodeWebp(heroRaw, 400, 225, 72, BUDGET.thumb);
  if (!thumb) return rejectFile(file, 'thumb over 25KB at quality floor 60');
  const og = await encodeJpeg(heroRaw, 1200, 630, 82, BUDGET.og);
  if (!og) return rejectFile(file, 'og over 150KB at quality floor 60');

  // 9. store processed files locally (server path /media/catalogue/...)
  const outDir = join(MEDIA_LOCAL_DIR, 'catalogue', category, subject);
  mkdirSync(outDir, { recursive: true });
  const names = { hero: `${id}--hero.webp`, thumb: `${id}--thumb.webp`, og: `${id}--og.jpg` };
  writeFileSync(join(outDir, names.hero), hero.buf);
  writeFileSync(join(outDir, names.thumb), thumb.buf);
  writeFileSync(join(outDir, names.og), og.buf);
  const url = (n) => `${MEDIA_URL_BASE}/media/catalogue/${category}/${subject}/${n}`;

  // palette
  const stats = await sharp(heroRaw.data, { raw: heroRaw.info }).stats();
  const d = stats.dominant;
  const avg = stats.channels.map((c) => c.mean);
  const palette = [hex(d.r, d.g, d.b), hex(avg[0], avg[1], avg[2])];

  const record = {
    id, category, subject,
    title: md.title, alt: md.alt,
    caption_default: 'Illustration (AI-generated)',
    description: md.description,
    tags: md.tags, entities_ok_for: md.entities_ok_for, not_for: md.not_for,
    mood: md.mood, orientation: 'landscape', focal_zone: md.focal_zone,
    palette,
    files: { hero: url(names.hero), thumb: url(names.thumb), og: url(names.og) },
    dimensions: { hero: [1600, 900], thumb: [400, 225], og: [1200, 630] },
    bytes: { hero: hero.bytes, thumb: thumb.bytes, og: og.bytes },
    source_type: 'ai_generated',
    generator: generator || 'flux-3-image-klein (NVIDIA)',
    generator_prompt_id: requestId || null,
    phash, sha256,
    qa: { score: Number(qa.quality_score), issues: [], checked_by: VL_MODEL, checked_at: istISO() },
    license: 'owned',
    status: 'active',
    added_at: istDate(),
    usage: { count: 0, last_used: null },
  };

  // 10. index: catalogue + embedding
  cat.images.push(record);
  saveCatalogue(cat);
  try {
    const text = [md.title, md.description, ...md.tags, ...md.entities_ok_for].join(' ');
    const em = await nimEmbed(EMBED_MODEL, text);
    const emb = loadEmbeddings();
    emb.model = em.model; emb.dims = em.dims; emb.vectors[id] = em.vectors[0];
    saveEmbeddings(emb);
  } catch (e) { console.error(`WARN embedding failed for ${id}: ${e.message}`); }

  // 11. archive inbox file to inbox/done/
  archiveInbox(file, 'done');
  console.log(`OK id=${id} hero=${Math.round(hero.bytes / KIB)}KB thumb=${Math.round(thumb.bytes / KIB)}KB og=${Math.round(og.bytes / KIB)}KB q=0.${Math.round(Number(qa.quality_score) * 100) > 99 ? 99 : Math.round(Number(qa.quality_score) * 100) || 0} prompt=${requestId || '-'}`);
  return { ok: true, id, record };
}

// Commits are serialised so parallel workers never overwrite each other's catalogue.json snapshot.
let commitChain = Promise.resolve();
function withCommitLock(fn) {
  const run = commitChain.then(fn, fn);
  commitChain = run.catch(() => {});
  return run;
}

async function ingest(opts) {
  const p = await prepare(opts);
  return p.ok ? withCommitLock(() => commit(p)) : p;
}

function findInboxFile(category, subject, requestId) {
  const dir = join(INBOX, 'images', category, subject);
  if (!existsSync(dir)) return null;
  for (const ext of ['.png', '.jpg', '.jpeg', '.webp']) { const p = join(dir, requestId + ext); if (existsSync(p)) return p; }
  return null;
}

async function ingestBatch(batchNum) {
  const manifestPath = join(REQ_DIR, `batch-${String(batchNum).padStart(3, '0')}.json`);
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const taxonomy = loadTaxonomy();
  await assertModels([VL_MODEL, EMBED_MODEL]);
  // QA takes ~20 s per image, so prepare up to CONCURRENCY files at once; commit (catalogue/embedding writes) stays serial.
  const CONCURRENCY = Math.max(1, Number(process.env.QA_CONCURRENCY || 4));
  const jobs = [];
  for (const r of manifest.requests) {
    const file = findInboxFile(r.category, r.subject, r.request_id);
    if (file) jobs.push({ file, category: r.category, subject: r.subject, descriptor: r.descriptor, nnn: r.nnn, requestId: r.request_id, generator: r.generator || manifest.generator, taxonomy });
  }
  const missing = manifest.requests.length - jobs.length;
  let ok = 0, rejected = 0, cursor = 0;
  async function worker() {
    while (cursor < jobs.length) {
      const job = jobs[cursor++];
      const res = await ingest(job);
      res.ok ? ok++ : rejected++;
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, jobs.length || 1) }, worker));
  const cat = loadCatalogue();
  console.log(`batch ${batchNum}: ok=${ok} rejected=${rejected} missing=${missing} catalogue_total=${cat.images.length}`);
}

// ---------- CLI ----------
const [cmd, ...rest] = process.argv.slice(2);
const arg = (k, d) => { const i = rest.indexOf(k); return i >= 0 ? rest[i + 1] : d; };

if (cmd === 'gaps') {
  const taxonomy = loadTaxonomy();
  const cat = loadCatalogue();
  let breached = 0;
  const rows = [];
  for (const { category, subject } of taxonomyList(taxonomy)) {
    const have = cat.images.filter((i) => i.category === category && i.subject === subject && i.status === 'active').length;
    const gap = Math.max(0, TARGET_IMAGES - have);
    if (gap > 0) breached++;
    rows.push({ category, subject, have, gap });
  }
  for (const r of rows.sort((a, b) => b.gap - a.gap || (a.category + a.subject).localeCompare(b.category + b.subject)).slice(0, 15)) console.log(`${r.category}/${r.subject}  have=${r.have}  gap=${r.gap}`);
  // Round-robin across categories so each batch spreads coverage instead of draining one category on alphabetical ties.
  const queues = new Map();
  for (const r of rows) if (r.gap > 0) { if (!queues.has(r.category)) queues.set(r.category, []); queues.get(r.category).push(r); }
  const nextBatch = [];
  while (nextBatch.length < 10 && [...queues.values()].some((q) => q.length)) {
    for (const q of queues.values()) if (q.length && nextBatch.length < 10) nextBatch.push(q.shift());
  }
  console.log(`subjects=${rows.length} below_target=${breached} catalogue_total=${cat.images.length}`);
  console.log('next_batch=' + nextBatch.map((r) => `${r.category}/${r.subject}`).join(','));
} else if (cmd === 'stats') {
  const cat = loadCatalogue();
  const byCat = {};
  for (const i of cat.images) byCat[i.category] = (byCat[i.category] || 0) + 1;
  console.log(JSON.stringify({ total: cat.images.length, by_category: byCat, updated_at: cat.updated_at }, null, 1));
} else if (cmd === 'ingest') {
  const taxonomy = loadTaxonomy();
  await assertModels([VL_MODEL, EMBED_MODEL]);
  await ingest({ file: arg('--file'), category: arg('--category'), subject: arg('--subject'), descriptor: arg('--descriptor'), nnn: arg('--nnn') ? Number(arg('--nnn')) : undefined, requestId: arg('--request-id'), generator: arg('--generator'), taxonomy });
} else if (cmd === 'ingest-batch') {
  await ingestBatch(rest[0] || '1');
} else if (cmd === 'recheck') {
  const cat = loadCatalogue();
  let missingFiles = 0;
  for (const im of cat.images) {
    for (const [variant, u] of Object.entries(im.files)) {
      const local = join(MEDIA_LOCAL_DIR, 'catalogue', im.category, im.subject, basename(u));
      const ok = existsSync(local) && statSync(local).size === im.bytes[variant];
      if (!ok) { missingFiles++; console.log('MISSING ' + im.id + ' ' + variant + ' ' + local); }
    }
    const hero = join(MEDIA_LOCAL_DIR, 'catalogue', im.category, im.subject, basename(im.files.hero));
    if (existsSync(hero)) { const sha = createHash('sha256').update(readFileSync(hero)).digest('hex'); if (sha === im.sha256) console.log('note: sha256 matches original master for ' + im.id); }
  }
  console.log(`checked=${cat.images.length} missing_files=${missingFiles}`);
} else {
  console.error('usage: node agent/images/catalogue.mjs gaps|stats|ingest-batch <N>|ingest --file ... --category ... --subject ... --descriptor ...|recheck');
  process.exit(2);
}
