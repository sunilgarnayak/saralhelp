// WordPress REST media helpers — Blueprint v2 §13.7 (featured media via WP_BASE_URL / WP_USER / WP_APP_PASSWORD).
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadEnv } from '../lib/env.mjs';

export function wpConfig() {
  loadEnv();
  return {
    base: (process.env.WP_BASE_URL || '').replace(/\/+$/, ''),
    user: process.env.WP_USER || '',
    password: (process.env.WP_APP_PASSWORD || '').trim(),
  };
}

export function wpAuthHeader(cfg = wpConfig()) {
  if (!cfg.base || !cfg.user || !cfg.password) throw new Error('WP_BASE_URL / WP_USER / WP_APP_PASSWORD missing');
  return 'Basic ' + Buffer.from(`${cfg.user}:${cfg.password}`).toString('base64');
}

export async function uploadWpMedia({ file, buffer, filename, title, alt, caption, mime, cfg = wpConfig(), fetchImpl = fetch } = {}) {
  const auth = wpAuthHeader(cfg);
  const bytes = buffer || (file ? readFileSync(file) : null);
  if (!bytes) throw new Error('uploadWpMedia requires file or buffer');
  const name = filename || (file ? basename(file) : 'image.jpg');
  const type = mime || (/\.png$/i.test(name) ? 'image/png' : /\.webp$/i.test(name) ? 'image/webp' : 'image/jpeg');
  const form = new FormData();
  form.append('file', new Blob([bytes], { type }), name);
  if (title) form.append('title', title);
  if (alt) form.append('alt_text', alt);
  if (caption) form.append('caption', caption);
  const res = await fetchImpl(`${cfg.base}/wp-json/wp/v2/media`, { method: 'POST', headers: { authorization: auth, accept: 'application/json' }, body: form });
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = null; }
  if (!res.ok) throw new Error(`WP media upload -> ${res.status} ${(json?.message || text).slice(0, 200)}`);
  const id = json?.id;
  if (!id) throw new Error('WP media upload returned no id');
  if (alt || caption || title) {
    const patch = {};
    if (alt) patch.alt_text = alt;
    if (caption) patch.caption = caption;
    if (title) patch.title = title;
    await fetchImpl(`${cfg.base}/wp-json/wp/v2/media/${id}`, {
      method: 'POST',
      headers: { authorization: auth, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(patch),
    }).catch(() => {});
  }
  return { id, source_url: json?.source_url || null, title: title || json?.title?.rendered || name };
}

export async function setFeaturedMedia({ postId, mediaId, cfg = wpConfig(), fetchImpl = fetch } = {}) {
  const auth = wpAuthHeader(cfg);
  const res = await fetchImpl(`${cfg.base}/wp-json/wp/v2/posts/${postId}`, {
    method: 'POST',
    headers: { authorization: auth, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ featured_media: Number(mediaId) }),
  });
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = null; }
  if (!res.ok) throw new Error(`WP set featured_media -> ${res.status} ${(json?.message || text).slice(0, 200)}`);
  return { ok: true, postId: json?.id ?? postId, featured_media: json?.featured_media ?? mediaId, link: json?.link || null };
}

// CLI: node agent/publish/wp-media.mjs --file <path> [--post-id N] [--alt "..."] [--caption "..."] [--title "..."]
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
  const file = arg('--file');
  if (!file) { console.error('usage: node agent/publish/wp-media.mjs --file <path> [--post-id N] [--alt ...] [--caption ...]'); process.exit(2); }
  const media = await uploadWpMedia({ file, alt: arg('--alt'), caption: arg('--caption'), title: arg('--title') });
  let featured = null;
  const postId = arg('--post-id');
  if (postId) featured = await setFeaturedMedia({ postId, mediaId: media.id });
  console.log(JSON.stringify({ media_id: media.id, source_url: media.source_url, featured_media: featured?.featured_media ?? null }));
}
