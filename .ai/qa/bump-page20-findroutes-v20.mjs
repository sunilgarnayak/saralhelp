import fs from 'node:fs';
const env = {};
fs.readFileSync('D:/project/website/.env', 'utf8').split(/\r?\n/).forEach(l => {
  const m = l.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
  if (m) env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
});
const auth = 'Basic ' + Buffer.from(env.WP_USER + ':' + env.WP_APP_PASSWORD).toString('base64');
const H = { authorization: auth, 'content-type': 'application/json' };
const SWAP = { 'find-routes.v19.js': 'find-routes.v20.js', 'find-routes.v14.css': 'find-routes.v15.css' };
const get = async () => (await (await fetch(env.WP_BASE_URL + '/wp-json/wp/v2/pages/20?context=edit', { headers: H })).json()).content.raw;
const raw = await get();
let next = raw;
for (const [from, to] of Object.entries(SWAP)) next = next.split(from).join(to);
if (next === raw) { console.log('NOTHING CHANGED - check live refs first'); process.exit(1); }
const res = await fetch(env.WP_BASE_URL + '/wp-json/wp/v2/pages/20', { method: 'POST', headers: H, body: JSON.stringify({ content: next }) });
const check = await get();
console.log('POST', res.status, '| refs:', [...new Set(check.match(/find-routes\.v\d+\.(js|css)/g) || [])].join(' '));
