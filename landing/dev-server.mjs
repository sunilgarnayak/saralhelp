// Local preview for landing/: static files + proxy for the JSON feeds that
// send no CORS header to localhost (finance-live.json, wp-json/local/v1/*).
// Usage: node landing/dev-server.mjs [port]   (default 8765)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.argv[2] || 8765);
const UPSTREAM = 'https://saralhelp.com';
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8'
};

function fail(res, code, body) {
  try {
    if (res.headersSent || res.destroyed || res.writableEnded) { return; }
    res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(body);
  } catch (e) { /* client already gone */ }
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');

    if (url.pathname.startsWith('/__sh/')) {
      if (req.method !== 'GET') { res.writeHead(405); res.end(); return; }
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 20000);
      // Stop the upstream call when the browser aborts (timeout, reload, navigation).
      res.on('close', () => { if (!res.writableEnded) { ctrl.abort(); } });
      try {
        const upstream = await fetch(UPSTREAM + url.pathname.slice(5) + url.search, {
          signal: ctrl.signal, headers: { Accept: 'application/json' }
        });
        const body = Buffer.from(await upstream.arrayBuffer());
        clearTimeout(timer);
        if (res.destroyed || res.writableEnded) { return; }
        res.writeHead(upstream.status, {
          'content-type': upstream.headers.get('content-type') || 'application/json',
          'cache-control': 'no-store'
        });
        res.end(body);
      } catch (e) {
        clearTimeout(timer);
        fail(res, 502, '{"error":"upstream"}');
      }
      return;
    }

    let rel = decodeURIComponent(url.pathname);
    if (rel === '/') { rel = '/index.html'; }
    const file = path.resolve(ROOT, '.' + rel);
    if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403); res.end(); return; }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('Not found'); return; }
      const ext = path.extname(file).toLowerCase();
      if (ext === '.html') {
        buf = Buffer.from(buf.toString('utf8').replace('</head>', '<script>window.__SH_API="/__sh";</script></head>'));
      }
      res.writeHead(200, { 'content-type': TYPES[ext] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(buf);
    });
  } catch (e) {
    fail(res, 500, '{"error":"server"}');
  }
});
server.on('clientError', (err, socket) => { try { socket.destroy(); } catch (e) {} });

server.listen(PORT, '127.0.0.1', () => {
  console.log('SaralHelp landing preview: http://127.0.0.1:' + PORT + '/');
});
