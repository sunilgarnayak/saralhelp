// Drains the on-demand representatives enrichment queue (MilesWeb WP option via REST) with NVIDIA NIM.
// For each queued MLA/MP: fetches public evidence pages (MyNeta affidavit, sansad.in, PRS/official sites
// found via Bing), asks Nemotron (thinking off) to extract attendance / local-area fund / convictions /
// public email-phone as strict JSON, then keeps a field ONLY if its quote is literally in the fetched
// evidence and its source URL is one we actually fetched. Verified results are written to
// data/reps/verified-fields.json + data/reps/out/verified-fields.v1.json and uploaded to R2.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { nimChat, LIGHTNING_MODEL } from '../../agent/lib/nvidia.mjs';
import { putR2Object } from '../../agent/lib/r2.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../');
const OUT = path.join(ROOT, 'data/reps/out');
const STORE = path.join(ROOT, 'data/reps/verified-fields.json');
const QUEUE_URL = 'https://saralhelp.com/wp-json/local/v1/enrich-queue';
const R2_KEY = 'media/site/data/reps/verified-fields.v1.json';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const ALLOW_HOST = /(^|\.)(myneta\.info|sansad\.in|prsindia\.org|gov\.in|nic\.in|ac\.in|india\.gov\.in)$/i;
const arg = (name, def) => { const a = process.argv.find(x => x.startsWith('--' + name + '=')); return a ? a.split('=')[1] : def; };
const LIMIT = Math.max(1, Number(arg('limit', 6)));
const FIELDS = ['attendance', 'fund', 'convictions', 'email', 'phone'];

const clean = s => String(s || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"')
  .replace(/\s+/g, ' ').trim();
const norm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').replace(/[^a-z0-9@.+%/ -]/g, ' ').replace(/\s+/g, ' ').trim();

async function fetchText(url, timeoutMs = 14000) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), timeoutMs);
  try {
    const r = await fetch(url, { signal: c.signal, redirect: 'follow', headers: { 'user-agent': UA, accept: 'text/html,application/json' } });
    if (!r.ok) return '';
    return await r.text();
  } catch (e) { return ''; } finally { clearTimeout(t); }
}
function decodeBing(u) {
  try {
    let b = u.replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) b += '=';
    return Buffer.from(b, 'base64').toString('utf8');
  } catch (e) { return ''; }
}
async function bingSearch(query) {
  const html = await fetchText('https://www.bing.com/search?q=' + encodeURIComponent(query), 14000);
  const links = [];
  for (const m of html.matchAll(/u=a1([A-Za-z0-9_-]{20,})/g)) {
    const u = decodeBing(m[1]);
    if (/^https?:\/\//i.test(u)) links.push(u);
  }
  for (const m of html.matchAll(/href="(https?:\/\/[^"]+)"/g)) {
    const u = m[1];
    if (!/bing\.com|microsoft\.com|msn\.com|go\.microsoft/i.test(u)) links.push(u);
  }
  const out = [];
  for (const u of links) {
    try { const host = new URL(u).hostname; if (!ALLOW_HOST.test(host)) continue; if (!out.includes(u)) out.push(u); } catch (e) {}
    if (out.length >= 5) break;
  }
  return out;
}
function snippet(text, max = 3600) {
  if (!text) return '';
  const re = /attendance|fund|mla.?lad|mlalad|mplads|convict|e-?mail|phone|mobile|telephone|contact|%|percent/gi;
  const windows = [];
  let m, lastEnd = -1;
  while ((m = re.exec(text)) && windows.length < 12) {
    const a = Math.max(0, m.index - 320), b = Math.min(text.length, m.index + 420);
    if (a > lastEnd) windows.push(text.slice(a, b));
    lastEnd = b;
  }
  const head = text.slice(0, 500);
  return (head + ' ' + windows.join(' … ')).replace(/\s+/g, ' ').trim().slice(0, max);
}
function validField(key, f, evidence) {
  if (!f || typeof f !== 'object') return null;
  let value = String(f.value == null ? '' : f.value).trim();
  let src = String(f.source || '').trim();
  let quote = String(f.quote || '').trim();
  if (!value || value.length > 220 || !quote || quote.length < 5) return null;
  // source may be an evidence label (S1..S5) or a fetched URL
  let ev = evidence.find(e => e.label === src) || evidence.find(e => e.url === src);
  if (!ev) return null;
  const q = norm(quote), text = norm(ev.text);
  if (!q || !text.includes(q)) return null;
  // numeric / email / phone values must appear in the quote
  const digits = (value.match(/\d+(?:\.\d+)?/g) || []).filter(x => x.length >= 2);
  if (digits.length && !digits.some(d => q.includes(d))) return null;
  const mail = value.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i);
  if (mail && !q.includes(mail[0].toLowerCase())) return null;
  if ((key === 'email' && !mail) || (key === 'phone' && !/(?:\+?91[\s-]?)?\d[\d\s-]{7,}/.test(value))) return null;
  if (key === 'convictions' && /no case/i.test(q)) value = 'No convictions recorded in the affidavit';
  return { value: value.slice(0, 180), source: ev.url, quote: quote.slice(0, 240), checked: new Date().toISOString(), model: LIGHTNING_MODEL };
}

async function enrichOne(rec, item) {
  const evidence = [];
  const addEv = (url, html, label) => {
    if (!url || !html) return;
    const text = snippet(clean(html));
    if (text.length > 120) evidence.push({ label, url, text });
  };
  // 1) affidavit / known official pages already attached to the record
  let n = 1;
  if (rec && rec.source && /^https?:\/\//i.test(rec.source)) {
    addEv(rec.source, await fetchText(rec.source), 'S' + n++);
  }
  const official = rec && rec.contacts && rec.contacts.official;
  if (official && official !== (rec && rec.source)) addEv(official, await fetchText(official), 'S' + n++);
  // 2) search public official sources for the remaining fields
  const name = (rec && rec.name) || item.name || '';
  const role = (rec && rec.house) || item.house || 'MLA';
  const consti = (rec && rec.constituency) || item.constituency || '';
  const q = `"${name}" ${consti} ${role === 'MP' ? 'Lok Sabha MP' : 'MLA'} attendance local area fund convictions email phone`;
  let extra = [];
  try { extra = await bingSearch(q); } catch (e) {}
  for (const u of extra.slice(0, 3)) {
    if (evidence.some(e => e.url === u)) continue;
    addEv(u, await fetchText(u), 'S' + n++);
  }
  if (!evidence.length) return {};
  const sys = 'You extract facts about Indian elected representatives ONLY from the EVIDENCE blocks given by the user. ' +
    'Return ONLY a JSON object with keys attendance, fund, convictions, email, phone. Each value must be either null or ' +
    '{"value":"short answer (max 120 chars)","source":"S1","quote":"exact short substring copied from that evidence"}. ' +
    'Rules: attendance = percentage of sitting days attended in the House (not votes); fund = MLA/MLC local area development fund ' +
    'or MPLADS allocation/utilisation figures; convictions = criminal conviction details, or if the evidence shows a "Cases where Convicted" ' +
    'table with "No Cases" give the exact statement; email and phone = public official contact details of THIS person. ' +
    'Never use outside knowledge. If the evidence does not explicitly state the value for this person, use null. Never guess numbers, emails, phone numbers or URLs.';
  const usr = `Representative: ${name} | ${role} | ${consti} | ${(rec && rec.state) || item.state || ''} | ${(rec && rec.party) || ''}\n\nEVIDENCE:\n` +
    evidence.map(e => `[${e.label}] ${e.url}\n${e.text}`).join('\n\n');
  const raw = await nimChat(LIGHTNING_MODEL, [{ role: 'system', content: sys }, { role: 'user', content: usr }], { temperature: 0, max_tokens: 900, timeoutMs: 45000, thinking: false });
  const m = String(raw).match(/\{[\s\S]*\}/);
  if (!m) return {};
  let j; try { j = JSON.parse(m[0]); } catch (e) { return {}; }
  const out = {};
  for (const k of FIELDS) {
    const v = validField(k, j[k], evidence);
    if (v) out[k] = v;
  }
  return out;
}

async function main() {
  const store = fs.existsSync(STORE) ? JSON.parse(fs.readFileSync(STORE, 'utf8')) : {};
  const qj = await (await fetch(QUEUE_URL + '?cb=' + Date.now(), { headers: { accept: 'application/json', 'user-agent': 'SaralHelp-enrich-worker/1.0' } })).json();
  const queue = Array.isArray(qj.queue) ? qj.queue : [];
  const details = {};
  for (const f of fs.readdirSync(OUT)) {
    if (!/^(mla|mp)-.*\.json$/.test(f)) continue;
    try { const g = JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8')); for (const id of Object.keys(g)) details[id] = g[id]; } catch (e) {}
  }
  const pending = queue.filter(x => x && x.id && !store[x.id]).slice(0, LIMIT);
  console.log('queue', queue.length, 'pending', pending.length, 'limit', LIMIT);
  let withFields = 0;
  for (const item of pending) {
    const rec = details[item.id] || item;
    try {
      const fields = await enrichOne(rec, item);
      store[item.id] = {
        name: rec.name || item.name || '', house: rec.house || item.house || '', constituency: rec.constituency || item.constituency || '',
        state: rec.state || item.state || '', checked: new Date().toISOString(), model: LIGHTNING_MODEL, fields
      };
      if (Object.keys(fields).length) withFields++;
      fs.writeFileSync(STORE, JSON.stringify(store, null, 1));
      fs.writeFileSync(path.join(OUT, 'verified-fields.v1.json'), JSON.stringify(store));
      console.log('done', item.id, (rec.name || item.name || ''), '=>', Object.entries(fields).map(([k, v]) => k + ': ' + v.value).join(' | ') || '(no verified value)');
    } catch (e) {
      console.log('fail', item.id, String(e.message).slice(0, 140));
    }
  }
  if (pending.length) {
    fs.writeFileSync(STORE, JSON.stringify(store, null, 1));
    fs.writeFileSync(path.join(OUT, 'verified-fields.v1.json'), JSON.stringify(store));
    await putR2Object({ key: R2_KEY, body: JSON.stringify(store), contentType: 'application/json; charset=utf-8', cacheControl: 'public, max-age=300' });
    console.log('uploaded', R2_KEY, 'stored records', Object.keys(store).length, 'with fields', withFields, 'this run');
  }
}
main().catch(e => { console.error('worker failed:', e.message); process.exit(1); });
