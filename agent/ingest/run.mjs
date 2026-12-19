// Stage 1: Ingest RSS/Atom feeds listed in agent/config/feeds.yaml (Blueprint §4.2 Step 1).
// Conditional GET, 24h window (72h for education/jobs/editorials), canonical URLs, seen-url dedupe.
import { pathToFileURL } from 'node:url';
import { loadConfig } from '../lib/config.mjs';
import { readState, writeState, istNow } from '../lib/state.mjs';
import { parseFeed, canonicalUrl } from '../lib/rss.mjs';

const WINDOW_H = { education_jobs: 72, editorials: 72 };

export async function ingestFeeds(opts = {}) {
  const feeds = loadConfig('feeds');
  const cache = readState('feeds-cache.json', {});
  const seen = new Set(readState('seen-urls.json', { urls: [] }).urls || []);
  const now = opts.now ? new Date(opts.now) : new Date();
  const sourceRows = [];
  const items = [];
  const seenThisRun = new Set();
  for (const g of feeds.groups || []) {
    for (const src of g.sources || []) {
      if (!src.feed_url) continue; // unverified/unlicensed feeds are intentionally skipped
      const row = { source: src.name, group: g.group, url: src.feed_url, status: 'skipped', fetched: 0 };
      sourceRows.push(row);
      try {
        const prev = cache[src.feed_url] || {};
        const headers = { accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9', 'user-agent': 'SaralHelpBot/1.0 (+https://saralhelp.com/about)' };
        if (prev.etag) headers['if-none-match'] = prev.etag;
        if (prev.lastModified) headers['if-modified-since'] = prev.lastModified;
        const res = await fetch(src.feed_url, { headers, signal: AbortSignal.timeout(30000) });
        if (res.status === 304) { row.status = 'not-modified'; continue; }
        if (!res.ok) { row.status = `http-${res.status}`; continue; }
        const xml = await res.text();
        cache[src.feed_url] = { etag: res.headers.get('etag') || '', lastModified: res.headers.get('last-modified') || '', fetched_at: now.toISOString() };
        const parsed = parseFeed(xml, { name: src.name, group: g.group });
        const windowH = WINDOW_H[g.group] || 24;
        let kept = 0;
        for (const it of parsed) {
          const url = canonicalUrl(it.url);
          if (!url || seen.has(url) || seenThisRun.has(url)) continue;
          const t = Date.parse(it.published || it.id || '');
          // If a feed omits dates, keep it (triage treats freshness as low); otherwise enforce the window.
          if (Number.isFinite(t) && now.getTime() - t > windowH * 3600 * 1000) continue;
          const item = {
            id: `${it.source}:${it.id || url}`.slice(0, 200), title: it.title, summary: it.summary,
            url, source: it.source, group: it.group,
            category_hint: src.category_hint || null,
            published_at_utc: Number.isFinite(t) ? new Date(t).toISOString() : null,
            language: 'en', raw_text: it.summary,
          };
          items.push(item); seenThisRun.add(url); kept++;
          if (kept >= 20) break; // per-source cap: section feeds can return 200 items; triage budget stays sane
        }
        row.fetched = kept; row.status = 'ok';
      } catch (e) { row.status = 'error: ' + String(e.message || e).slice(0, 120); }
    }
  }
  writeState('feeds-cache.json', cache);
  const incoming = { fetched_at: istNow(), items };
  writeState('incoming.json', incoming);
  return { feeds_configured: sourceRows.length, items: items.length, sources: sourceRows };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const res = await ingestFeeds().catch((e) => ({ error: String(e.stack || e) }));
  console.log(JSON.stringify(res, null, 2));
  process.exit(res.error ? 1 : 0);
}
