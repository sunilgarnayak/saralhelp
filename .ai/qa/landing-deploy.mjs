/* SaralHelp landing deploy: scp snapshot {index.html, landing.css, landing.js} to ~/public_html,
   LiteSpeed purge-all + Cloudflare purge_everything. Reads .env for CF_API_TOKEN/CF_ZONE_ID only.
   Run: node D:\project\website\.ai\qa\landing-deploy.mjs   (verify before + after per protocol) */
import { execSync } from 'node:child_process';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';

const SITE = 'D:/project/website';
const env = {};
for (const line of fs.readFileSync(path.join(SITE, '.env'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([A-Z_]+)=(.*)$/); if (m) env[m[1]] = m[2];
}
const files = ['index.html', 'landing.css', 'landing.js'];
for (const f of files) {
  const b = fs.readFileSync(path.join(SITE, 'landing', f));
  console.log(`${f}: ${(b.length / 1024).toFixed(1)} KB sha256=${b.toString('hex').slice(0, 12)}`);
}
console.log('1) scp ...');
for (const f of files) {
  const out = execSync(`scp -q "D:/project/website/landing/${f}" milesweb:public_html/${f}`, { stdio: 'pipe' });
  void out;
  console.log(`   ${f} uploaded`);
}
console.log('2) remote sha check ...');
for (const f of files) {
  const remote = execSync(`ssh milesweb "sha256sum public_html/${f}"`, { encoding: 'utf8' }).trim().slice(0, 12);
  const local = fs.readFileSync(path.join(SITE, 'landing', f)).toString('hex').slice(0, 12);
  console.log(`   ${f}: remote ${remote} ${remote === local ? '= local OK' : '!= local FAIL'}`);
}
console.log('3) LiteSpeed purge ...');
console.log(execSync('ssh milesweb "cd ~/public_html && wp litespeed-purge all --url=https://saralhelp.com"', { encoding: 'utf8' }).trim());
console.log('4) Cloudflare purge_everything ...');
await new Promise((res, rej) => {
  const body = JSON.stringify({ purge_everything: 'true' });
  const req = https.request({
    hostname: 'api.cloudflare.com', path: `/client/v4/zones/${env.CF_ZONE_ID}/purge_cache`, method: 'POST',
    headers: { Authorization: `Bearer ${env.CF_API_TOKEN}`, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
  }, (r) => {
    let d = ''; r.on('data', (c) => (d += c)); r.on('end', () => {
      const ok = r.statusCode === 200 && d.includes('"success":true');
      console.log(`   CF purge: HTTP ${r.statusCode} ${ok ? 'OK' : d.slice(0, 200)}`);
      ok ? res() : rej(new Error(d));
    });
  });
  req.on('error', rej); req.write(body); req.end();
});
console.log('deploy done — now verify server-side + rendered per .ai/DEPLOY-PROTOCOL.md steps 5-6');
