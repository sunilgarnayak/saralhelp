// Rebuild data/reps/extra-mla.json: winners of the 17 assembly seats that MyNeta's latest
// winners lists omit, taken from the Wikipedia election-result tables. Basic fields only.
import fs from 'node:fs';
const PAGES = {
  'Andhra Pradesh': ['2024 Andhra Pradesh Legislative Assembly election', ['Puttaparthi']],
  'Arunachal Pradesh': ['2024 Arunachal Pradesh Legislative Assembly election', ['Sagalee']],
  'Goa': ['2022 Goa Legislative Assembly election', ['Vasco-Da-Gama', 'Curtorim']],
  'Gujarat': ['2022 Gujarat Legislative Assembly election', ['Shehra']],
  'Jharkhand': ['2024 Jharkhand Legislative Assembly election', ['Bermo']],
  'Karnataka': ['2023 Karnataka Legislative Assembly election', ['Sarvagnanagar']],
  'Kerala': ['2026 Kerala Legislative Assembly election', ['Elathur', 'Thrikkakara', 'Peerumade', 'Thiruvananthapuram', 'Kattakkada']],
  'Maharashtra': ['2024 Maharashtra Legislative Assembly election', ['Mumbra-Kalwa', 'Malshiras (SC)']],
  'Mizoram': ['2023 Mizoram Legislative Assembly election', ['Lengteng']],
  'Tamil Nadu': ['2026 Tamil Nadu Legislative Assembly election', ['Thiruvallur']],
  'West Bengal': ['2026 West Bengal Legislative Assembly election', ['Noapara']]
};
const OUT = 'D:/project/website/data/reps/extra-mla.json';
const clean = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/&#160;|&nbsp;/g, ' ').replace(/&#91;[^&]*&#93;/g, '').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const out = [];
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
for (const [state, [title, wanted]] of Object.entries(PAGES)) {
  const api = 'https://en.wikipedia.org/w/api.php?action=parse&page=' + encodeURIComponent(title) + '&prop=text&format=json&redirects=1&origin=*';
  let j;
  try { j = await getJson(api); } catch (e) { console.log(state, 'FETCH FAIL', e.message); continue; }
  if (!j.parse) { console.log(state, 'NO PAGE'); continue; }
  const html = j.parse.text['*'];
  const tables = [...html.matchAll(/<table[\s\S]*?<\/table>/g)].map(m => m[0]);
  let best = null;
  for (const t of tables) {
    const rows = (t.match(/<tr[^>]*>[\s\S]*?<\/tr>/g) || []);
    const headRows = rows.slice(0, 3).map(tr => [...tr.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map(m => clean(m[1])));
    const flat = headRows.filter(h => h.length > 3).map(h => h.join(' | ')).join(' || ');
    if (/constituency/i.test(flat) && /winner/i.test(flat) && /party/i.test(flat)) { best = { rows }; break; }
  }
  if (!best) { console.log(state, 'NO RESULT TABLE'); continue; }
  const found = {};
  for (const tr of best.rows) {
    const cells = [...tr.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map(m => clean(m[1]));
    if (cells.length < 5) continue;
    let no = -1;
    for (let i = 0; i < Math.min(3, cells.length); i++) if (/^\d{1,3}$/.test(cells[i])) { no = i; break; }
    if (no < 0 || no + 1 >= cells.length) continue;
    const constituency = cells[no + 1];
    if (!wanted.some(w => w.toLowerCase() === constituency.toLowerCase())) continue;
    const numLike = c => !c || /^[\d,.\s%]+$/.test(c) || /^(—|-|–)$/.test(c);
    let wi = no + 2; while (wi < cells.length && numLike(cells[wi])) wi++;
    let pi = wi + 1; while (pi < cells.length && numLike(cells[pi])) pi++;
    found[constituency.toLowerCase()] = {
      no: Number(cells[no]), state, constituency, district: /^\d+$/.test(cells[0]) ? '' : (cells[0] || ''),
      name: cells[wi] || '', party: cells[pi] || '', election: title.replace(/^\d{4}\s+/, '').replace(/\s*election$/i, ''),
      source: 'https://en.wikipedia.org/wiki/' + encodeURIComponent(title.replace(/ /g, '_')), source_title: title
    };
  }
  for (const w of wanted) {
    const rec = found[w.toLowerCase()];
    if (!rec || !rec.name) { console.log('MISSING FROM WIKI:', state, w); continue; }
    out.push(rec);
    console.log(state, '|', rec.constituency, '=>', rec.name, '(' + rec.party + ')');
  }
}
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log('extra-mla.json written', out.length);
