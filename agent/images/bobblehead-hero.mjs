#!/usr/bin/env node
// SaralHelp bobblehead hero — for politician / celebrity stories.
// A collectible bobblehead figurine (generic role-based character, never a real
// person's likeness) photographed against a story-suited background, generated
// via NVIDIA FLUX, then the headline is typeset over it like the news hero.
// Output is WebP (hero/thumb) + JPEG OG, uploaded to R2 under media/heroes/.
// Any failure returns null so callers fall back to the normal news/opinion hero.
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { REPO_ROOT, loadEnv } from '../lib/env.mjs';
import { generateFluxImage, FLUX_WIDTH, FLUX_HEIGHT } from './nvidia-flux.mjs';
import { typesetHeadline, storyImageDetails, joinFittingParts } from './news-hero.mjs';
import { putR2Object, r2Config, r2Ready } from '../lib/r2.mjs';

loadEnv();

const sha256 = (s) => createHash('sha256').update(s).digest('hex');
const loadJson = (p, fallback) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return fallback; } };
const saveJson = (p, obj) => { mkdirSync(join(p, '..'), { recursive: true }); writeFileSync(p, JSON.stringify(obj, null, 2) + '\n'); };
const slugify = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 80).replace(/^-|-$/g, '') || 'bobblehead';

const ROLE_PATTERNS = [
  [/prime minister/i, 'prime minister'],
  [/chief minister/i, 'chief minister'],
  [/deputy chief minister|deputy pm/i, 'deputy chief minister'],
  [/vice[- ]president/i, 'vice president'],
  [/governor/i, 'governor'],
  [/president/i, 'national leader'],
  [/opposition leader|leader of the opposition/i, 'opposition leader'],
  [/minister/i, 'government minister'],
  [/member of parliament|parliamentarian|\bMP\b/i, 'member of parliament'],
  [/MLA|legislator|senator|mayor|councillor/i, 'elected representative'],
  [/party (president|leader|chief)/i, 'party leader'],
  [/ambassador|diplomat|foreign secretary/i, 'senior diplomat'],
  [/film actor|movie actor/i, 'film actor'],
  [/actress|film star|movie star|superstar/i, 'film actor'],
  [/actor|celebrity|singer|musician|filmmaker|director/i, 'celebrity entertainer'],
  [/cricketer|footballer|sportsperson|athlete|olympian|medallist|medalist/i, 'sportsperson'],
];

function storyText(article) {
  const a = article || {};
  return [
    a.title, a.primary_keyword, a.image_alt_hint,
    ...(Array.isArray(a.image_keywords) ? a.image_keywords : []),
    ...(Array.isArray(a.tags) ? a.tags : []),
    a.direct_answer, a.lead_thesis,
  ].filter(Boolean).join(' ');
}

// The role phrase a generic bobblehead should personify, or null when the story
// is not centred on a politician/celebrity-type public figure.
export function publicFigureRole(article) {
  const text = storyText(article);
  for (const [re, role] of ROLE_PATTERNS) if (re.test(text)) return role;
  return null;
}

export function isPublicFigureStory(article) {
  return publicFigureRole(article) !== null;
}

function suitedBackground(article, role) {
  const cat = String(article?.category_slug || '');
  const text = storyText(article).toLowerCase();
  if (cat === 'entertainment' || cat === 'culture-entertainment' || /film|cinema|actor|singer|award|premiere/.test(text)) {
    return 'a glamorous cinema premiere stage with soft spotlights and a plain unbranded backdrop softly blurred behind it';
  }
  if (cat === 'sports' || cat === 'global-sports' || /cricket|stadium|match|tournament|sport/.test(text)) {
    return 'a floodlit sports stadium softly blurred in the background with gentle crowd bokeh';
  }
  if (/court|judge|hearing|tribunal/.test(text)) {
    return 'grand stone court and government buildings softly blurred in the background, morning light';
  }
  if (/rally|election|campaign|passport|visa/.test(text) && !/parliament|assembly|minister/.test(text)) {
    return 'a public rally stage with microphones and plain blank banners softly blurred behind it';
  }
  return 'grand parliament and government buildings softly blurred in the background, warm morning light';
}

export function buildBobbleheadPrompt(input) {
  const a = typeof input === 'string' ? { title: input } : (input || {});
  const t = String(a.title || '').replace(/\s+/g, ' ').trim().slice(0, 160);
  const role = publicFigureRole(a) || 'public figure';
  const background = suitedBackground(a, role);
  const head = `Ultra high quality photograph of a collectible hand-painted vinyl bobblehead figurine representing a generic ${role}, 16:9 full-bleed studio product photography. The figurine has an oversized glossy head with a simple invented cartoon face (not any real person), a small formal body in a dark suit with a plain tie, standing confidently on a round polished wooden pedestal base.`;
  const tail = ` Background suited to the story: ${background}. Shallow depth of field, sharp focus on the figurine, soft cinematic studio lighting, rich realistic colours, glossy painted vinyl texture, premium collectible-doll product shot. Strict rules: the character is generic and role-based only — no likeness of any real politician, celebrity or private person, no recognisable face; absolutely no text, lettering, typography, numbers, logos, party symbols, flags, emblems, seals, readable signs, banners with words, watermarks or brand names anywhere; no photorealistic human, no cartoon flat illustration style, no CGI game-render look, no distorted hands, no extra limbs. It must look like a real photograph of a physical bobblehead doll on display.`;
  const brief = joinFittingParts(
    storyImageDetails(a),
    ` Story details to reflect in pose, props and setting (not the headline alone): `,
    Math.max(0, 2000 - head.length - tail.length),
  );
  return head + brief + tail;
}

/**
 * Generate one bobblehead hero for a politician/celebrity story.
 * Returns hero_image (same shape as news-hero) or null on any failure.
 */
export async function createBobbleheadHero(article, opts = {}) {
  const title = String(article?.title || '').trim();
  const slug = String(article?.slug || '').trim();
  if (!title || !slug || !isPublicFigureStory(article)) return null;
  const fileSlug = slugify(title) || slug;
  const cachePath = opts.paths?.newsHeroes || join(REPO_ROOT, 'state', 'news-heroes.json');
  const cache = loadJson(cachePath, { entries: {} });
  const key = sha256(`bobblehead|${slug}|${title}`);
  if (cache.entries?.[key]?.hero_image) return cache.entries[key].hero_image;

  const prompt = buildBobbleheadPrompt(article);
  const gen = await (opts.generateImage || generateFluxImage)({ prompt, width: FLUX_WIDTH, height: FLUX_HEIGHT, ...(opts.generateOpts || {}) }).catch(() => null);
  if (!gen?.ok || !gen.buffer) { console.error('bobblehead-hero: generation unavailable:', gen?.reason || 'unknown'); return null; }

  let hero, thumb, og;
  try {
    hero = await typesetHeadline(gen.buffer, title);
    // Ultra quality hero WebP re-encode at q92 (typesetHeadline emits q90; keep its layout, raise fidelity).
    hero = await sharp(hero).webp({ quality: 92, effort: 6 }).toBuffer();
    thumb = await sharp(gen.buffer).resize(400, 225, { fit: 'cover' }).webp({ quality: 72 }).toBuffer();
    og = await sharp(hero).resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 88, progressive: true, mozjpeg: true }).toBuffer();
  } catch (e) { console.error('bobblehead-hero: typeset failed:', String(e.message || e).slice(0, 160)); return null; }

  const cfg = opts.cfg || r2Config();
  try {
    const localDir = join(cfg.mediaLocalDir, 'heroes');
    mkdirSync(localDir, { recursive: true });
    writeFileSync(join(localDir, `${fileSlug}--hero.webp`), hero);
    writeFileSync(join(localDir, `${fileSlug}--thumb.webp`), thumb);
    writeFileSync(join(localDir, `${fileSlug}--og.jpg`), og);
  } catch (e) { console.error('bobblehead-hero: local stage skipped:', String(e.message || e).slice(0, 120)); }

  const hero_image = {
    id: `bobblehead-hero-${slug}`, source_type: 'ai_bobblehead',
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
  if (!cfg.mediaBaseUrl || !r2.ok) { console.error('bobblehead-hero: not published to R2:', r2.reason || 'no MEDIA_BASE_URL'); return null; }

  cache.entries = cache.entries || {};
  cache.entries[key] = { hero_image, at: new Date().toISOString() };
  try { saveJson(cachePath, cache); } catch {}
  return hero_image;
}

// ---------- self-test (no network; synthetic base image) ----------
async function selfTest() {
  const assert = (cond, msg) => { if (!cond) throw new Error('SELFTEST FAIL: ' + msg); };

  assert(publicFigureRole({ title: 'Prime Minister addresses parliament on the budget' }) === 'prime minister', 'detects prime minister');
  assert(publicFigureRole({ title: 'Chief Minister launches flood relief scheme', tags: ['relief'] }) === 'chief minister', 'detects chief minister');
  assert(publicFigureRole({ title: 'Film actor wins national award for latest role' }) === 'film actor', 'detects film actor');
  assert(publicFigureRole({ title: 'RBI holds repo rate at 6.5 percent', direct_answer: 'The Reserve Bank kept rates unchanged.' }) === null, 'non-person story not flagged');

  const rich = buildBobbleheadPrompt({
    title: 'Prime Minister launches new highway corridor in Odisha',
    category_slug: 'politics',
    primary_keyword: 'Prime Minister highway Odisha',
    image_keywords: ['highway inauguration', 'ribbon cutting'],
    tags: ['infrastructure'],
    image_alt_hint: 'A politician bobblehead figurine at a highway inauguration with ribbon and traffic cones, generic character',
    direct_answer: 'The Prime Minister inaugurated a six-lane coastal highway corridor linking Paradip port to the industrial belt.',
    key_takeaways: ['The corridor cuts freight transit time by about a third'],
  });
  assert(rich.length <= 2000, 'rich bobblehead prompt <= 2000 chars, got ' + rich.length);
  for (const term of ['bobblehead figurine', 'generic prime minister', 'oversized glossy head', 'round polished wooden pedestal', 'parliament', 'no likeness of any real politician', 'no text, lettering, typography', 'no photorealistic human', 'highway inauguration', 'six-lane coastal highway']) {
    assert(rich.toLowerCase().includes(term.toLowerCase()), 'bobblehead prompt contains ' + term);
  }

  const fortified = await sharp({ create: { width: FLUX_WIDTH, height: FLUX_HEIGHT, channels: 3, background: '#334155' } }).jpeg().toBuffer();
  const out = await typesetHeadline(fortified, 'Prime Minister launches highway corridor');
  const webp92 = await sharp(out).webp({ quality: 92, effort: 6 }).toBuffer();
  assert(webp92.subarray(0, 4).toString('ascii') === 'RIFF' && webp92.subarray(8, 12).toString('ascii') === 'WEBP', 'bobblehead hero output is WebP');
  const meta = await sharp(webp92).metadata();
  assert(meta.width === 1280 && meta.height === 720, 'bobblehead hero stays 1280x720');

  console.log('SELFTEST PASS: bobblehead-hero checks (role detection, rich prompt, no-likeness rules, webp, dimensions)');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  if (args.includes('--self-test')) await selfTest();
  else {
    const jsonArg = args[args.indexOf('--json') + 1];
    const res = await createBobbleheadHero(JSON.parse(jsonArg));
    console.log(JSON.stringify(res, null, 2));
    process.exit(res ? 0 : 1);
  }
}
