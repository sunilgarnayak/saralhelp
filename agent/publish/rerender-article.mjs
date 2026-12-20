// Maintenance: re-render already-published posts from their draft JSONs into the current
// article template (D port) and update post_content via REST. Only touches posts that have
// a draft with wp_post_id + status published; never changes title/slug/status.
// Usage: node agent/publish/rerender-article.mjs [slug ...]   (no args = all eligible drafts)
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { REPO_ROOT } from '../lib/env.mjs';
import { loadConfig } from '../lib/config.mjs';
import { wpConfig, wpAuthHeader } from './wp-media.mjs';
import { wpApi, renderArticleHtml, fetchRelated, diagramFromLegacySvg } from './publish.mjs';
import { validateArticle } from '../validate/validate.mjs';

const only = process.argv.slice(2);
const dir = join(REPO_ROOT, 'state', 'drafts');
const drafts = readdirSync(dir).filter((f) => f.endsWith('.json') && !f.endsWith('.image.json'));
const cfg = wpConfig(); const auth = wpAuthHeader(cfg);
let done = 0, skipped = 0;

for (const f of drafts) {
  try {
    const d = JSON.parse(readFileSync(join(dir, f), 'utf8'));
    if (!d.wp_post_id || d.status !== 'published') { skipped++; continue; }
    if (only.length && !only.some((s) => d.slug.includes(s))) continue;
    const imgPath = join(dir, f.replace(/\.json$/i, '.image.json'));
    try { const img = JSON.parse(readFileSync(imgPath, 'utf8')); if (img.hero_image) d.hero_image = img.hero_image; } catch {}
    // hero_image stays the sidecar's url_hero: the hero files are AI-newsroom-owned and rotate
    // (v4 typographic cards -> clean variants); WP featured media may lag behind the sidecar.
    d.category_label = d.category_label || loadConfig('categories').categories.find((c) => c.slug === d.category_slug)?.label || 'News';
    // Legacy drafts stored an ad-hoc model SVG; migrate visible text to a structured diagram
    // before the validation gate (same rule as publishDraft).
    if (!d.diagram && d.svg_diagram_html) {
      const migrated = diagramFromLegacySvg(d.svg_diagram_html);
      if (migrated) { d.diagram = migrated; delete d.svg_diagram_html; }
    }
    const catCfg = loadConfig('categories').categories.find((c) => c.slug === d.category_slug) || {};
    const gate = validateArticle(d, { category: d.category_slug, ymyl: d.ymyl, word_range: catCfg.word_range });
    // Published text can't be rewritten here: the word-count target is a generation rule, so only
 // structural/template errors block a re-render.
 const blocking = gate.errors.filter((e) => !/^article word count/.test(e));
 if (blocking.length) { console.log(`${f}: SKIP invalid article (${blocking.slice(0, 4).join('; ')})`); skipped++; continue; }
    // fresh related-posts data at re-render time
    try {
      const cats = await wpApi('/wp-json/wp/v2/categories?slug=' + encodeURIComponent(d.category_slug), { base: cfg.base, auth });
      d._related = Array.isArray(cats) && cats[0]?.id
        ? await fetchRelated({ base: cfg.base, auth, categoryId: cats[0].id, excludeId: d.wp_post_id })
        : [];
    } catch { d._related = []; }
    const html = renderArticleHtml(d);
    await wpApi(`/wp-json/wp/v2/posts/${d.wp_post_id}`, { method: 'POST', body: { content: html }, base: cfg.base, auth });
    console.log(`rerendered post ${d.wp_post_id} (${d.slug}) -> ${html.length} bytes, related=${d._related.length}`);
    done++;
  } catch (e) {
    console.log(`${f}: FAIL ${String(e.message || e).slice(0, 180)}`);
  }
}
console.log(`done=${done} skipped=${skipped}`);
