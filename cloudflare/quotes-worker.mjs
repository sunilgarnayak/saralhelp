/**
 * SaralHelp quotes proxy — paste-ready Cloudflare Worker (deploy needs a token/session
 * with Workers Edit on the account that owns the saralhelp.com zone; the current
 * automation token is purge-only, so deploying this is an owner step).
 *
 * Why it exists: Yahoo's chart API sends no CORS header (browsers cannot call it
 * directly) and the MilesWeb origin cannot reach Yahoo at all (proven 2026-12-25).
 * This Worker is the only path from the WordPress mu-plugin to live Yahoo chart data
 * for symbols outside the nightly snapshot. Responses cache at the edge for 5 minutes.
 *
 * Route (zone saralhelp.com):  quotes/chart/*  ->  this Worker
 * Call:  GET /quotes/chart/{symbol}?range=1y&interval=1d
 *   symbol: Yahoo form (BRK-B, RELIANCE.NS, ^NSEI), allowlisted charset only.
 *   range/interval: small allowlists matching what the mu-plugin requests.
 * Deploy: dashboard paste (Workers & Pages -> Create -> paste this file -> add route
 * quotes/chart/*), or `wrangler deploy` with this file as the entrypoint.
 * Until deployed, the mu-plugin returns its honest "unavailable" payload for
 * directory-only symbols — search already works without this Worker.
 */

const SYM_RE = /^[A-Za-z0-9^.\-=]{1,28}$/;
const RANGES = new Set(['1d', '5d', '1mo', '3mo', '6mo', '1y', '2y', '5y', 'max']);
const INTERVALS = new Set(['1m', '2m', '5m', '15m', '30m', '60m', '90m', '1h', '1d', '5d', '1wk', '1mo', '3mo']);
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

function json(body, status, cacheSeconds) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': '*',
      ...(cacheSeconds ? { 'cache-control': 'public, max-age=' + cacheSeconds } : {}),
    },
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const m = url.pathname.match(/^\/quotes\/chart\/([^/]+)$/);
    if (!m) return json({ error: 'not_found' }, 404, 0);
    if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405, 0);

    const symbol = decodeURIComponent(m[1]);
    const range = url.searchParams.get('range') || '1y';
    const interval = url.searchParams.get('interval') || '1d';
    if (!SYM_RE.test(symbol)) return json({ error: 'bad_symbol' }, 400, 0);
    if (!RANGES.has(range) || !INTERVALS.has(interval)) return json({ error: 'bad_range_or_interval' }, 400, 0);

    const cache = caches.default;
    const hit = await cache.match(request);
    if (hit) return hit;

    const upstream = 'https://query1.finance.yahoo.com/v8/finance/chart/'
      + encodeURIComponent(symbol) + '?range=' + range + '&interval=' + interval;
    let res;
    try {
      res = await fetch(upstream, { headers: { 'user-agent': UA, accept: 'application/json' } });
    } catch (e) {
      return json({ error: 'upstream_unreachable' }, 502, 0);
    }
    const body = await res.text();
    const out = new Response(body, {
      status: res.status,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'access-control-allow-origin': '*',
        ...(res.ok ? { 'cache-control': 'public, max-age=300' } : {}),
      },
    });
    if (res.ok && ctx && ctx.waitUntil) ctx.waitUntil(cache.put(request, out.clone()));
    return out;
  },
};
