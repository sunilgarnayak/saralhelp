// Batch hero backfill for published posts missing heroes (no local drafts exist for them).
// Per post: createNewsHero (clean chain, zero-text) -> R2 -v7 keys -> WP media upload ->
// featured media -> prepend the exact publish.mjs sha-hero figure to content.
// Idempotent: skips posts whose content already has a sha-hero figure. Paced for CF free tier.
import { loadEnv } from 'file:///D:/project/website/agent/lib/env.mjs';
loadEnv();
import { readFileSync } from 'node:fs';

const { createNewsHero } = await import('file:///D:/project/website/agent/images/news-hero.mjs');
const { wpConfig, wpAuthHeader, uploadWpMedia, setFeaturedMedia } = await import('file:///D:/project/website/agent/publish/wp-media.mjs');
const { wpApi, fetchRelated } = await import('file:///D:/project/website/agent/publish/publish.mjs');
const cfg = wpConfig(); const auth = wpAuthHeader(cfg);
const decode = (s) => String(s || '').replace(/&amp;/g, '&').replace(/&#8217;|&rsquo;/g, "'").replace(/&#8216;|&lsquo;/g, "'").replace(/&#8220;|&ldquo;/g, '"').replace(/&#8221;|&rdquo;/g, '"').replace(/&#8211;|&ndash;/g, '–').replace(/&#8212;|&mdash;/g, '—').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n));

const cats = await wpApi('/wp-json/wp/v2/categories?per_page=100&_fields=id,slug', { base: cfg.base, auth });
const catById = Object.fromEntries(cats.map(c => [c.id, c.slug]));
const posts = await wpApi('/wp-json/wp/v2/posts?per_page=100&orderby=date&order=desc&_fields=id,slug,title,content,featured_media,categories,date', { base: cfg.base, auth });
const targets = posts.filter(p => !(p.content?.rendered || '').includes('sha-hero'));
console.log(`posts: ${posts.length}, need heroes: ${targets.length}`);

let ok = 0, skip = 0, fail = 0;
for (const p of targets) {
  const title = decode(p.title?.rendered || '');
  const a = {
    title, slug: p.slug,
    category_slug: catById[p.categories?.[0]] || 'top-stories',
    category_label: (catById[p.categories?.[0]] || 'top-stories').replace(/-/g, ' '),
    primary_keyword: title.slice(0, 50),
    image_keywords: [], image_subjects: [],
    publish_date_ist: p.date,
  };
  try {
    const hero = await createNewsHero(a, { fileTag: '-v7' });
    if (!hero) { console.log(`[${p.id}] SKIP no-hero-generated`); fail++; continue; }
    // WP media + featured (og:image + card grids)
    let mediaId = null;
    try {
      const r = await fetch(hero.url_hero, { signal: AbortSignal.timeout(30000) });
      if (r.ok) {
        const buf = Buffer.from(await r.arrayBuffer());
        const media = await uploadWpMedia({ buffer: buf, filename: `${p.slug}--hero.webp`, title, alt: hero.alt || title, caption: hero.caption || 'Illustration (AI-generated)' });
        await setFeaturedMedia({ postId: p.id, mediaId: media.id });
        mediaId = media.id;
      }
    } catch (e) { console.log(`[${p.id}] WARN media failed: ${String(e.message || e).slice(0, 90)}`); }
    // Embed the exact publish.mjs hero figure as the first .sha-grid slot (D-072: a figure prepended
    // before <article> rendered outside the article skin). Old-template posts have no grid: prepend.
    const fig = `<figure class="sha-hero"><img src="${hero.url_hero}" alt="${(hero.alt || title).replace(/"/g, '&quot;')}" width="${hero.width || 1280}" height="${hero.height || 720}" decoding="async" fetchpriority="high"></figure>`;
    const body = p.content?.rendered || '';
    const gi = body.indexOf('<header class="sha-card sha-title"');
    const content = gi >= 0 && body.includes('sh-article-art') ? body.slice(0, gi) + fig + '\n' + body.slice(gi) : fig + '\n' + body;
    const up = await wpApi(`/wp-json/wp/v2/posts/${p.id}`, { method: 'POST', body: { content }, base: cfg.base, auth });
    if (up?.id) { ok++; console.log(`[${p.id}] OK ${p.slug.slice(0, 40)} | ${hero.source_type} | media ${mediaId}`); }
    else { fail++; console.log(`[${p.id}] FAIL patch`); }
    await new Promise(r => setTimeout(r, 1200));
  } catch (e) { fail++; console.log(`[${p.id}] ERR ${String(e.message || e).slice(0, 120)}`); }
}
console.log(`done: ok=${ok} fail=${fail}`);
