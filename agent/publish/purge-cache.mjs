// Cloudflare cache purge helper — Blueprint v2 §1.2, §4.2 Step 8.
// Uses CF_API_TOKEN (must be a Cache-Purge-only scoped token) + CF_ZONE_ID.
import { pathToFileURL } from 'node:url';
import { loadEnv } from '../lib/env.mjs';

export async function purgeCloudflare(urls = [], cfg = null, fetchImpl = fetch) {
  if (!cfg) {
    loadEnv();
    cfg = { token: process.env.CF_API_TOKEN || '', zoneId: process.env.CF_ZONE_ID || '' };
  }
  if (!cfg.token || !cfg.zoneId) return { ok: false, skipped: true, reason: 'missing_cf_credentials (CF_API_TOKEN / CF_ZONE_ID)' };
  const files = [...new Set(urls.filter(Boolean))];
  if (!files.length) return { ok: false, skipped: true, reason: 'no_urls' };
  const res = await fetchImpl(`https://api.cloudflare.com/client/v4/zones/${cfg.zoneId}/purge_cache`, {
    method: 'POST',
    headers: { authorization: `Bearer ${cfg.token}`, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ files }),
  });
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = null; }
  if (!res.ok || !json?.success) throw new Error(`Cloudflare purge_cache -> ${res.status} ${(json?.errors?.[0]?.message || text).slice(0, 200)}`);
  return { ok: true, purged: files };
}

// CLI: node agent/publish/purge-cache.mjs --urls "https://saralhelp.com/,https://saralhelp.com/news/"
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const i = args.indexOf('--urls');
  const urls = i >= 0 ? String(args[i + 1] || '').split(',').map((s) => s.trim()).filter(Boolean) : [];
  try {
    const out = await purgeCloudflare(urls);
    console.log(JSON.stringify(out));
    process.exit(0);
  } catch (e) {
    console.error(JSON.stringify({ ok: false, error: String(e.message || e).slice(0, 300) }));
    process.exit(1);
  }
}
