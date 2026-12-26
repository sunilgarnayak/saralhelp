// Public-record enrichment for the MLA / MP cards (owner, 2026-12-26: "update all these from internet,
// deploy nvidia models to do internet search and update").
//
//   attendance  -> PRS Legislative Research: MP Track pages for the 18th Lok Sabha (all MPs) and the
//                  current-term MLA Track CSV for every state that publishes attendance.
//   fund        -> Odisha MLALADS public project ledger (sanctioned vs spent per constituency, FY 2025-26).
//   email/phone -> Odisha Legislative Assembly member directory (public office phone / e-mail).
//   convictions -> MyNeta affidavit "Cases where Convicted" rows already parsed into detail records.
// With --nim=1 the NVIDIA NIM model (nemotron-3.5-lightning) also reads Bing-found official pages for the
// ids in the live enrich queue and fills whichever of the four fields is still missing, keeping a value
// ONLY when its quote is literally in a fetched page (same rule as tools/reps/enrich-worker.mjs).
//
// Output: data/reps/verified-fields.json (+ data/reps/out/verified-fields.v1.json) and, with --upload=1,
// R2 media/site/data/reps/verified-fields.v1.json - the file wp/local-reps.js reads for these four cards.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { nimChat, LIGHTNING_MODEL } from '../../agent/lib/nvidia.mjs';
import { putR2Object } from '../../agent/lib/r2.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../');
const OUT = path.join(ROOT, 'data/reps/out');
const STORE = path.join(ROOT, 'data/reps/verified-fields.json');
const R2_KEY = 'media/site/data/reps/verified-fields.v1.json';
const QUEUE_URL = 'https://saralhelp.com/wp-json/local/v1/enrich-queue';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const arg = (name, def) => { const a = process.argv.find((x) => x.startsWith('--' + name + '=')); return a ? a.split('=')[1] : def; };
const NIM = arg('nim', '0') === '1';
const UPLOAD = arg('upload', '0') === '1';
const ONLY = arg('only', '').split(',').filter(Boolean); // attendance-mp, attendance-mla, convictions, odisha, nim
const want = (k) => !ONLY.length || ONLY.includes(k);
const now = () => new Date().toISOString();

const clean = (s) => String(s || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"')
  .replace(/\s+/g, ' ').trim();
const norm = (s) => String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/\s+/g, ' ').replace(/[^a-z0-9@.+%/ -]/g, ' ').replace(/\s+/g, ' ').trim();
const normName = (s) => String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/\b(shri|smt|smti|dr|adv|prof|sh|kumari|km|chaudhary|ch|mr|ms|er)\b\.?/g, ' ').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const normCons = (s) => String(s || '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9]/g, '');
const tokens = (s) => new Set(normName(s).split(' ').filter((x) => x.length > 1));
function nameScore(a, b) {
  const A = tokens(a), B = tokens(b); if (!A.size || !B.size) return 0;
  let hit = 0; for (const t of A) if (B.has(t)) hit++;
  return hit / Math.max(A.size, B.size);
}
async function fetchText(url, timeoutMs = 20000, attempts = 3, accept = 'text/html,application/json') {
  for (let a = 0; a < attempts; a++) {
    const c = new AbortController(); const t = setTimeout(() => c.abort(), timeoutMs);
    try {
      const r = await fetch(url, { signal: c.signal, redirect: 'follow', headers: { 'user-agent': UA, accept, 'accept-language': 'en-IN,en;q=0.9' } });
      if (r.ok) return await r.text();
      if (r.status === 404) return '';
    } catch (e) {}
    finally { clearTimeout(t); }
    await new Promise((res) => setTimeout(res, 700 * (a + 1)));
  }
  return '';
}
async function pool(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; await fn(items[k], k); } }));
}
function detailMap() {
  const details = {};
  for (const f of fs.readdirSync(OUT)) {
    if (!/^(mla|mp|mlc)-.*\.json$/.test(f)) continue;
    try { const g = JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8')); for (const id of Object.keys(g)) details[id] = g[id]; } catch (e) {}
  }
  return details;
}
const details = detailMap();
const idx = JSON.parse(fs.readFileSync(path.join(OUT, 'index.json'), 'utf8')).records || [];
const byId = {}; idx.forEach((r) => { byId[r.id] = r; });
const store = fs.existsSync(STORE) ? JSON.parse(fs.readFileSync(STORE, 'utf8')) : {};

function ensureEntry(id, src) {
  const r = byId[id] || details[id] || {};
  if (!store[id]) store[id] = { name: r.name || r.n || src.name || '', house: r.house || r.h || src.house || '', constituency: r.constituency || r.c || src.constituency || '', state: r.state || r.s || src.state || '', checked: now(), model: 'public-records', fields: {} };
  if (!store[id].fields) store[id].fields = {};
  return store[id];
}
function putField(id, key, field, src) {
  const e = ensureEntry(id, src || {});
  e.fields[key] = Object.assign({ checked: now(), model: 'public-records' }, field);
  if (key === 'attendance' || key === 'fund' || key === 'convictions') e.checked = now();
}

// ---------------------------------------------------------------- convictions (MyNeta affidavit)
function passConvictions() {
  let conv = 0, checked = 0;
  for (const id of Object.keys(details)) {
    const r = details[id]; if (!r || !/^(mla|mp)-/.test(id)) continue;
    checked++;
    const rows = (r.cases || []).filter((c) => c && c.punishment && String(c.punishment).trim());
    if (!rows.length) continue;
    const c0 = rows[0];
    const p = String(c0.punishment).replace(/\s+/g, ' ').trim();
    const one = p.length > 90 ? p.slice(0, 88) + '…' : p;
    const value = 'Convicted in ' + rows.length + ' case' + (rows.length > 1 ? 's' : '') + ': ' + one + (c0.date ? ' (' + c0.date + ')' : '');
    const quote = [c0.case_no, c0.court, c0.punishment, c0.date].filter(Boolean).join(' | ').replace(/\s+/g, ' ').slice(0, 240);
    putField(id, 'convictions', { value: value.slice(0, 180), source: r.source || '', quote: quote, basis: 'MyNeta affidavit "Cases where Convicted"' }, {});
    conv++;
  }
  console.log('convictions: reps with a convicted row', conv, 'of', checked, 'checked');
}

// ---------------------------------------------------------------- attendance: PRS MP Track (18th Lok Sabha)
async function passAttendanceMp() {
  const pages = [];
  for (let p = 0; p <= 70; p++) pages.push(p);
  const cards = {};
  await pool(pages, 4, async (p) => {
    const html = await fetchText('https://www.prsindia.org/mptrack?per-page=9&page=' + p);
    if (!html) return;
    const re = /href="\/mptrack\/18th-lok-sabha\/([a-z0-9-]+)">([^<]+)<\/a><\/h3>[\s\S]*?<div class="field-content sec-ff fs-16">([^<]+)<\/div>[\s\S]*?<span class="field-content sec-ff fs-16">([^<]+)<\/span>/g;
    let m;
    while ((m = re.exec(html))) {
      const slug = m[1];
      if (!cards[slug]) cards[slug] = { slug, name: clean(m[2]), state: clean(m[3]), constituency: clean(m[4]) };
    }
  });
  console.log('PRS MP Track: MPs listed', Object.keys(cards).length);
  // match to our MP records: state + constituency first, then name + state
  const ours = idx.filter((r) => r.h === 'MP');
  const byKey = {};
  Object.values(cards).forEach((c) => { const k = norm(c.state) + '|' + normCons(c.constituency); (byKey[k] = byKey[k] || []).push(c); });
  const matched = {};
  const unmatched = [];
  for (const r of ours) {
    const k = norm(r.s) + '|' + normCons(r.c);
    let list = byKey[k] || [];
    if (!list.length) {
      // state name variants (Jammu & Kashmir vs Jammu and Kashmir handled by norm) and cons spelling: fall back to name + state
      list = Object.values(cards).filter((c) => norm(c.state) === norm(r.s) && nameScore(c.name, r.n) >= 0.6);
    }
    if (list.length > 1) list = list.slice().sort((a, b) => nameScore(b.name, r.n) - nameScore(a.name, r.n));
    if (list.length) matched[r.id] = list[0]; else unmatched.push(r.n + ' (' + r.c + ', ' + r.s + ')');
  }
  console.log('PRS MP Track: matched', Object.keys(matched).length, 'of', ours.length, 'unmatched', unmatched.slice(0, 6).join('; '));
  let ok = 0;
  await pool(Object.keys(matched), 4, async (id) => {
    const c = matched[id];
    const url = 'https://www.prsindia.org/mptrack/18th-lok-sabha/' + c.slug;
    const html = await fetchText(url);
    if (!html) return;
    const txt = clean(html);
    /* ministers do not sign the attendance register, PRS shows 0% for them: say so instead of a misleading 0% */
    if (/do not sign the attendance register/i.test(txt)) {
      const q = (txt.match(/[^.]*do not sign the attendance register[^.]*\./i) || [''])[0].replace(/\s+/g, ' ').trim().slice(0, 200);
      putField(id, 'attendance', { value: 'Minister \u2014 attendance not reported by PRS', source: url, quote: q || 'Ministers do not sign the attendance register', basis: 'PRS Legislative Research MP Track' }, {});
      ok++;
      return;
    }
    const m = txt.match(/Attendance details of\s+[^(]+?\((\d+(?:\.\d+)?)%\s*Attendance\)/i);
    if (!m) return;
    const pct = Number(m[1]); if (!isFinite(pct) || pct < 0 || pct > 100) return;
    const quote = m[0].replace(/\s+/g, ' ').trim().slice(0, 180);
    putField(id, 'attendance', { value: pct + '% attendance (18th Lok Sabha)', source: url, quote: quote, basis: 'PRS Legislative Research MP Track' }, {});
    ok++;
  });
  console.log('PRS MP Track: attendance stored for', ok, 'MPs');
}

// ---------------------------------------------------------------- attendance: PRS MLA Track CSVs (current terms with published values)
const PRS_MLA_CSV = [
  ['Chhattisgarh', 'https://www.prsindia.org/files/mlatrack/chhattisgarh/6/chhattisgarh_assembly_term_6.csv', '6th Assembly'],
  ['Delhi', 'https://www.prsindia.org/files/mlatrack/delhi/8/delhi_assembly_term_8.csv', '8th Assembly'],
  ['Goa', 'https://www.prsindia.org/files/mlatrack/goa/8/goa_assembly_term_8.csv', '8th Assembly'],
  ['Gujarat', 'https://www.prsindia.org/files/mlatrack/gujarat/15/gujarat_assembly_term_15.csv', '15th Assembly'],
  ['Haryana', 'https://www.prsindia.org/files/mlatrack/haryana/15/haryana_assembly_term_15.csv', '15th Assembly'],
  ['Himachal Pradesh', 'https://www.prsindia.org/files/mlatrack/himachal-pradesh/14/himachal-pradesh_assembly_term_14.csv', '14th Assembly'],
  ['Karnataka', 'https://www.prsindia.org/files/mlatrack/karnataka/16/karnataka_assembly_term_16.csv', '16th Assembly'],
  ['Rajasthan', 'https://www.prsindia.org/files/mlatrack/rajasthan/16/rajasthan_assembly_term_16.csv', '16th Assembly'],
  ['Uttar Pradesh', 'https://www.prsindia.org/files/mlatrack/uttar-pradesh/18/uttar-pradesh_assembly_term_18.csv', '18th Assembly']
];
function parseCsv(t) {
  const rows = []; let cur = '', row = [], q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n') { row.push(cur); cur = ''; rows.push(row); row = []; }
    else if (ch !== '\r') cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}
async function passAttendanceMla() {
  let total = 0;
  for (const [state, csv, term] of PRS_MLA_CSV) {
    const text = await fetchText(csv, 25000, 3, 'text/csv,*/*');
    if (!text) { console.log('PRS MLA', state, 'csv unavailable'); continue; }
    const rows = parseCsv(text); const head = rows[0].map((h) => h.trim());
    const ni = head.findIndex((h) => /^mla name$/i.test(h)), ci = head.findIndex((h) => /^constituency$/i.test(h)), ai = head.findIndex((h) => /^attendance$/i.test(h));
    const notei = head.findIndex((h) => /^note$/i.test(h));
    if (ni < 0 || ci < 0 || ai < 0) { console.log('PRS MLA', state, 'columns not recognised', head.join(',')); continue; }
    const ours = idx.filter((r) => r.h === 'MLA' && norm(r.s) === norm(state));
    const byCons = {};
    ours.forEach((r) => { const k = normCons(r.c); (byCons[k] = byCons[k] || []).push(r); });
    let hit = 0;
    const source = 'https://www.prsindia.org/mlatrack?state=' + encodeURIComponent(state === 'Himachal Pradesh' ? 'Himachal Pradesh' : state);
    for (let i = 1; i < rows.length; i++) {
      const name = rows[i][ni] ? rows[i][ni].trim() : '', cons = rows[i][ci] ? rows[i][ci].trim() : '', raw = String(rows[i][ai] || '').trim();
      const note = notei > -1 ? String(rows[i][notei] || '') : '';
      const isMinister = /do not sign the attendance register|has been a minister|is a minister/i.test(note);
      if (!name || (!isMinister && !/^\d+(\.\d+)?$/.test(raw))) continue;
      const pct = Number(raw);
      if (!isMinister && (!(pct >= 0 && pct <= 100) || (pct === 0 && /attendance data available till/i.test(note)))) continue;
      /* constituency is the seat key; the name only breaks a tie (never match on a common name alone) */
      let cands = (byCons[normCons(cons)] || []).slice();
      if (!cands.length) continue;
      cands = cands.sort((a, b) => nameScore(b.n, name) - nameScore(a.n, name));
      /* the row must also be the same person: same seat name with an unrelated name is another seat
         (e.g. a reserved/unreserved namesake) and would put a stranger's attendance on the card */
      if (nameScore(cands[0].n, name) < 0.2) continue;
      const r = cands[0];
      if (isMinister) {
        putField(r.id, 'attendance', { value: 'Minister \u2014 attendance not reported by PRS', source: source, quote: note.replace(/\s+/g, ' ').trim().slice(0, 200), basis: 'PRS Legislative Research MLA Track' }, {});
      } else {
        putField(r.id, 'attendance', { value: Math.round(pct) + '% attendance (' + state + ' ' + term + ')', source: source, quote: (name + ', ' + cons + ' - Attendance ' + raw).slice(0, 200), basis: 'PRS Legislative Research MLA Track' }, {});
      }
      hit++;
    }
    total += hit;
    console.log('PRS MLA', state.padEnd(18), 'rows', rows.length - 1, 'stored', hit, 'of', ours.length, 'MLAs in our list');
  }
  console.log('PRS MLA Track: attendance stored for', total, 'MLAs');
}

// ---------------------------------------------------------------- Odisha: MLALADS ledger + Assembly contact directory
async function passOdisha() {
  // 1) fund utilisation (sanctioned vs spent per constituency, FY 2025-26)
  const raw = await fetchText('https://mlalads.odisha.gov.in/Masters/Ajax/GetProjectFinancialList', 45000, 2, 'application/json');
  let list = []; try { list = JSON.parse(raw); } catch (e) {}
  console.log('Odisha MLALADS projects', Array.isArray(list) ? list.length : 0);
  if (Array.isArray(list) && list.length) {
    const fys = [...new Set(list.map((x) => String(x.financialYear || '')))].sort();
    console.log('Odisha MLALADS FYs', fys.join(', '));
    /* portal spellings that differ from the ECI/MyNeta constituency names */
    const OD_ALIAS = { balikudaersama: 'balikudaerasama', bangriposi: 'bangriposi', barchana: 'barachana', bhandaripokhori: 'bhandaripokhari', bramhagiri: 'brahmagiri', dharmalsala: 'dharmasala', khuchinda: 'kuchinda', khurdha: 'khurda', nilagiri: 'nilgiri', padmapur: 'padampur', rajnagar: 'rajanagar' };
    const g = {};
    for (const x of list) {
      const fy = String(x.financialYear || ''); if (!fy) continue;
      const nk = normCons(x.constituencyName), k = (OD_ALIAS[nk] || nk) + '|' + fy;
      const o = (g[k] = g[k] || { name: x.constituencyName, fy: fy, san: 0, exp: 0, n: 0 });
      if (isFinite(Number(x.sanctionAmount))) o.san += Number(x.sanctionAmount);
      if (isFinite(Number(x.expenditureAmount))) o.exp += Number(x.expenditureAmount);
      o.n++;
    }
    const ours = idx.filter((r) => r.h === 'MLA' && norm(r.s) === 'odisha');
    let hit = 0; const missed = [];
    for (const r of ours) {
      const nk = normCons(r.c);
      let o = g[nk + '|2025-26'];
      if (!o || !(o.san > 0)) { for (const fy of fys.slice().reverse()) { const t = g[nk + '|' + fy]; if (t && t.san > 0) { o = t; break; } } }
      if (!o || !(o.san > 0)) { missed.push(r.c); continue; }
      const pct = o.san ? (o.exp / o.san) * 100 : 0;
      const cr = (v) => (v / 1e7).toFixed(2);
      const value = '₹' + cr(o.exp) + ' Cr spent of ₹' + cr(o.san) + ' Cr sanctioned (' + pct.toFixed(1) + '%) · FY ' + o.fy;
      putField(r.id, 'fund', { value: value, source: 'https://mlalads.odisha.gov.in/IPMS/Report', quote: (o.name + ' FY ' + o.fy + ': sanctioned ₹' + cr(o.san) + ' Cr, expenditure ₹' + cr(o.exp) + ' Cr across ' + o.n + ' projects (mlalads.odisha.gov.in ledger)').slice(0, 240), basis: 'Odisha MLALADS public project ledger' }, {});
      hit++;
    }
    console.log('Odisha MLALADS: fund stored for', hit, 'of', ours.length, 'Odisha MLAs', missed.length ? ('| not matched: ' + missed.slice(0, 8).join(', ')) : '');
  }
  // 2) Assembly directory: office phone + e-mail per MLA
  const base = 'https://assembly.odisha.gov.in/MemberofAssembly.aspx';
  const home = await fetchText(base);
  const opts = [...new Set([...home.matchAll(/MemberofAssembly\.aspx\?filterType=constituency&filterValue=([^'\s]+)'/g)].map((m) => 'https://assembly.odisha.gov.in/MemberofAssembly.aspx?filterType=constituency&filterValue=' + m[1].replace(/&amp;/g, '&')))];
  console.log('Odisha Assembly directory: constituency links on page', opts.length);
  // Name/cons lookups for the 148 Odisha MLAs
  const ours = idx.filter((r) => r.h === 'MLA' && norm(r.s) === 'odisha');
  const byCons = {};
  ours.forEach((r) => { const k = normCons(r.c); (byCons[k] = byCons[k] || []).push(r); });
  let ce = 0, cp = 0, seen = 0;
  await pool(opts, 4, async (url) => {
    const html = await fetchText(url);
    if (!html) return;
    const blocks = html.split(/memeber-item/).slice(1);
    for (const b of blocks) {
      const chunk = b.split(/class="pev-part"|<\/section>/)[0];
      const nm = (chunk.match(/<h3><span>([^<]+)<\/span><\/h3>/) || [])[1] || '';
      const cn = (chunk.match(/Constituency Name:<\/td><td>([^<]+)<\/td>/) || [])[1] || '';
      if (!nm || !cn) continue;
      seen++;
      const cons = cn.split(' - (')[0].replace(/\s*\(\s*/, ' (').trim();
      let cands = byCons[normCons(cons)] || [];
      if (!cands.length) cands = ours.filter((r) => nameScore(r.n, nm) >= 0.75);
      if (!cands.length) continue;
      cands = cands.slice().sort((a, b) => nameScore(b.n, nm) - nameScore(a.n, nm));
      if (nameScore(cands[0].n, nm) < 0.25) continue;
      const r = cands[0];
      const ph = (chunk.match(/fa-phone'><\/i>\s*([^<]+)</) || [])[1] || '';
      const emRaw = (chunk.match(/fa-envelope'><\/i>\s*([^<]+)</) || [])[1] || '';
      const em = emRaw.replace(/\[dot\]/gi, '.').replace(/\[at\]/gi, '@').replace(/\s+/g, '').trim();
      const phoneDigits = ph.replace(/[^\d]/g, '');
      if (/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(em)) {
        putField(r.id, 'email', { value: em, source: url, quote: ('Email: ' + emRaw).slice(0, 120), basis: 'Odisha Legislative Assembly member directory' }, {});
        ce++;
      }
      if (phoneDigits.length >= 10 && phoneDigits.length <= 13) {
        putField(r.id, 'phone', { value: ph.replace(/\s+/g, ' ').trim().slice(0, 30), source: url, quote: ('Phone: ' + ph).slice(0, 120), basis: 'Odisha Legislative Assembly member directory' }, {});
        cp++;
      }
    }
  });
  console.log('Odisha Assembly directory: members seen', seen, '| emails stored', ce, '| phones stored', cp);
}

// ---------------------------------------------------------------- Bihar + Kerala Assembly member directories (office mobile + email)
async function passBkContacts() {
  // Bihar: vidhansabha.bihar.gov.in/Knowyourmla.html rows = Cons No, photo, Cons Name, Name, Gender, Party, Mobile, (commented) Email
  const b = await fetchText('https://vidhansabha.bihar.gov.in/Knowyourmla.html', 25000);
  let be = 0, bp = 0, bm = 0;
  if (b) {
    const ours = idx.filter((r) => r.h === 'MLA' && norm(r.s) === 'bihar');
    const byCons = {}; ours.forEach((r) => { const k = normCons(r.c); (byCons[k] = byCons[k] || []).push(r); });
    const rows = b.split(/<tr[\s>]/i).slice(1);
    for (const row of rows) {
      const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => m[1]);
      if (cells.length < 6) continue;
      const txt = (h) => clean(h).replace(/_+$/, '').trim();
      const cons = txt(cells[2]), name = txt(cells[3]), phone = txt(cells[6] || '');
      const email = (row.match(/<!--\s*<td>\s*([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})\s*<\/td>\s*-->/i) || [])[1] || '';
      if (!cons || !name) continue;
      let cands = (byCons[normCons(cons)] || []).slice();
      if (!cands.length) continue;
      cands = cands.sort((x, y) => nameScore(y.n, name) - nameScore(x.n, name));
      if (nameScore(cands[0].n, name) < 0.2) continue;
      const r = cands[0];
      const url = 'https://vidhansabha.bihar.gov.in/Knowyourmla.html';
      if (/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)) {
        putField(r.id, 'email', { value: email, source: url, quote: ('Email ID: ' + email + ' (' + name + ', ' + cons + ')').slice(0, 130), basis: 'Bihar Vidhan Sabha Know Your MLA directory' }, {});
        be++;
      }
      if (/^[6-9]\d{9}$/.test(phone)) {
        putField(r.id, 'phone', { value: phone, source: url, quote: ('Mobile: ' + phone + ' (' + name + ', ' + cons + ')').slice(0, 120), basis: 'Bihar Vidhan Sabha Know Your MLA directory' }, {});
        bp++;
      }
      bm++;
    }
    console.log('Bihar directory: matched', bm, 'of', ours.length, 'MLAs | emails', be, '| phones', bp);
  } else console.log('Bihar directory unavailable');
  // Kerala: niyamasabha.org/codes/members.htm rows = name (profile pdf), constituency, email (png link filename), mobile
  const k = await fetchText('https://www.niyamasabha.org/codes/members.htm', 25000);
  let ke = 0, kp = 0, km = 0;
  if (k) {
    const ours = idx.filter((r) => r.h === 'MLA' && norm(r.s) === 'kerala');
    const byCons = {}; ours.forEach((r) => { const kk = normCons(r.c); (byCons[kk] = byCons[kk] || []).push(r); });
    const rows = k.split(/<tr[\s>]/i).slice(1);
    for (const row of rows) {
      if (!/pics\/Email|Email%20ID|email%20id/i.test(row)) continue;
      const eh = (row.match(/href=["'][^"']*?(?:Email%20ID|email%20id)[^"']*?([A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,})\.png/i) || [])[1] || '';
      let em = ''; try { em = decodeURIComponent(eh); } catch (e) { em = eh; }
      const pm = row.match(/>\s*([6-9]\d{9})\s*</);
      const phone = pm ? pm[1] : '';
      /* the row markup varies (links, bold, fonts): find the seat by matching one of our constituency
         names inside the row's own text instead of relying on a fixed cell position */
      const rowTxt = clean(row).toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ');
      let best = null, bestLen = 0;
      for (const r of ours) {
        const cn = normCons(r.c); // letters only
        if (cn.length < 4) continue;
        const words = String(r.c || '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9 ]/g, ' ').trim();
        if (!words) continue;
        if (rowTxt.indexOf(words) > -1 && words.length > bestLen) { best = r; bestLen = words.length; }
      }
      if (!best && phone) {
        // last resort: any one token of a constituency name unique in this row
        for (const r of ours) {
          const t0 = String(r.c || '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9 ]/g, ' ').trim().split(' ').filter((x) => x.length > 4)[0];
          if (t0 && rowTxt.indexOf(t0) > -1 && t0.length > bestLen) { best = r; bestLen = t0.length; }
        }
      }
      if (!best) continue;
      const r = best;
      const name = clean((row.match(/<b>\s*<a[^>]*>\s*<font[^>]*>([\s\S]*?)<\/font>/i) || [])[1] || '') || r.n;
      const cons = r.c;
      const url = 'https://www.niyamasabha.org/codes/members.htm';
      if (/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(em)) {
        putField(r.id, 'email', { value: em, source: url, quote: ('Email ID: ' + em + ' (' + name + ', ' + cons + ')').slice(0, 130), basis: 'Kerala Legislature member directory' }, {});
        ke++;
      }
      if (/^[6-9]\d{9}$/.test(phone)) {
        putField(r.id, 'phone', { value: phone, source: url, quote: ('Mobile: ' + phone + ' (' + name + ', ' + cons + ')').slice(0, 120), basis: 'Kerala Legislature member directory' }, {});
        kp++;
      }
      km++;
    }
    console.log('Kerala directory: matched', km, 'of', ours.length, 'MLAs | emails', ke, '| phones', kp);
  } else console.log('Kerala directory unavailable');
}

// ---------------------------------------------------------------- NVIDIA NIM + Bing for the live queue's remaining fields
const ALLOW_HOST = /(^|\.)(myneta\.info|sansad\.in|prsindia\.org|gov\.in|nic\.in|ac\.in|india\.gov\.in|wikipedia\.org)$/i;
function decodeBing(u) { try { let b = u.replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) b += '='; return Buffer.from(b, 'base64').toString('utf8'); } catch (e) { return ''; } }
async function bingLinks(query) {
  const html = await fetchText('https://www.bing.com/search?q=' + encodeURIComponent(query), 14000, 1);
  const links = [];
  for (const m of html.matchAll(/u=a1([A-Za-z0-9_-]{20,})/g)) { const u = decodeBing(m[1]); if (/^https?:\/\//i.test(u)) links.push(u); }
  for (const m of html.matchAll(/href="(https?:\/\/[^"]+)"/g)) { if (!/bing\.com|microsoft\.com|msn\.com|go\.microsoft/i.test(m[1])) links.push(m[1]); }
  const out = [];
  for (const u of links) { try { if (!ALLOW_HOST.test(new URL(u).hostname)) continue; if (!out.includes(u)) out.push(u); } catch (e) {} if (out.length >= 4) break; }
  return out;
}
function snip(text, max = 3600) {
  if (!text) return '';
  const re = /attendance|fund|mla.?lad|mlalad|mplads|convict|e-?mail|phone|mobile|telephone|contact|%|percent/gi;
  const win = []; let m, last = -1;
  while ((m = re.exec(text)) && win.length < 12) { const a = Math.max(0, m.index - 300), b = Math.min(text.length, m.index + 420); if (a > last) win.push(text.slice(a, b)); last = b; }
  return (text.slice(0, 500) + ' ' + win.join(' … ')).replace(/\s+/g, ' ').trim().slice(0, max);
}
function validField(key, f, evidence) {
  if (!f || typeof f !== 'object') return null;
  let value = String(f.value == null ? '' : f.value).trim();
  const src = String(f.source || '').trim(), quote = String(f.quote || '').trim();
  if (!value || value.length > 200 || quote.length < 5) return null;
  const ev = evidence.find((e) => e.label === src) || evidence.find((e) => e.url === src);
  if (!ev) return null;
  const q = norm(quote);
  if (!q || !norm(ev.text).includes(q)) return null;
  const digits = (value.match(/\d+(?:\.\d+)?/g) || []).filter((x) => x.length >= 2);
  if (digits.length && !digits.some((d) => q.includes(d))) return null;
  const mail = value.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i);
  if (mail && !q.includes(mail[0].toLowerCase())) return null;
  if (key === 'email' && !mail) return null;
  if (key === 'phone' && !/(?:\+?91[\s-]?)?\d[\d\s-]{7,}/.test(value)) return null;
  if (key === 'attendance' && !/%|percent/i.test(value)) return null;
  return { value: value.slice(0, 180), source: ev.url, quote: quote.slice(0, 240), checked: now(), model: LIGHTNING_MODEL };
}
async function passNim() {
  let queue = [];
  try { const qj = await (await fetch(QUEUE_URL + '?cb=' + Date.now(), { headers: { accept: 'application/json', 'user-agent': 'SaralHelp-public-records/1.0' } })).json(); queue = Array.isArray(qj.queue) ? qj.queue : []; } catch (e) { console.log('queue unavailable', e.message); }
  if (!queue.length) return;
  const FIELDS = ['attendance', 'fund', 'email', 'phone', 'convictions'];
  const SYS = 'You extract facts about Indian elected representatives ONLY from the EVIDENCE blocks given by the user. ' +
    'Return ONLY a JSON object with keys attendance, fund, convictions, email, phone. Each value must be either null or ' +
    '{"value":"short answer (max 110 chars)","source":"S1","quote":"exact short substring copied from that evidence"}. ' +
    'Rules: attendance = percentage of sitting days attended in the House; fund = MLA local area development fund (MLALAD) or MPLADS ' +
    'utilisation/allocation figures; convictions = criminal conviction details, or "No convictions declared" when the affidavit "Cases where ' +
    'Convicted" table shows No Cases; email and phone = public official contact details of THIS person. Never use outside knowledge. ' +
    'If the evidence does not explicitly state the value for this person, use null. Never guess numbers, emails, phone numbers or URLs.';
  let filled = 0, done = 0;
  await pool(queue.slice(0, 40), 4, async (item) => {
    const id = item.id, r = details[id] || byId[id]; if (!r) return;
    const e = ensureEntry(id, item);
    const missing = ['attendance', 'fund', 'email', 'phone'].filter((k) => !e.fields[k]);
    if (!missing.length) { done++; return; }
    const name = r.name || item.name || '', role = r.house || item.house || 'MLA', consti = r.constituency || item.constituency || '', state = r.state || item.state || '';
    const evidence = [];
    const addEv = (url, html, label) => { if (!url || !html) return; const text = snip(clean(html)); if (text.length > 120) evidence.push({ label, url, text }); };
    let n = 1;
    if (r.source) addEv(r.source, await fetchText(r.source, 8000, 1), 'S' + n++);
    const official = r.contacts && r.contacts.official;
    if (official && official !== r.source) addEv(official, await fetchText(official, 8000, 1), 'S' + n++);
    const q = '"' + name + '" ' + consti + ' ' + state + ' ' + role + ' official contact email phone attendance MLA LAD fund utilisation';
    let extra = []; try { extra = await bingLinks(q); } catch (err) {}
    for (const u of extra.slice(0, 2)) { if (evidence.some((x) => x.url === u)) continue; addEv(u, await fetchText(u, 8000, 1), 'S' + n++); }
    if (evidence.length) {
      try {
        const raw = await nimChat(LIGHTNING_MODEL, [{ role: 'system', content: SYS }, { role: 'user', content: 'Representative: ' + name + ' | ' + role + ' | ' + consti + ' | ' + state + ' | ' + (r.party || '') + '\n\nEVIDENCE:\n' + evidence.map((x) => '[' + x.label + '] ' + x.url + '\n' + x.text).join('\n\n') }], { temperature: 0, max_tokens: 900, timeoutMs: 30000, thinking: false });
        const m = String(raw).match(/\{[\s\S]*\}/); const j = m ? JSON.parse(m[0]) : null;
        let added = 0;
        for (const k of missing) { const v = validField(k, j && j[k], evidence); if (v) { e.fields[k] = v; added++; } }
        if (added) filled++;
        console.log('NIM', id, name, '| filled', added, added ? Object.keys(e.fields).filter((k) => e.fields[k].model === LIGHTNING_MODEL).join(',') : '');
      } catch (err) { console.log('NIM fail', id, String(err.message).slice(0, 100)); }
    }
    done++;
  });
  console.log('NIM pass: queue', queue.length, 'processed', done, 'with new fields', filled);
}

async function main() {
  if (want('convictions')) passConvictions();
  if (want('attendance-mp')) await passAttendanceMp();
  if (want('attendance-mla')) await passAttendanceMla();
  if (want('odisha')) await passOdisha();
  if (want('contacts2')) await passBkContacts();
  if (NIM || want('nim')) await passNim();
  fs.writeFileSync(STORE, JSON.stringify(store, null, 1));
  fs.writeFileSync(path.join(OUT, 'verified-fields.v1.json'), JSON.stringify(store));
  const ids = Object.keys(store);
  const counts = {};
  ids.forEach((id) => Object.keys(store[id].fields || {}).forEach((k) => { counts[k] = (counts[k] || 0) + 1; }));
  console.log('store records', ids.length, JSON.stringify(counts));
  if (UPLOAD) {
    await putR2Object({ key: R2_KEY, body: JSON.stringify(store), contentType: 'application/json; charset=utf-8', cacheControl: 'public, max-age=300' });
    console.log('uploaded', R2_KEY);
  }
}
main().catch((e) => { console.error('public-records failed:', e.stack || e.message); process.exit(1); });
