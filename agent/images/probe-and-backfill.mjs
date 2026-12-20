// WAF-calm hero healer: probe media POST; when unblocked, backfill heroes + featured media.
// Idempotent (skips sha-hero posts); lockfile prevents overlapping runs; exits 0 quietly when blocked.
import { loadEnv } from 'file:///D:/project/website/agent/lib/env.mjs';
loadEnv();
import { readFileSync, writeFileSync, existsSync, unlinkSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const env = Object.fromEntries(readFileSync('D:/project/website/.env', 'utf8').split(/\r?\n/).filter(l => /^[A-Z_0-9]+=/.test(l)).map(l => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1)]));
const auth = 'Basic ' + Buffer.from(`${env.WP_USER}:${env.WP_APP_PASSWORD}`).toString('base64');
const LOCK = 'D:/project/website/state/backfill.lock';

// Lock: skip if a run finished <25 min ago (still running = mtime fresh).
if (existsSync(LOCK)) {
  const age = Date.now() - statSync(LOCK).mtimeMs;
  if (age < 25 * 60 * 1000) { console.log('locked, skip'); process.exit(0); }
  unlinkSync(LOCK);
}
writeFileSync(LOCK, String(Date.now()));

// Probe: upload a 1x1 png. 403/429 = still blocked -> exit quietly.
const px = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const fd = new FormData();
fd.append('file', new Blob([px], { type: 'image/png' }), 'probe-heal.png');
const probe = await fetch(`${env.WP_BASE_URL}/wp-json/wp/v2/media`, { method: 'POST', headers: { authorization: auth }, body: fd });
const pj = await probe.json().catch(() => null);
if (!probe.ok) { console.log('WAF still blocking media POST:', probe.status); process.exit(0); }
if (pj?.id) { await fetch(`${env.WP_BASE_URL}/wp-json/wp/v2/media/${pj.id}?force=true`, { method: 'DELETE', headers: { authorization: auth } }).catch(() => {}); }
console.log('WAF clear - running backfill');

// Hero backfill (idempotent) then featured-media healer for posts with a content hero but no featured.
try {
  const out = execFileSync(process.execPath, ['agent/images/backfill-heroes.mjs'], { cwd: 'D:/project/website', timeout: 40 * 60 * 1000, encoding: 'utf8' });
  console.log(out.split('\n').filter(l => !l.startsWith('[') || l.includes('OK') || l.includes('FAIL')).slice(-12).join('\n'));
} catch (e) { console.log('backfill err:', String(e.message || e).slice(0, 200)); }

const { wpConfig, wpAuthHeader, uploadWpMedia, setFeaturedMedia } = await import('file:///D:/project/website/agent/publish/wp-media.mjs');
const cfg = wpConfig(); const authH = wpAuthHeader(cfg);
const posts = await (await fetch(`${cfg.base}/wp-json/wp/v2/posts?per_page=100&orderby=date&order=desc&_fields=id,slug,content,featured_media`, { headers: { authorization: authH } })).json();
const needMedia = posts.filter(p => !p.featured_media && (p.content?.rendered || '').includes('sha-hero'));
console.log('posts missing featured media:', needMedia.length);
for (const p of needMedia) {
  const m = (p.content?.rendered || '').match(/<figure class="sha-hero"><img src="([^"]+)"/);
  if (!m) continue;
  try {
    const buf = Buffer.from(await (await fetch(m[1], { signal: AbortSignal.timeout(30000) })).arrayBuffer());
    const media = await uploadWpMedia({ buffer: buf, filename: `media-${p.id}-hero.webp`, title: p.slug.slice(0, 40), alt: p.slug.replace(/-/g, ' '), caption: 'Illustration (AI-generated)' });
    await setFeaturedMedia({ postId: p.id, mediaId: media.id });
    console.log(`[${p.id}] featured OK ${media.id}`);
    await new Promise(r => setTimeout(r, 2500));
  } catch (e) { console.log(`[${p.id}] media err:`, String(e.message || e).slice(0, 90)); }
}
unlinkSync(LOCK);
console.log('healer done');
