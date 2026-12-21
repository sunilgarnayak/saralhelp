// Local QA harness for /travel/ #find-routes: serves live page 20 with the CSS/JS
// swapped for the working-tree files, and proxies /wp-json/* to saralhelp.com so the
// planner's own endpoints answer same-origin.
// Run: node .ai/qa/findroutes-harness.mjs  ->  http://127.0.0.1:4190/travel/
import http from 'node:http';
import { readFileSync } from 'node:fs';

const PORT = 4190;
const LIVE = 'https://saralhelp.com/travel/';
const LOCAL = {
  '/local/find-routes.js': 'wp/find-routes.js',
  '/local/find-routes.css': 'wp/find-routes.css'
};

async function pageHtml() {
  const r = await fetch(LIVE + '?cb=' + Date.now());
  let html = await r.text();
  html = html.replace(/https:\/\/saralhelp\.com\/media\/site\/find-routes\.v\d+\.js[^"']*/g, '/local/find-routes.js');
  html = html.replace(/https:\/\/saralhelp\.com\/media\/site\/find-routes\.v\d+\.css[^"']*/g, '/local/find-routes.css');
  return html;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  if (LOCAL[url.pathname]) {
    let body = readFileSync(LOCAL[url.pathname]);
    if (url.pathname.endsWith('.js')) {
      /* the places dataset is same-origin on the live site; route it through this harness */
      body = Buffer.from(body.toString('utf8')
        .replace(/https:\/\/saralhelp\.com\/media\/site\/routes-places\.[^'"]+/g, '/proxy/places.json')
        /* AbhiBus checks the browser Origin, so the Bus desk's endpoint is proxied with the live origin */
        .replace(/'https:\/\/www\.abhibus\.com\/mcp'/g, "'/proxy/bus'")
        /* the map stack is a cross-origin asset that the harness must serve itself */
        .replace(/'https:\/\/saralhelp\.com\/media\/site\/maplibre\.v1\.js'/g, "'/proxy/maplibre.js'")
        .replace(/'https:\/\/saralhelp\.com\/media\/site\/maplibre\.v1\.css'/g, "'/proxy/maplibre.css'"));
    }
    const type = url.pathname.endsWith('.css') ? 'text/css' : 'application/javascript';
    res.writeHead(200, { 'content-type': type + '; charset=utf-8', 'cache-control': 'no-store' });
    res.end(body);
    return;
  }
  if (url.pathname === '/proxy/bus') {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const upstream = await fetch('https://www.abhibus.com/mcp', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        origin: 'https://saralhelp.com'
      },
      body: Buffer.concat(chunks)
    });
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.writeHead(upstream.status, { 'content-type': upstream.headers.get('content-type') || 'text/event-stream', 'cache-control': 'no-store' });
    res.end(buf);
    return;
  }
  if (url.pathname === '/proxy/maplibre.js' || url.pathname === '/proxy/maplibre.css') {
    const isJs = url.pathname.endsWith('.js');
    const upstream = await fetch('https://saralhelp.com/media/site/maplibre.v1.' + (isJs ? 'js' : 'css'));
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.writeHead(upstream.status, { 'content-type': isJs ? 'application/javascript' : 'text/css', 'cache-control': 'no-store' });
    res.end(buf);
    return;
  }
  if (url.pathname === '/proxy/places.json') {
    const upstream = await fetch('https://saralhelp.com/media/site/routes-places.v3.json');
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.writeHead(upstream.status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(buf);
    return;
  }
  if (url.pathname.startsWith('/wp-json/')) {
    const upstream = await fetch('https://saralhelp.com' + req.url, {
      method: req.method,
      headers: { accept: req.headers.accept || 'application/json' }
    });
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.writeHead(upstream.status, { 'content-type': upstream.headers.get('content-type') || 'application/json', 'cache-control': 'no-store' });
    res.end(buf);
    return;
  }
  if (url.pathname === '/travel/' || url.pathname === '/' || url.pathname === '/travel') {
    const html = await pageHtml();
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    res.end(html);
    return;
  }
  res.writeHead(404); res.end('not found');
});

server.listen(PORT, '127.0.0.1', () => console.log('harness on http://127.0.0.1:' + PORT + '/travel/'));
