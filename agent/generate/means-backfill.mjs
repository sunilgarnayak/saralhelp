// means-backfill.mjs — generate the "What it means for you" card block for published posts
// that have no _sh_card meta yet, via NVIDIA NIM (prompt-m-means.md), and write it to WP.
// Sports/entertainment categories are excluded (cards never show the block there).
//
// Usage (from D:\project\website):
//   node agent/generate/means-backfill.mjs --selftest
//   node agent/generate/means-backfill.mjs --dry --limit 3        (generate + print, no write)
//   node agent/generate/means-backfill.mjs --limit 12             (first real batch)
//   node agent/generate/means-backfill.mjs                        (all missing posts)
// Resumable: posts that already have _sh_card are skipped (unless --force).
import { pathToFileURL } from 'node:url';
import { loadEnv } from '../lib/env.mjs';
import { nimChat, ULTRA_MODEL, LIGHTNING_MODEL } from '../lib/nvidia.mjs';

const MEANS_MODELS = [LIGHTNING_MODEL, 'nvidia/nemotron-3.5-super-vl-120b-a12b', ULTRA_MODEL];   // ultra last: DEGRADED on NIM 2026-12-20
const SKIP_SLUGS = new Set(['sports', 'global-sports', 'entertainment', 'culture-entertainment']);
const PROMPT_FILE = new URL('../prompts/prompt-m-means.md', import.meta.url);
const CONTENT_CHARS = 6000;
const CONCURRENCY = 4;   // 6 caused NIM throttling (observed 2026-12-20); house cap is 6

// Impact lens per bucket: the citizen angle every point must answer. Buckets must stay
// in sync with MEANS_LABEL in wp/news-feed.js (the card shows the matching label).
const LENS = {
  money: ['economy', 'finance-tax', 'mf-insurance', 'stock-market', 'global-economy-markets', 'company-news'],
  rules: ['schemes-policy', 'india-civic', 'politics'],
  career: ['education-jobs'],
  data: ['tech-ai', 'tech-cyber'],
  world: ['international', 'geopolitics-conflict', 'us-americas', 'asia-neighbourhood'],
  climate: ['climate-science'],
  weather: ['travel-weather'],
  ritual: ['horoscope-panchang'],
  opinion: ['opinion', 'opinion-explainers'],
};
const LENS_ANGLE = {
  money: 'household money: prices, EMIs and loan rates, tax outgo, savings, insurance, jobs; include the one practical action (rate to check, deadline, document) when the article supports it',
  rules: "the citizen's rights and services: eligibility, deadlines, documents, where to apply, what service changes, grievance options; name the portal or office when the article does",
  career: 'students and job-seekers: exams, vacancies, fees, deadlines, skills, application steps',
  data: "the reader's devices, accounts and privacy: what to change, what to watch for, scam patterns, settings",
  world: 'how the event reaches an Indian household: fuel, imports, gold, jobs, travel, security; skip the geopolitics lecture, state the domestic stake',
  climate: 'physical local impact: weather, water, air, crops, infrastructure, plus one preparedness step',
  weather: 'safety and disruption for the coming days: travel, outdoor work, crops, health; one concrete precaution',
  ritual: 'practical use today: timings, observance, city-specific facts from the article; no predictions beyond it',
  opinion: "the one argument that could change the reader's mind, stated as a checkable claim grounded in the article",
};

function lensFor(slugs) {
  const s = slugs || [];
  for (const [key, list] of Object.entries(LENS)) if (s.some((x) => list.includes(x))) return LENS_ANGLE[key];
  return 'the most concrete practical effect for an ordinary Indian household';
}

const args = new Set(process.argv.slice(2));
const argNum = (name) => {
  const i = process.argv.indexOf('--' + name);
  return i > -1 ? Number(process.argv[i + 1]) || 0 : 0;
};
const DRY = args.has('--dry');
const FORCE = args.has('--force');
const IDS = (process.argv.find((a) => a.startsWith('--ids=')) || '').split('=')[1]?.split(',').map(Number).filter(Boolean) || [];
const LIMIT = argNum('limit');

const stripHtml = (html) => String(html || '')
  .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/This section holds placeholder text[\s\S]*$/i, ' ')   // layout-preview stubs: keep only the real lede
  .replace(/&#8217;|&rsquo;|&#8216;|&lsquo;/g, "'").replace(/&#8220;|&#8221;|&ldquo;|&rdquo;/g, '"')
  .replace(/&#8211;|&ndash;/g, '\u2013').replace(/&#8212;|&mdash;/g, '\u2014')
  .replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&#(\d+);/g, (_, n) => { try { return String.fromCodePoint(Number(n)); } catch { return ' '; } })
  .replace(/\s+/g, ' ')
  .trim();

// Extract + validate the model JSON. Returns {means_for_you, points} or {error, retryable}.
export function parseMeans(raw) {
  const m = String(raw || '').match(/\{[\s\S]*\}/);
  if (!m) return { error: 'no JSON object in response' };
  let j;
  try { j = JSON.parse(m[0]); } catch (e) { return { error: 'invalid JSON: ' + e.message, retryable: true }; }
  const means = typeof j.means_for_you === 'string' ? j.means_for_you.trim().replace(/\s+/g, ' ') : '';
  let pts = Array.isArray(j.points) ? j.points.filter((x) => typeof x === 'string').map((x) => x.trim().replace(/\.+$/, '').replace(/\s+/g, ' ')).filter(Boolean) : [];
  pts = [...new Set(pts)].slice(0, 3);
  if (!means) return { error: 'missing means_for_you', retryable: true };
  if (means.length > 110) return { error: `means_for_you ${means.length} chars (>110)`, retryable: true };
  if (pts.length !== 3) return { error: `expected 3 points, got ${pts.length}`, retryable: true };
  const long = pts.find((p) => p.length > 42 || p.includes('\n'));
  if (long) return { error: `point too long (${long.length} chars; one card line is ~40) or multi-line`, retryable: true };
  return { value: { means_for_you: means, points: pts } };
}

async function wp(env, path, opts = {}) {
  const base = String(env.WP_BASE_URL || '').replace(/\/+$/, '');
  const auth = 'Basic ' + Buffer.from(env.WP_USER + ':' + env.WP_APP_PASSWORD).toString('base64');
  const r = await fetch(base + path, { ...opts, headers: { authorization: auth, accept: 'application/json', ...(opts.body ? { 'content-type': 'application/json' } : {}), ...(opts.headers || {}) } });
  if (!r.ok) throw new Error(`WP ${path} -> ${r.status} ${(await r.text()).slice(0, 200)}`);
  return r.json();
}

async function generateOne(prompt, post) {
  const article = stripHtml(post.content?.rendered).slice(0, CONTENT_CHARS);
  const user = `headline: ${stripHtml(post.title?.rendered)}\ncategories: ${(post._cats || []).join(', ')}\nimpact lens: write every line for ${lensFor(post._cats)}\ndek: ${stripHtml(post.excerpt?.rendered).slice(0, 180)}\n\narticle:\n${article}`;
  const errs = [];
  for (const model of MEANS_MODELS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const tag = `${model.split('/').pop()}#${attempt}`;
      try {
        const raw = await nimChat(model, [
          { role: 'system', content: 'You are an editor at SaralHelp, an Indian news explainer site. You write compact, strictly factual card copy. Return only the JSON asked for.' },
          { role: 'user', content: prompt + '\n\n' + user + (attempt ? '\n\nREMINDER: your previous output was rejected. Return ONLY valid JSON; every point must be 5-7 words on a single line of at most 42 characters.' : '') },
        ], { temperature: 0.2, max_tokens: 1200, timeoutMs: 90000, chat_template_kwargs: { thinking: false } });   // house pattern: content-only, no thinking trace (lib/ai.mjs)
        const res = parseMeans(raw);
        if (res.value) return res.value;
        errs.push(`${tag}: ${res.error}`);
      } catch (e) { errs.push(`${tag}: ${String(e.message).slice(0, 120)}`); }
    }
  }
  throw new Error(errs.join(' | ') || 'generation failed');
}

async function pool(items, n, fn) {
  const queue = items.slice();
  const workers = Array.from({ length: Math.min(n, queue.length) }, async () => {
    while (queue.length) await fn(queue.shift());
  });
  await Promise.all(workers);
}

export async function selftest() {
  const ok = parseMeans('{"means_for_you":"Fine.","points":["One","Two","Three"]}');
  console.assert(ok.value && ok.value.points.length === 3, 'valid JSON parses');
  const fenced = parseMeans('```json\n{"means_for_you":"x","points":["a","b","c"]}\n```');
  console.assert(fenced.value, 'fenced JSON parses');
  const long = parseMeans('{"means_for_you":"m","points":["' + 'x'.repeat(90) + '","b","c"]}');
  console.assert(long.retryable && !long.value, 'over-long point rejected as retryable');
  const html = stripHtml('<p>Hello &#8216;world&#8217; &amp; friends</p><script>bad()</script>');
  console.assert(html === "Hello 'world' & friends", 'html stripped: ' + JSON.stringify(html));
  console.log('selftest done');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (args.has('--selftest')) { await selftest(); process.exit(0); }
  loadEnv();
  const env = process.env;
  const prompt = (await import('node:fs')).readFileSync(PROMPT_FILE, 'utf8');
  const cats = await wp(env, '/wp-json/wp/v2/categories?per_page=100&_fields=id,slug');
  const slugOf = Object.fromEntries(cats.map((c) => [c.id, c.slug]));
  const posts = [];
  for (let page = 1; ; page++) {
    const chunk = await wp(env, `/wp-json/wp/v2/posts?per_page=100&page=${page}&orderby=date&order=desc&_fields=id,categories,meta`);
    posts.push(...chunk);
    if (chunk.length < 100) break;
  }
  let targets = posts.filter((p) => !(p.categories || []).some((id) => SKIP_SLUGS.has(slugOf[id])));
  if (IDS.length) targets = targets.filter((p) => IDS.includes(p.id));
  if (!FORCE) targets = targets.filter((p) => !(p.meta && p.meta._sh_card));
  if (LIMIT) targets = targets.slice(0, LIMIT);
  console.log(`posts: ${posts.length}, eligible: ${targets.length}${DRY ? ' (dry run)' : ''}`);
  let ok = 0, fail = 0, done = 0;
  await pool(targets, CONCURRENCY, async (p) => {
    done++;
    const tag = `[${done}/${targets.length}] post ${p.id}`;
    try {
      const full = await wp(env, `/wp-json/wp/v2/posts/${p.id}?_fields=id,content,title,excerpt,categories`);
      full._cats = (full.categories || p.categories || []).map((id) => slugOf[id]).filter(Boolean);
      const card = await generateOne(prompt, full);
      if (!DRY) {
        await wp(env, `/wp-json/wp/v2/posts/${p.id}`, { method: 'PUT', body: JSON.stringify({ meta: { _sh_card: JSON.stringify({ headline_seo: stripHtml(full.title?.rendered), dek: stripHtml(full.excerpt?.rendered).slice(0, 180), means_for_you: card.means_for_you, points: card.points }) } }) });
      }
      ok++;
      console.log(`${tag} OK  ${card.points.map((x) => x.length + 'ch').join('/')} | ${card.points[0]}`);
    } catch (e) {
      fail++;
      console.log(`${tag} FAIL ${String(e.message).slice(0, 160)}`);
    }
  });
  console.log(`done: ${ok} written${DRY ? ' (dry — nothing saved)' : ''}, ${fail} failed`);
}
