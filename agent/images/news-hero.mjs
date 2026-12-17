#!/usr/bin/env node
// SaralHelp news hero — D-023 (news full posts only, not Opinion/Editorial).
// Realistic NVIDIA FLUX photojournalism image generated from the post headline,
// then the headline is TYPESET onto the image: centered, black serif, on an
// elegant bottom white gradient (rendered at 2x, downscaled for crisp edges).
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
import { putR2Object, r2Config, r2Ready } from '../lib/r2.mjs';

loadEnv();

const sha256 = (s) => createHash('sha256').update(s).digest('hex');
const loadJson = (p, fallback) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return fallback; } };
const saveJson = (p, obj) => { mkdirSync(join(p, '..'), { recursive: true }); writeFileSync(p, JSON.stringify(obj, null, 2) + '\n'); };
const slugify = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 80).replace(/^-|-$/g, '') || 'news';

export const NEWS_HERO_CATEGORIES_EXCLUDED = ['opinion'];

export function buildNewsHeroPrompt(title) {
  const t = String(title || '').replace(/\s+/g, ' ').trim().slice(0, 180);
  return `Premium realistic editorial news photograph, 16:9 full-bleed, professional photojournalism in the style of Reuters and Associated Press. The news story: "${t}". Depict the single most representative real-world scene that communicates this story, contextually accurate to India where relevant: authentic environment, architecture, objects and setting implied by the story. Natural lighting and realistic shadows, natural colours with balanced contrast, realistic skin tones, documentary-style realism, professional camera-quality sharp detail, strong visual hierarchy with a clear focal point, intelligent foreground, middle-ground and background depth, balanced composition, no excessive empty areas and no visual clutter. Strict rules: no identifiable or recognisable real people and no celebrity likenesses - if people appear show them from behind, in silhouette or out of focus, no faces looking at the camera; absolutely no text, lettering, typography, numbers, readable signs, posters, banners, headlines, captions, watermarks or logos anywhere in the image; no infographics, collages or multiple-panel layouts; no generic stock-photo compositions, no exaggerated or dramatised scenes, no cinematic fantasy effects, no AI artifacts, no cartoon or illustration style. The result must look like a genuine professional news photograph of this story.`;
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

  const prompt = buildNewsHeroPrompt(title);
  const gen = await (opts.generateImage || generateFluxImage)({ prompt, width: FLUX_WIDTH, height: FLUX_HEIGHT, ...(opts.generateOpts || {}) }).catch(() => null);
  if (!gen?.ok || !gen.buffer) { console.error('news-hero: generation unavailable:', gen?.reason || 'unknown'); return null; }

  let hero, thumb, og;
  try {
    hero = await typesetHeadline(gen.buffer, title);
    thumb = await sharp(gen.buffer).resize(400, 225, { fit: 'cover' }).webp({ quality: 72 }).toBuffer();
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
    id: `news-hero-${slug}`, source_type: 'ai_generated',
    url_hero: `${cfg.mediaBaseUrl || ''}/media/heroes/${fileSlug}--hero.webp`,
    url_thumb: `${cfg.mediaBaseUrl || ''}/media/heroes/${fileSlug}--thumb.webp`,
    url_og: `${cfg.mediaBaseUrl || ''}/media/heroes/${fileSlug}--og.jpg`,
    width: FLUX_WIDTH, height: FLUX_HEIGHT,
    alt: title, caption: 'Illustration (AI-generated)', credit: 'Illustration (AI-generated)', ai_generated: true,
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
