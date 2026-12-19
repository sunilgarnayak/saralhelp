#!/usr/bin/env node
// SaralHelp Opinion & Editorial hero — D-024 (news heroes live in news-hero.mjs, D-023).
// Full-frame surreal editorial illustration generated from the headline (user template),
// then typeset: headline centered on a white cloud whose edge carries an Apple-style
// aurora rim, with the published date + "By the Editorial Board" directly below.
// The headline is the WP post title, which the theme renders as the page's single <h1>
// (verified live 2026-12-17); the image alt also carries it.
// Any failure returns null so callers fall back to the no-hero/typographic path.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { REPO_ROOT, loadEnv } from '../lib/env.mjs';
import { generateFluxImage, FLUX_WIDTH, FLUX_HEIGHT } from './nvidia-flux.mjs';
import { putR2Object, r2Config, r2Ready } from '../lib/r2.mjs';
import { storyImageDetails, joinFittingParts } from './news-hero.mjs';

loadEnv();

const sha256 = (s) => createHash('sha256').update(s).digest('hex');
const loadJson = (p, fallback) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return fallback; } };
const saveJson = (p, obj) => { mkdirSync(join(p, '..'), { recursive: true }); writeFileSync(p, JSON.stringify(obj, null, 2) + '\n'); };
const slugify = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 80).replace(/^-|-$/g, '') || 'opinion';

export const OPINION_BYLINE = 'By the Editorial Board';

// Headline wrap/fit for the opinion typeset (D-024 keeps text on opinion heroes by design;
// the 2026-12-20 no-baked-text rule is for NEWS post images). Moved here from news-hero.mjs,
// its only consumer, when news heroes went text-free.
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

export function buildOpinionHeroPrompt(input) {
  const a = typeof input === 'string' ? { title: input } : (input || {});
  const t = String(a.title || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  const head = `Ultra-minimalist surreal 16:9 conceptual editorial illustration expressing the editorial theme ${t}.`;
  const tail = ' Premium international newspaper editorial art; predominantly black, white and grayscale with subtle watercolor textures, delicate pigment washes and refined ink-like organic outlines; conceptual, surreal, intellectually expressive, sophisticated; museum-quality hand-conceptualised editorial illustration, not generic AI art. Composition: fills the entire 16:9 canvas as one cohesive composition; one prominent oversized central symbolic subject; secondary elements balanced across the frame; subtle diagonals, organic shapes, controlled asymmetry; no large empty areas. The central metaphor must symbolise independent thinking, freedom of expression, public opinion and critical analysis through ONE strong surreal concept; no unrelated metaphors, speech bubbles or newspaper graphics. Colour: black, white and grayscale dominant; accent on no more than 5 percent of the area, tiny watercolor details only, just blue #5B9BFF and yellow #FFC53D; no large coloured surfaces. Absolutely no text, lettering, numbers, words or writing, no headlines, logos, background patterns, gradients, glossy 3D objects, clutter or repetitive icons.';
  const brief = joinFittingParts(
    storyImageDetails(a),
    ' Story material to draw ONE metaphor from (thesis, evidence and counterpoint — not the headline alone): ',
    Math.max(0, 2000 - head.length - tail.length),
  );
  return head + brief + tail;
}

// Cloud + aurora rim + centered headline + date/byline subline. Rendered at 2x, downscaled for crisp text.
export function opinionOverlaySvg(lines, fontSize, subline) {
  const S = 2, fs = (fontSize - 4) * S, lineH = fs * 1.24, n = lines.length;
  const baseY = 1440 - 70 * S;
  const edge = 'M0,1060 C260,975 470,1090 760,1015 C1010,950 1210,1075 1470,1005 C1760,930 1990,1060 2260,995 C2420,958 2510,1005 2560,980';
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  return `<svg width="2560" height="1440" xmlns="http://www.w3.org/2000/svg">
<defs>
<linearGradient id="cloudBack" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.35"/><stop offset="0.5" stop-color="#FFFFFF" stop-opacity="0.6"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0.75"/></linearGradient>
<linearGradient id="cloudFront" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.92"/><stop offset="0.4" stop-color="#FFFFFF" stop-opacity="0.99"/><stop offset="1" stop-color="#FCFCFD" stop-opacity="1"/></linearGradient>
<linearGradient id="aurora" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5B9BFF"/><stop offset="0.25" stop-color="#2FD0DE"/><stop offset="0.48" stop-color="#35C46B"/><stop offset="0.7" stop-color="#FFC53D"/><stop offset="0.88" stop-color="#FF9A3D"/><stop offset="1" stop-color="#FF6A5E"/></linearGradient>
<filter id="halo" x="-20%" y="-200%" width="140%" height="500%"><feGaussianBlur stdDeviation="${14 * S}"/></filter>
</defs>
<path d="${edge.replace(/(?<=,)\d+/g, (m) => String(Number(m) - 130))} L2560,1440 L0,1440 Z" fill="url(#cloudBack)"/>
<path d="${edge.replace(/(?<=,)\d+/g, (m) => String(Number(m) - 130))}" fill="none" stroke="url(#aurora)" stroke-width="${5 * S}" stroke-opacity="0.28" filter="url(#halo)"/>
<path d="${edge} L2560,1440 L0,1440 Z" fill="url(#cloudFront)"/>
<path d="${edge}" fill="none" stroke="url(#aurora)" stroke-width="${26 * S}" stroke-opacity="0.45" filter="url(#halo)"/>
<path d="${edge}" fill="none" stroke="url(#aurora)" stroke-width="${5 * S}" stroke-opacity="0.95"/>
<path d="${edge}" fill="none" stroke="#FFFFFF" stroke-width="${1.6 * S}" stroke-opacity="0.95" transform="translate(0,-2)"/>
${lines.map((l, i) => `<text x="1280" y="${Math.round(baseY - (n - 1 - i) * lineH)}" text-anchor="middle" font-family="Georgia, 'Liberation Serif', 'DejaVu Serif', serif" font-weight="700" font-size="${fs}" fill="#101010">${esc(l)}</text>`).join('\n')}
<text x="1280" y="${Math.round(baseY + 82)}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${19 * S}" letter-spacing="${2 * S}" fill="#800020">${esc(subline)}</text>
</svg>`;
}

export function istDateLabel(input) {
  const d = input && !Number.isNaN(Date.parse(input)) ? new Date(input) : new Date();
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(d);
}

export async function typesetOpinionHero(baseJpeg, title, dateLabel) {
  const layout = layoutHeadline(title);
  if (!layout) throw new Error('empty headline');
  const overlay = await sharp(Buffer.from(opinionOverlaySvg(layout.lines, layout.fontSize, `${dateLabel}  ·  ${OPINION_BYLINE}`))).resize(FLUX_WIDTH, FLUX_HEIGHT).png().toBuffer();
  // WebP q90 effort 6: visually lossless, smaller than JPEG (automatic in pipeline; uploaded to R2).
  return sharp(baseJpeg).resize(FLUX_WIDTH, FLUX_HEIGHT).composite([{ input: overlay }]).webp({ quality: 90, effort: 6 }).toBuffer();
}

/**
 * Generate one opinion/editorial hero. Returns hero_image (same shape as news-hero) or null.
 */
export async function createOpinionHero(article, opts = {}) {
  const title = String(article?.title || '').trim();
  const slug = String(article?.slug || '').trim();
  const fileSlug = slugify(title) || slug; // filename is based on headline (alt text also = headline)
  if (!title || !slug) return null;
  const cachePath = opts.paths?.newsHeroes || join(REPO_ROOT, 'state', 'news-heroes.json');
  const cache = loadJson(cachePath, { entries: {} });
  const key = sha256(`opinion|${slug}|${title}`);
  if (cache.entries?.[key]?.hero_image) return cache.entries[key].hero_image;

  const prompt = buildOpinionHeroPrompt(article);
  const gen = await (opts.generateImage || generateFluxImage)({ prompt, width: FLUX_WIDTH, height: FLUX_HEIGHT, ...(opts.generateOpts || {}) }).catch(() => null);
  if (!gen?.ok || !gen.buffer) { console.error('opinion-hero: generation unavailable:', gen?.reason || 'unknown'); return null; }

  const dateLabel = istDateLabel(article?.publish_date_ist);
  let hero, thumb, og;
  try {
    hero = await typesetOpinionHero(gen.buffer, title, dateLabel);
    thumb = await sharp(gen.buffer).resize(400, 225, { fit: 'cover' }).webp({ quality: 72 }).toBuffer();
    og = await sharp(hero).resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 82, progressive: true, mozjpeg: true }).toBuffer();
  } catch (e) { console.error('opinion-hero: typeset failed:', String(e.message || e).slice(0, 160)); return null; }

  const cfg = opts.cfg || r2Config();
  try {
    const localDir = join(cfg.mediaLocalDir, 'heroes');
    mkdirSync(localDir, { recursive: true });
    writeFileSync(join(localDir, `${fileSlug}--hero.webp`), hero);
    writeFileSync(join(localDir, `${fileSlug}--thumb.webp`), thumb);
    writeFileSync(join(localDir, `${fileSlug}--og.jpg`), og);
  } catch (e) { console.error('opinion-hero: local stage skipped:', String(e.message || e).slice(0, 120)); } // shortcut: MEDIA_LOCAL_DIR may be absent on CI; R2 is the source of truth.

  const hero_image = {
    id: `opinion-hero-${slug}`, source_type: 'ai_generated',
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
  if (!cfg.mediaBaseUrl || !r2.ok) { console.error('opinion-hero: not published to R2:', r2.reason || 'no MEDIA_BASE_URL'); return null; }

  cache.entries = cache.entries || {};
  cache.entries[key] = { hero_image, at: new Date().toISOString() };
  try { saveJson(cachePath, cache); } catch {}
  return hero_image;
}

// ---------- self-test (no network; synthetic base image) ----------
async function selfTest() {
  const assert = (cond, msg) => { if (!cond) throw new Error('SELFTEST FAIL: ' + msg); };
  const p = buildOpinionHeroPrompt('Democracy Needs Independent Minds That Read Past The Headline And Ask Who Benefits');
  assert(p.length <= 2000, 'prompt <= 2000 chars');
  for (const term of ['surreal', 'entire 16:9 canvas', 'no text', 'watercolor', 'one strong surreal concept']) assert(p.toLowerCase().includes(term), 'prompt contains ' + term);
  const rich = buildOpinionHeroPrompt({
    title: 'Cities need budgets they can defend in public',
    lead_thesis: 'Municipal budgets should be published in plain language before councils vote on them, because residents cannot question figures they cannot see.',
    background: 'Several city corporations table large budgets with limited public consultation.',
    case_for: ['Open budgets let ward committees spot inflated estimates early and question them.'],
    counter_view: ['Publishing working drafts may slow decisions and invite organised opposition.'],
  });
  assert(rich.length <= 2000, 'rich opinion prompt <= 2000 chars, got ' + rich.length);
  for (const term of ['lead fact to visualise', 'plain language', 'background cue', 'limited public consultation', 'argument to symbolise', 'inflated estimates', 'counterpoint to consider', 'organised opposition']) assert(rich.includes(term), 'rich opinion prompt contains ' + term);

  const svg = opinionOverlaySvg(['A & B'], 50, '17 December 2026  ·  By the Editorial Board');
  assert(svg.includes('A &amp; B') && svg.includes('cloudFront') && svg.includes('aurora') && svg.includes('By the Editorial Board') && svg.includes('text-anchor="middle"'), 'svg escapes text, has cloud, aurora, byline, centered');
  assert(/^\d{1,2} December \d{4}$|^\d{1,2} \w+ \d{4}$/.test(istDateLabel('2026-12-17T02:00:00+05:30')), 'istDateLabel renders a date');

  const base = await sharp({ create: { width: FLUX_WIDTH, height: FLUX_HEIGHT, channels: 3, background: '#d8dde3' } }).jpeg().toBuffer();
  const out = await typesetOpinionHero(base, 'Data Privacy Is a Right, Not a Feature', '17 December 2026');
  assert(out.subarray(0, 4).toString('ascii') === 'RIFF' && out.subarray(8, 12).toString('ascii') === 'WEBP', 'typeset output is WebP');
  const meta = await sharp(out).metadata();
  assert(meta.width === 1280 && meta.height === 720, 'hero stays 1280x720');
  console.log('SELFTEST PASS: opinion-hero 5 checks (prompt, svg parts, date, webp, dimensions)');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  if (args.includes('--self-test')) await selfTest();
  else {
    const jsonArg = args[args.indexOf('--json') + 1];
    const res = await createOpinionHero(JSON.parse(jsonArg));
    console.log(JSON.stringify(res, null, 2));
    process.exit(res ? 0 : 1);
  }
}
