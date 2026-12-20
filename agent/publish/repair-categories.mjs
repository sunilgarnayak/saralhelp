// Region-lock repair for published posts (owner directive 2026-12-20, D-072): re-tags posts that sit on
// the wrong side of the India <-> International category lock via WP REST (category reassignment only;
// no content/title/date changes). Default = dry run; pass --apply to write. Re-runnable (idempotent).
// Run: node agent/publish/repair-categories.mjs [--apply] [--out=<json path>]
import { writeFileSync } from 'node:fs';
import { loadEnv } from '../lib/env.mjs';
import { wpConfig, wpAuthHeader } from './wp-media.mjs';
import { wpApi } from './publish.mjs';
import { enforceRegion } from '../lib/region.mjs';

loadEnv();
const APART = process.argv.includes('--apply');
const outArg = process.argv.find((a) => a.startsWith('--out='));
const cfg = wpConfig(); const auth = wpAuthHeader(cfg);
const cats = await wpApi('/wp-json/wp/v2/categories?per_page=100&_fields=id,slug,name', { base: cfg.base, auth });
const byId = new Map(cats.map((c) => [c.id, c.slug]));
const bySlug = new Map(cats.map((c) => [c.slug, c.id]));
const posts = [];
for (let page = 1; page < 50; page++) {
  const batch = await wpApi(`/wp-json/wp/v2/posts?per_page=100&page=${page}&orderby=date&order=desc&_fields=id,slug,title,excerpt,categories`, { base: cfg.base, auth });
  if (!Array.isArray(batch) || !batch.length) break;
  posts.push(...batch);
  if (batch.length < 100) break;
}
const decode = (s) => String(s || '').replace(/<[^>]*>/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#8217;|&rsquo;/g, "'").replace(/&#8211;|&ndash;/g, '-').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const plan = [];
for (const p of posts) {
  const cur = (p.categories || []).map((id) => byId.get(id)).filter(Boolean);
  if (!cur.length) continue;
  const title = decode(p.title?.rendered), summary = decode(p.excerpt?.rendered);
  const from = cur[0];
  const to = enforceRegion(from, { title, summary });
  if (to !== from && bySlug.has(to)) plan.push({ id: p.id, slug: p.slug, title: title.slice(0, 90), from, to, cats: cur });
}
// Replace only the drifting category; keep the post's other (region-neutral) categories, e.g. top-stories.
const nextCats = (c) => [...new Set([c.to, ...c.cats.filter((x) => x !== c.from && x !== c.to)])].map((s) => bySlug.get(s)).filter(Boolean);
console.log(`posts scanned: ${posts.length}; planned changes: ${plan.length}${APART ? ' (APPLY)' : ' (dry run)'}`);
const counts = {};
for (const c of plan) {
  const k = `${c.from} -> ${c.to}`; counts[k] = (counts[k] || 0) + 1;
  console.log(`  ${c.id} [${c.from} -> ${c.to}]${c.cats.length > 1 ? ' (had ' + c.cats.join(',') + ' -> ' + nextCats(c).map((id) => byId.get(id)).join(',') + ')' : ''} ${c.title}`);
}
console.log('summary: ' + JSON.stringify(counts));
const result = { at: new Date().toISOString(), scanned: posts.length, planned: plan.length, applied: 0, failed: [], changes: plan.map((c) => ({ ...c, ok: null })) };
if (APART) {
  for (const c of result.changes) {
    try { c.next = nextCats(c); await wpApi(`/wp-json/wp/v2/posts/${c.id}`, { method: 'POST', body: { categories: c.next }, base: cfg.base, auth }); c.ok = true; result.applied++; await new Promise((r) => setTimeout(r, 300)); }
    catch (e) { c.ok = false; c.error = String(e.message || e).slice(0, 140); result.failed.push({ id: c.id, error: c.error }); console.log(`FAIL ${c.id}: ${c.error}`); }
  }
  console.log(`applied: ok=${result.applied} fail=${result.failed.length}`);
}
if (outArg) writeFileSync(outArg.slice(6), JSON.stringify(result, null, 1));
