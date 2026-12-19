#!/usr/bin/env node
// SaralHelp news hero — D-023 (news full posts only, not Opinion/Editorial).
// Base image: NVIDIA FLUX generation (attempted first) or a free-licence Wikimedia
// Commons photo (primary in practice since Dec 2026), then the headline is TYPESET
// onto the image: centered, black serif, on an elegant bottom white gradient
// (rendered at 2x, downscaled for crisp edges). Caption truthfully credits
// AI generation or the Commons licence.
// Typeset (not model-rendered) text guarantees spelling + Google OCR readability.
// Bypasses catalogue ingest by design (the hero intentionally contains text).
// Any failure returns null so selectImageForArticle falls back to the existing
// catalogue / typographic path. Never throws, never blocks publish.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { REPO_ROOT, loadEnv } from '../lib/env.mjs';
import { generateFluxImage, FLUX_WIDTH, FLUX_HEIGHT } from './nvidia-flux.mjs';
import { searchCommonsImage } from './free-commons.mjs';
import { putR2Object, r2Config, r2Ready } from '../lib/r2.mjs';

loadEnv();

const sha256 = (s) => createHash('sha256').update(s).digest('hex');
const loadJson = (p, fallback) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return fallback; } };
const saveJson = (p, obj) => { mkdirSync(join(p, '..'), { recursive: true }); writeFileSync(p, JSON.stringify(obj, null, 2) + '\n'); };
const slugify = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 80).replace(/^-|-$/g, '') || 'news';

export const NEWS_HERO_CATEGORIES_EXCLUDED = ['opinion'];

// Rich visual brief from the whole story, not just the headline: preferred scene,
// subjects/objects, lead fact, supporting fact and section/opinion cues.
// Returns labelled fragments; callers budget them into the prompt length limit.
export function storyImageDetails(article) {
  const a = typeof article === 'string' ? { title: article } : (article || {});
  const clean = (v) => String(v || '').replace(/\s+/g, ' ').trim();
  const firstSentence = (v) => {
    const s = clean(v);
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === '.' && /\d/.test(s[i - 1] || '') && /\d/.test(s[i + 1] || '')) continue;
      if ('.!?'.includes(c)) return s.slice(0, i + 1).trim();
    }
    return s;
  };
  const seen = new Set();
  const parts = [];
  const add = (label, value, max) => {
    const text = clean(value).slice(0, max);
    if (!text) return;
    const key = text.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    parts.push(`${label}: ${text}`);
  };
  add('preferred visual scene', a.image_alt_hint, 240);
  const subjects = [...new Set([
    clean(a.primary_keyword),
    ...(Array.isArray(a.image_subjects) ? a.image_subjects.map((s) => String(s).replace(/^[a-z0-9-]+\//i, '').replace(/-/g, ' ')) : []),
    ...(Array.isArray(a.image_keywords) ? a.image_keywords : []),
    ...(Array.isArray(a.tags) ? a.tags : []),
  ].map(clean).filter(Boolean))].slice(0, 10);
  if (subjects.length) add('key subjects and objects', subjects.join(', '), 170);
  add('lead fact to visualise', firstSentence(a.direct_answer || a.lead_thesis), 200);
  add('supporting fact', Array.isArray(a.key_takeaways) ? a.key_takeaways[0] : '', 150);
  add('background cue', firstSentence(a.background), 150);
  const section = Array.isArray(a.body_sections) ? a.body_sections[0] : null;
  if (section) add('scene context', [section.heading, firstSentence(section.paragraphs?.[0])].filter(Boolean).join(' — '), 180);
  if (Array.isArray(a.case_for)) add('argument to symbolise', firstSentence(a.case_for[0]), 200);
  if (Array.isArray(a.counter_view)) add('counterpoint to consider', firstSentence(a.counter_view[0]), 180);
  return parts;
}

// Join as many whole detail parts as fit the remaining prompt budget (never mid-part cuts).
export function joinFittingParts(parts, intro, room) {
  let joined = '';
  for (const part of parts || []) {
    const cand = joined ? `${joined}; ${part}` : part;
    if (intro.length + cand.length + 1 > room) break;
    joined = cand;
  }
  return joined ? `${intro}${joined.replace(/[.!?]+$/, '')}.` : '';
}

export function buildNewsHeroPrompt(input) {
  const a = typeof input === 'string' ? { title: input } : (input || {});
  const t = String(a.title || '').replace(/\s+/g, ' ').trim().slice(0, 160);
  const prefix = `Premium realistic editorial news photograph, 16:9 full-bleed, professional photojournalism in the style of Reuters and Associated Press. Headline: "${t}".`;
  const suffix = ' Depict one single representative real-world scene from those details: a clear main subject and action, specific setting and objects, believable Indian context where relevant, foreground/middle/background depth, natural light, realistic shadows and colours, documentary-style realism, sharp detail, balanced composition, no clutter or large empty areas. Turn names, numbers and brands into generic roles, objects and architecture; no real-person likenesses and no celebrity likenesses — people only from behind, in silhouette, distant or out of focus, never faces to camera. Strict rules: absolutely no text, lettering, typography, numbers, readable signs, posters, banners, headlines, captions, watermarks or logos; no infographics, collages or panels; no generic stock composition, exaggerated drama, fantasy effects, AI artifacts, cartoon or illustration style. It must look like a genuine professional news photograph, not a reenactment of a specific real event.';
  const brief = joinFittingParts(
    storyImageDetails(a),
    ' Detailed scene brief from the full story (build the scene from these specifics, not the headline alone): ',
    Math.max(0, 2000 - prefix.length - suffix.length),
  );
  return prefix + brief + suffix;
}

// Words split into n contiguous lines minimising the longest line (n<=3, brute force is cheap).
function bestWrap(words, n) {
  if (n === 1) return [words.join(' ')];
  let best = null;
  for (let i = 1; i <= words.length - (n - 1); i++) {
    const head = words.slice(0, i).join(' ');
    const rest = bestWrap(words.slice(i), n - 1);
    const maxLen = Math.max(head.length, ...rest.map((r) => r.length));
    if (!best || maxLen < best.maxLen) best = { maxLen, lines: [head, ...rest] };
  }
  return best.lines;
}

// 1 line if it stays big, else 2, else 3; font size fitted to the longest line (~0.52em avg glyph width in Georgia bold).
export function layoutHeadline(title) {
  const words = String(title || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return null;
  for (const n of [1, 2, 3]) {
    const lines = bestWrap(words, n);
    const maxLen = Math.max(...lines.map((l) => l.length));
    const fontSize = Math.min(50, Math.max(32, Math.floor((FLUX_WIDTH - 160) / (0.52 * maxLen))));
    if (n === 3 || fontSize >= (n === 1 ? 46 : 40)) return { lines, fontSize };
  }
  return null;
}

export function headlineOverlaySvg(lines, fontSize) {
  const S = 2; // render at 2x, downscaled by caller for crisp edges
  const fs = fontSize * S, lineH = fs * 1.22, n = lines.length;
  const baseY = 1440 - 44 * S;
  const gradTop = Math.min(1440 - n * lineH - 20 * S, Math.max(2 * S, baseY - n * lineH - 130 * S));
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  return `<svg width="2560" height="1440" xmlns="http://www.w3.org/2000/svg">
<defs><linearGradient id="wg" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#FFFFFF" stop-opacity="0"/><stop offset="0.45" stop-color="#FFFFFF" stop-opacity="0.55"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0.97"/>
</linearGradient></defs>
<rect x="0" y="${Math.round(gradTop)}" width="2560" height="${Math.round(1440 - gradTop)}" fill="url(#wg)"/>
${lines.map((l, i) => `<text x="1280" y="${Math.round(baseY - (n - 1 - i) * lineH)}" text-anchor="middle" font-family="Georgia, 'Liberation Serif', 'DejaVu Serif', serif" font-weight="700" font-size="${fs}" fill="#111111">${esc(l)}</text>`).join('\n')}
</svg>`;
}

export async function typesetHeadline(baseJpeg, title) {
  const layout = layoutHeadline(title);
  if (!layout) throw new Error('empty headline');
  const overlay = await sharp(Buffer.from(headlineOverlaySvg(layout.lines, layout.fontSize))).resize(FLUX_WIDTH, FLUX_HEIGHT).png().toBuffer();
  // WebP q90 effort 6: visually lossless, smaller than JPEG (automatic in pipeline; uploaded to R2).
  return sharp(baseJpeg).resize(FLUX_WIDTH, FLUX_HEIGHT).composite([{ input: overlay }]).webp({ quality: 90, effort: 6 }).toBuffer();
}

/**
 * Generate one news hero for a full post. Returns hero_image (same shape as
 * recordToHero in on-demand.mjs) or null on any failure.
 */
export async function createNewsHero(article, opts = {}) {
  const title = String(article?.title || '').trim();
  const slug = String(article?.slug || '').trim();
  const fileSlug = slugify(title) || slug; // filename is based on headline (alt text also = headline)
  if (!title || !slug) return null;
  const cachePath = opts.paths?.newsHeroes || join(REPO_ROOT, 'state', 'news-heroes.json');
  const cache = loadJson(cachePath, { entries: {} });
  const key = sha256(`${slug}|${title}`);
  if (cache.entries?.[key]?.hero_image) return cache.entries[key].hero_image;

  const prompt = buildNewsHeroPrompt(article);
  const gen = await (opts.generateImage || generateFluxImage)({ prompt, width: FLUX_WIDTH, height: FLUX_HEIGHT, ...(opts.generateOpts || {}) }).catch(() => null);
  // Image chain: FLUX generation -> free-licence Commons photo -> (caller falls back to catalogue/typographic).
  // The FLUX endpoint has returned CONTENT_FILTERED placeholders for all prompts since Dec 2026,
  // so Commons is the working primary in practice; AI labelling follows whichever source wins.
  let baseBuffer = gen?.ok ? gen.buffer : null;
  let sourceType = 'ai_generated';
  let caption = 'Illustration (AI-generated)';
  let aiGenerated = true;
  if (!baseBuffer) {
    const commonsQuery = [article?.primary_keyword, ...(article?.image_keywords || []), title].filter(Boolean).join(' ');
    const found = await (opts.commonsFn || searchCommonsImage)({ query: commonsQuery }).catch(() => null);
    if (found?.buffer) {
      baseBuffer = found.buffer;
      sourceType = 'wikimedia_commons';
      caption = found.credit || 'Photo: Wikimedia Commons';
      aiGenerated = false;
    } else {
      console.error('news-hero: generation unavailable and no Commons photo:', gen?.reason || 'unknown');
      return null;
    }
  }

  let hero, thumb, og;
  try {
    hero = await typesetHeadline(baseBuffer, title);
    thumb = await sharp(baseBuffer).resize(400, 225, { fit: 'cover' }).webp({ quality: 72 }).toBuffer();
    og = await sharp(hero).resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 82, progressive: true, mozjpeg: true }).toBuffer();
  } catch (e) { console.error('news-hero: typeset failed:', String(e.message || e).slice(0, 160)); return null; }

  const cfg = opts.cfg || r2Config();
  try {
    const localDir = join(cfg.mediaLocalDir, 'heroes');
    mkdirSync(localDir, { recursive: true });
    writeFileSync(join(localDir, `${fileSlug}--hero.webp`), hero);
    writeFileSync(join(localDir, `${fileSlug}--thumb.webp`), thumb);
    writeFileSync(join(localDir, `${fileSlug}--og.jpg`), og);
  } catch (e) { console.error('news-hero: local stage skipped:', String(e.message || e).slice(0, 120)); } // shortcut: MEDIA_LOCAL_DIR may be absent on CI; R2 is the source of truth.

  const hero_image = {
    id: `news-hero-${slug}`, source_type: sourceType,
    url_hero: `${cfg.mediaBaseUrl || ''}/media/heroes/${fileSlug}--hero.webp`,
    url_thumb: `${cfg.mediaBaseUrl || ''}/media/heroes/${fileSlug}--thumb.webp`,
    url_og: `${cfg.mediaBaseUrl || ''}/media/heroes/${fileSlug}--og.jpg`,
    width: FLUX_WIDTH, height: FLUX_HEIGHT,
    alt: title, caption, credit: caption, ai_generated: aiGenerated,
  };
  let r2 = { ok: false, skipped: true, reason: 'r2_not_configured' };
  if (r2Ready(cfg) && opts.uploadToR2 !== false) {
    const put = opts.putFn || ((args) => putR2Object({ ...args, cfg }));
    try {
      for (const [name, buf, type] of [
        [`${fileSlug}--hero.webp`, hero, 'image/webp'],
        [`${fileSlug}--thumb.webp`, thumb, 'image/webp'],
        [`${fileSlug}--og.jpg`, og, 'image/jpeg'],
      ]) await put({ key: `media/heroes/${name}`, body: buf, contentType: type });
      r2 = { ok: true };
    } catch (e) { r2 = { ok: false, reason: String(e.message || e).slice(0, 200) }; }
  }
  // Without a reachable public URL the hero would 404 in the article and in WP - fall back instead.
  if (!cfg.mediaBaseUrl || !r2.ok) { console.error('news-hero: not published to R2:', r2.reason || 'no MEDIA_BASE_URL'); return null; }

  cache.entries = cache.entries || {};
  cache.entries[key] = { hero_image, at: new Date().toISOString() };
  try { saveJson(cachePath, cache); } catch {}
  return hero_image;
}

// ---------- self-test (no network; synthetic base image) ----------
async function selfTest() {
  const assert = (cond, msg) => { if (!cond) throw new Error('SELFTEST FAIL: ' + msg); };
  const p = buildNewsHeroPrompt('GDP grows 7.2% in Q2 as services lead');
  assert(p.length <= 2000, 'prompt <= 2000 chars');
  for (const term of ['no text, lettering, typography', 'watermarks or logos', 'no celebrity likenesses', '16:9', 'documentary-style realism']) assert(p.toLowerCase().includes(term), 'prompt contains ' + term);

  // Rich story input: prompt must use alt hint, subjects, lead fact and takeaway — not headline alone.
  const rich = buildNewsHeroPrompt({
    title: 'RBI holds repo rate at 6.5% for third straight meeting',
    primary_keyword: 'RBI repo rate',
    image_keywords: ['Reserve Bank building', 'rupee coins', 'interest rate chart'],
    tags: ['Repo Rate', 'EMI'],
    image_alt_hint: 'Reserve Bank of India headquarters facade at dawn with a quiet street and flagpole, no people close to camera',
    direct_answer: 'The Reserve Bank kept the repo rate unchanged at 6.5 percent and retained a neutral stance in its December policy review.',
    key_takeaways: ['Policy stance retained as neutral by the six-member committee', 'Next review is scheduled for February'],
    body_sections: [{ heading: 'What the committee decided', paragraphs: ['Five of six members voted to hold rates steady while monitoring food inflation.'] }],
  });
  assert(rich.length <= 2000, 'rich prompt <= 2000 chars, got ' + rich.length);
  for (const term of ['preferred visual scene', 'Reserve Bank of India headquarters facade', 'key subjects and objects', 'repo rate', 'lead fact to visualise', 'neutral stance', 'supporting fact', 'six-member committee', 'scene context', 'food inflation']) assert(rich.includes(term), 'rich prompt contains ' + term);
  assert(rich.length > p.length + 250, 'rich prompt is materially longer than headline-only prompt');

  const l1 = layoutHeadline('Rain hits Delhi');
  assert(l1 && l1.lines.length === 1, 'short headline stays 1 line');
  const l2 = layoutHeadline('Heavy monsoon rain floods Mumbai streets and local trains are suspended across the city region');
  assert(l2 && l2.lines.length <= 3 && l2.fontSize >= 40 && Math.max(...l2.lines.map((s) => s.length)) <= 70, 'long headline wraps to <=3 readable lines');
  assert(l2.lines.join(' ') === 'Heavy monsoon rain floods Mumbai streets and local trains are suspended across the city region', 'wrapping keeps every word in order');

  const svg = headlineOverlaySvg(['A & B <c>'], 48);
  assert(svg.includes('A &amp; B &lt;c&gt;') && svg.includes('linearGradient') && svg.includes('text-anchor="middle"'), 'svg escapes text, centers, uses gradient');

  const base = await sharp({ create: { width: FLUX_WIDTH, height: FLUX_HEIGHT, channels: 3, background: '#7a8a99' } }).jpeg().toBuffer();
  const out = await typesetHeadline(base, 'Heavy monsoon rain floods Mumbai streets');
  assert(out.subarray(0, 4).toString('ascii') === 'RIFF' && out.subarray(8, 12).toString('ascii') === 'WEBP', 'typeset output is WebP');
  const meta = await sharp(out).metadata();
  assert(meta.width === 1280 && meta.height === 720, 'hero stays 1280x720');

  console.log('SELFTEST PASS: news-hero 6 checks (prompt limits, wrap 1/3-line, word order, escaping, webp, dimensions)');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  if (args.includes('--self-test')) await selfTest();
  else {
    const jsonArg = args[args.indexOf('--json') + 1];
    const res = await createNewsHero(JSON.parse(jsonArg));
    console.log(JSON.stringify(res, null, 2));
    process.exit(res ? 0 : 1);
  }
}
