// Fetch current Members of the Legislative Council (MLCs) for the six states that have a
// Legislative Council (Andhra Pradesh, Bihar, Karnataka, Maharashtra, Telangana, Uttar Pradesh)
// from the Wikipedia "List of members of the ... Legislative Council" pages.
// Writes data/reps/mlc-source.json. J&K is unicameral since 2019 and has no council.
import fs from 'node:fs';
const OUT = 'D:/project/website/data/reps/mlc-source.json';
const TODAY = new Date('2026-12-25');
const PAGES = {
  'Andhra Pradesh': 'List of members of the Andhra Pradesh Legislative Council',
  'Bihar': 'List of members of the Bihar Legislative Council',
  'Karnataka': 'List of members of the Karnataka Legislative Council',
  'Maharashtra': 'List of members of the Maharashtra Legislative Council',
  'Telangana': 'List of members of the Telangana Legislative Council',
  'Uttar Pradesh': 'List of members of the Uttar Pradesh Legislative Council'
};
const STRENGTH = { 'Andhra Pradesh': 58, 'Bihar': 75, 'Karnataka': 75, 'Maharashtra': 78, 'Telangana': 40, 'Uttar Pradesh': 100 };
const MON = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
const dateRe = /^(\d{1,2}[- ][A-Za-z]{3,}[- ]\d{4}|[A-Za-z]{3,}[- ]\d{4}|\d{4})$/;
function parseDate(s) {
  s = String(s || '').trim(); if (!s) return null;
  let m = s.match(/(\d{1,2})[- ]([A-Za-z]{3,})[- ](\d{4})/);
  if (m) { const mo = MON[m[2].slice(0, 3).toLowerCase()]; return mo == null ? null : new Date(Number(m[3]), mo, Number(m[1])); }
  m = s.match(/([A-Za-z]{3,})[- ](\d{4})/);
  if (m) { const mo = MON[m[1].slice(0, 3).toLowerCase()]; return mo == null ? null : new Date(Number(m[2]), mo, 28); }
  m = s.match(/^(\d{4})$/); return m ? new Date(Number(m[1]), 11, 31) : null;
}
const clean = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/&#160;|&nbsp;/g, ' ').replace(/&#91;[^&]*&#93;/g, '').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
async function getJson(url) {
  let last;
  for (let a = 0; a < 6; a++) {
    try {
      const c = new AbortController(); const t = setTimeout(() => c.abort(), 25000);
      const r = await fetch(url, { signal: c.signal, headers: { 'User-Agent': 'SaralHelp/1.0 (contact@saralhelp.com)' } });
      clearTimeout(t);
      if (r.ok) return await r.json();
      last = new Error('HTTP ' + r.status);
    } catch (e) { last = e; }
    await new Promise(res => setTimeout(res, 2500 * (a + 1)));
  }
  throw last;
}
const isPartyLike = c => c && !dateRe.test(c) && !/^\d+$/.test(c) && c.length <= 60;
const out = {};
for (const [state, title] of Object.entries(PAGES)) {
  let j;
  try {
    j = await getJson('https://en.wikipedia.org/w/api.php?action=parse&page=' + encodeURIComponent(title) + '&prop=text&format=json&redirects=1&origin=*');
  } catch (e) { console.log(state, 'FETCH FAIL', e.message); continue; }
  if (!j.parse) { console.log(state, 'NO PAGE'); continue; }
  const tables = [...j.parse.text['*'].matchAll(/<table[\s\S]*?<\/table>/g)].map(m => m[0]);
  const rowList = t => (t.match(/<tr[^>]*>[\s\S]*?<\/tr>/g) || []).map(tr => [...tr.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map(m => clean(m[1])));
  // pick the current-members table (has Party + Term start/Term end), not former-members tables
  let rows = [];
  for (const t of tables) {
    const rr = rowList(t);
    const head = (rr[0] || []).join(' | ');
    if (/party/i.test(head) && /member|name/i.test(head) && /term start|term end|tenure/i.test(head) && rr.length > 20) { rows = rr; break; }
  }
  if (!rows.length) { console.log(state, 'NO MEMBER TABLE'); continue; }
  const members = [];
  if (state === 'Karnataka') {
    let category = '';
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i].map(x => x.trim());
      if (row.length === 1 && /^(elected|nominated) by/i.test(row[0])) { category = row[0]; continue; }
      if (!/^\d+$/.test(row[0] || '')) continue;
      const name = (row[2] && !/^[A-Z]{2,5}$/.test(row[2]) && row[2].length > 2) ? row[2] : row[1];
      if (!name) continue;
      const nameIdx = row.indexOf(name);
      const party = row.slice(nameIdx + 1).find(c => isPartyLike(c) && !/^\d+$/.test(c) && !dateRe.test(c)) || '';
      const dates = row.filter(c => dateRe.test(c));
      const endRaw = dates.length ? dates[dates.length - 1] : '';
      const end = parseDate(endRaw);
      if (!end || end < TODAY) continue;
      const consti = row[1] && row[1] !== name ? row[1] : (category || '');
      members.push({ name: name.replace(/\s*\*+$/, '').trim(), party, constituency: consti, category, term_start: dates[0] || '', term_end: endRaw });
    }
  } else {
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i].map(x => x.trim());
      const name = (row[0] || '').replace(/\s*\*+$/, '').trim();
      if (!name || /^(member|name)$/i.test(name)) continue;
      const dates = row.filter(c => dateRe.test(c));
      const endRaw = dates.length ? dates[dates.length - 1] : '';
      const end = parseDate(endRaw);
      if (!end || end < TODAY) continue;
      const rest = row.slice(1).filter(c => c && !dateRe.test(c) && !/^\d+$/.test(c));
      const party = rest[0] || '', constituency = rest[1] || '';
      if (!party && !constituency) continue;
      members.push({ name, party, constituency, term_start: dates[0] || '', term_end: endRaw });
    }
  }
  // normalise quota labels
  for (const m of members) {
    m.name = m.name.replace(/\s+/g, ' ').trim();
    m.party = String(m.party || '').replace(/\s*\.\s*$/, '').trim();
    m.constituency = String(m.constituency || '').replace(/\s*\.\s*$/, '').trim();
  }
  out[state] = { state, page: 'https://en.wikipedia.org/wiki/' + title.replace(/ /g, '_'), strength: STRENGTH[state], members };
  console.log(state, 'current', members.length, 'of strength', STRENGTH[state]);
}
fs.writeFileSync(OUT, JSON.stringify({ fetched: '2026-12-25', source: 'Wikipedia lists of members of the Legislative Councils', councils: out }, null, 1));
console.log('mlc-source.json written', Object.values(out).reduce((n, c) => n + c.members.length, 0));
