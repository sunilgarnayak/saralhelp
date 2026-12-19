#!/usr/bin/env node
// SaralHelp news hero — D-023 (news full posts only, not Opinion/Editorial).
// Base image chain: NVIDIA FLUX -> Cloudflare Workers AI (free tier, when CF_AI_TOKEN
// is set) -> free-licence Wikimedia Commons photo. The image NEVER carries the
// headline or any text (owner directive 2026-12-20): newspapers typeset their own
// headlines around the photo, and burned-in text breaks cards, shares and OCR.
// Caption truthfully credits AI generation or the Commons licence.
// Any failure returns null so selectImageForArticle falls back to the existing
// catalogue / typographic path. Never throws, never blocks publish.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { REPO_ROOT, loadEnv } from '../lib/env.mjs';
import { generateFluxImage, FLUX_WIDTH, FLUX_HEIGHT } from './nvidia-flux.mjs';
import { generateCfImage, CF_SOURCE } from './cf-image.mjs';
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

// Owner directive 2026-12-20: NEVER burn the headline (or any text) into a post image.
// Kept as typesetHeadline so all hero callers stay valid; it now returns the clean image only.
export async function typesetHeadline(baseJpeg) {
  // WebP q90 effort 6: visually lossless, smaller than JPEG (automatic in pipeline; uploaded to R2).
  return sharp(baseJpeg).resize(FLUX_WIDTH, FLUX_HEIGHT).webp({ quality: 90, effort: 6 }).toBuffer();
}

/**
 * Generate one news hero for a full post. Returns hero_image (same shape as
 * recordToHero in on-demand.mjs) or null on any failure.
 */
export async function createNewsHero(article, opts = {}) {
  const title = String(article?.title || '').trim();
  const slug = String(article?.slug || '').trim();
  const fileSlug = slugify(title) || slug; // filename is based on headline (alt text also = headline)
  const fileTag = String(opts.fileTag || ''); // version tag for re-generations: fresh R2 keys, no overwrites
  const base = `${fileSlug}${fileTag}`;
  if (!title || !slug) return null;
  const cachePath = opts.paths?.newsHeroes || join(REPO_ROOT, 'state', 'news-heroes.json');
  const cache = loadJson(cachePath, { entries: {} });
  const key = sha256(`${slug}|${title}${fileTag ? '|' + fileTag : ''}`);
  if (cache.entries?.[key]?.hero_image) return cache.entries[key].hero_image;

  const prompt = buildNewsHeroPrompt(article);
  let gen = await (opts.generateImage || generateFluxImage)({ prompt, width: FLUX_WIDTH, height: FLUX_HEIGHT, ...(opts.generateOpts || {}) }).catch(() => null);
  // Image chain: NVIDIA FLUX -> Cloudflare Workers AI (free tier) -> free-licence Commons photo
  // -> (caller falls back to catalogue/typographic).
  let baseBuffer = gen?.ok ? gen.buffer : null;
  let sourceType = 'ai_generated';
  let caption = 'Illustration (AI-generated)';
  let aiGenerated = true;
  if (!baseBuffer && opts.generateCf !== false) {
    const cf = await (opts.generateCfImage || generateCfImage)({ prompt, width: FLUX_WIDTH, height: FLUX_HEIGHT }).catch(() => null);
    if (cf?.ok) {
      baseBuffer = cf.buffer;
      sourceType = CF_SOURCE;
      caption = 'Illustration (AI-generated, Cloudflare)';
    }
  }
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
    writeFileSync(join(localDir, `${base}--hero.webp`), hero);
    writeFileSync(join(localDir, `${base}--thumb.webp`), thumb);
    writeFileSync(join(localDir, `${base}--og.jpg`), og);
  } catch (e) { console.error('news-hero: local stage skipped:', String(e.message || e).slice(0, 120)); } // shortcut: MEDIA_LOCAL_DIR may be absent on CI; R2 is the source of truth.

  const hero_image = {
    id: `news-hero-${slug}`, source_type: sourceType,
    url_hero: `${cfg.mediaBaseUrl || ''}/media/heroes/${base}--hero.webp`,
    url_thumb: `${cfg.mediaBaseUrl || ''}/media/heroes/${base}--thumb.webp`,
    url_og: `${cfg.mediaBaseUrl || ''}/media/heroes/${base}--og.jpg`,
    width: FLUX_WIDTH, height: FLUX_HEIGHT,
    alt: title, caption, credit: caption, ai_generated: aiGenerated,
  };
  let r2 = { ok: false, skipped: true, reason: 'r2_not_configured' };
  if (r2Ready(cfg) && opts.uploadToR2 !== false) {
    const put = opts.putFn || ((args) => putR2Object({ ...args, cfg }));
    try {
      for (const [name, buf, type] of [
        [`${base}--hero.webp`, hero, 'image/webp'],
        [`${base}--thumb.webp`, thumb, 'image/webp'],
        [`${base}--og.jpg`, og, 'image/jpeg'],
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

  const base = await sharp({ create: { width: FLUX_WIDTH, height: FLUX_HEIGHT, channels: 3, background: '#7a8a99' } }).jpeg().toBuffer();
  const out = await typesetHeadline(base, 'Heavy monsoon rain floods Mumbai streets');
  assert(out.subarray(0, 4).toString('ascii') === 'RIFF' && out.subarray(8, 12).toString('ascii') === 'WEBP', 'typeset output is WebP');
  const meta = await sharp(out).metadata();
  assert(meta.width === 1280 && meta.height === 720, 'hero stays 1280x720');

  console.log('SELFTEST PASS: news-hero (prompt limits, no-text clean hero, webp, dimensions)');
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
