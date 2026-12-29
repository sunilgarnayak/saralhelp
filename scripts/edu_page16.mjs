/* Fetch, patch and push page 16 (/local/) for the Education Atlas tab.
 * Usage: node scripts/edu_page16.mjs fetch|patch|push
 * fetch: writes .ai/tmp-page16.json (raw content)
 * patch: rewrites wp/local-page16.html (the fetched content with the education additions)
 * push:  PUTs wp/local-page16.html back to page 16 (only after patch succeeded)
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const WP = process.env.WP_BASE_URL || '';
const USER = process.env.WP_USER || '';
const PASS = process.env.WP_APP_PASSWORD || '';
if (!WP || !USER || !PASS) { // load .env when run outside the synced env
  for (const line of fs.readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
    const m = line.match(/^([A-Z_0-9]+)=(.*)\s*$/);
    if (!m) continue;
    if (!process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
const auth = 'Basic ' + Buffer.from(process.env.WP_USER + ':' + process.env.WP_APP_PASSWORD).toString('base64');
const base = process.env.WP_BASE_URL.replace(/\/+$/, '');
const mode = process.argv[2] || 'fetch';
const TMP = path.join(ROOT, '.ai', 'tmp-page16.raw.html');
const PATCHED = path.join(ROOT, 'wp', 'local-page16.html');

async function getContent() {
  const r = await fetch(base + '/wp-json/wp/v2/pages/16?context=edit', { headers: { Authorization: auth, Accept: 'application/json' } });
  if (!r.ok) throw new Error('GET page 16 failed: HTTP ' + r.status);
  // this host prefixes the JSON body with a BOM — strip before parsing
  const txt = (await r.text()).replace(/^\uFEFF+/, '');
  const j = JSON.parse(txt);
  const raw = j.content && (j.content.raw != null ? j.content.raw : j.content.rendered);
  if (raw == null) throw new Error('page 16 has no content.raw (needs edit context permissions)');
  return { raw, status: j.status };
}

if (mode === 'fetch') {
  const { raw, status } = await getContent();
  fs.writeFileSync(TMP, raw);
  console.log('fetched page 16 (' + status + '), ' + raw.length + ' chars ->', TMP);
} else if (mode === 'patch') {
  // patch runs against the FRESH fetched copy (fetch first); steps are idempotent
  let out = fs.readFileSync(TMP, 'utf8');
  const steps = [];
  const need = (needle, label) => { if (!out.includes(needle)) { console.error('PATCH MISS:', label); process.exit(1); } };
  // 1. Education tab button after the Tourism tab button (only when missing)
  if (!out.includes('shtab-education')) {
    need('data-ltab="tourism" tabindex="-1">Tourist Attraction</button>', 'tourism tab button');
    out = out.replace('data-ltab="tourism" tabindex="-1">Tourist Attraction</button>',
      'data-ltab="tourism" tabindex="-1">Tourist Attraction</button>\n        <button type="button" class="shtab" role="tab" id="shtab-education" aria-selected="false" aria-controls="ltab-education" data-ltab="education" tabindex="-1" data-self="1">Education</button>');
    steps.push('tab button');
    need('<section class="shsvc-panel" id="ltab-tourism" role="tabpanel" aria-labelledby="shtab-tourism" hidden></section>', 'tourism panel');
    out = out.replace('<section class="shsvc-panel" id="ltab-tourism" role="tabpanel" aria-labelledby="shtab-tourism" hidden></section>',
      '<section class="shsvc-panel" id="ltab-tourism" role="tabpanel" aria-labelledby="shtab-tourism" hidden></section>\n    <section class="shsvc-panel" id="ltab-education" role="tabpanel" aria-labelledby="shtab-education" hidden></section>');
    steps.push('panel');
  } else steps.push('tab button + panel already present');
  // 2. stylesheet (only when missing)
  if (!out.includes('edu-atlas.v1.css')) {
    need('<link rel="stylesheet" href="https://saralhelp.com/media/site/local-tabs.v10.css">', 'stylesheet anchor');
    out = out.replace('<link rel="stylesheet" href="https://saralhelp.com/media/site/local-tabs.v10.css">',
      '<link rel="stylesheet" href="https://saralhelp.com/media/site/local-tabs.v10.css">\n<link rel="stylesheet" href="https://saralhelp.com/media/site/edu-atlas.v1.css">');
    steps.push('css link');
  } else steps.push('css link already present');
  // 3. script refs: ensure local-tabs.v9+ and the edu-atlas script point at the CURRENT version
  if (out.includes('local-tabs.v8.js')) {
    out = out.replace('<script src="https://saralhelp.com/media/site/local-tabs.v8.js" defer></script>',
      '<script src="https://saralhelp.com/media/site/local-tabs.v9.js" defer></script>');
    steps.push('local-tabs v8->v9');
  }
  if (out.includes('edu-atlas.v2.js')) {
    out = out.replace('<script src="https://saralhelp.com/media/site/edu-atlas.v2.js" defer></script>',
      '<script src="https://saralhelp.com/media/site/data/edu-atlas/edu-atlas-index.v1.js" defer></script>\n<script src="https://saralhelp.com/media/site/edu-atlas.v3.js" defer></script>');
    steps.push('edu-atlas v2 -> index + v3');
  } else if (out.includes('edu-atlas.v1.js')) {
    out = out.replace('<script src="https://saralhelp.com/media/site/edu-atlas.v1.js" defer></script>',
      '<script src="https://saralhelp.com/media/site/edu-atlas.v2.js" defer></script>');
    steps.push('edu-atlas v1->v2');
  } else if (!out.includes('edu-atlas.v3.js')) {
    need('<script src="https://saralhelp.com/media/site/local-tabs.v9.js" defer></script>', 'local-tabs v9 script');
    out = out.replace('<script src="https://saralhelp.com/media/site/local-tabs.v9.js" defer></script>',
      '<script src="https://saralhelp.com/media/site/local-tabs.v9.js" defer></script>\n<script src="https://saralhelp.com/media/site/data/edu-atlas/edu-atlas-index.v1.js" defer></script>\n<script src="https://saralhelp.com/media/site/edu-atlas.v3.js" defer></script>');
    steps.push('edu-atlas index + script added');
  } else steps.push('edu-atlas v3 already referenced');
  fs.writeFileSync(PATCHED, out);
  console.log('patched ok (' + steps.join('; ') + ') ->', PATCHED, '(' + out.length + ' chars)');
} else if (mode === 'push') {
  const content = fs.readFileSync(PATCHED, 'utf8');
  const cur = await getContent();
  if (cur.raw === content) { console.log('page 16 already up to date'); process.exit(0); }
  const r = await fetch(base + '/wp-json/wp/v2/pages/16', {
    method: 'POST',
    headers: { Authorization: auth, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ content })
  });
  if (!r.ok) { console.error('PUSH FAILED:', r.status, (await r.text()).slice(0, 300)); process.exit(1); }
  const j = await r.json();
  console.log('pushed page 16, new length', (j.content && j.content.raw || '').length);
} else {
  console.error('usage: node scripts/edu_page16.mjs fetch|patch|push');
  process.exit(1);
}
