// Aggregate cached MyNeta records into index.json + per-state detail files for R2.
import fs from 'node:fs';
import path from 'node:path';
const ROOT = 'D:/project/website';
const CACHE = path.join(ROOT, 'data/reps/cache');
const OUT = path.join(ROOT, 'data/reps/out');
fs.mkdirSync(OUT, { recursive: true });

const PAGE_STATE = {
  LokSabha2024: { house: 'MP', state: 'India' },
  AndhraPradesh2024: { house: 'MLA', state: 'Andhra Pradesh' }, ArunachalPradesh2024: { house: 'MLA', state: 'Arunachal Pradesh' },
  Assam2026: { house: 'MLA', state: 'Assam' }, Bihar2025: { house: 'MLA', state: 'Bihar' }, Chhattisgarh2023: { house: 'MLA', state: 'Chhattisgarh' },
  Delhi2025: { house: 'MLA', state: 'Delhi' }, goa2022: { house: 'MLA', state: 'Goa' }, Gujarat2022: { house: 'MLA', state: 'Gujarat' },
  Haryana2024: { house: 'MLA', state: 'Haryana' }, HimachalPradesh2022: { house: 'MLA', state: 'Himachal Pradesh' },
  JammuKashmir2024: { house: 'MLA', state: 'Jammu & Kashmir' }, Jharkhand2024: { house: 'MLA', state: 'Jharkhand' },
  Karnataka2023: { house: 'MLA', state: 'Karnataka' }, Kerala2026: { house: 'MLA', state: 'Kerala' }, MadhyaPradesh2023: { house: 'MLA', state: 'Madhya Pradesh' },
  Maharashtra2024: { house: 'MLA', state: 'Maharashtra' }, manipur2022: { house: 'MLA', state: 'Manipur' }, Meghalaya2023: { house: 'MLA', state: 'Meghalaya' },
  Mizoram2023: { house: 'MLA', state: 'Mizoram' }, Nagaland2023: { house: 'MLA', state: 'Nagaland' }, Odisha2024: { house: 'MLA', state: 'Odisha' },
  Puducherry2026: { house: 'MLA', state: 'Puducherry' }, punjab2022: { house: 'MLA', state: 'Punjab' }, Rajasthan2023: { house: 'MLA', state: 'Rajasthan' },
  Sikkim2024: { house: 'MLA', state: 'Sikkim' }, TamilNadu2026: { house: 'MLA', state: 'Tamil Nadu' }, Telangana2023: { house: 'MLA', state: 'Telangana' },
  Tripura2023: { house: 'MLA', state: 'Tripura' }, uttarakhand2022: { house: 'MLA', state: 'Uttarakhand' }, uttarpradesh2022: { house: 'MLA', state: 'Uttar Pradesh' },
  WestBengal2026: { house: 'MLA', state: 'West Bengal' }
};
const STATE_FIX = { 'Jammu And Kashmir': 'Jammu & Kashmir', Chattisgarh: 'Chhattisgarh', Orissa: 'Odisha', Pondicherry: 'Puducherry', 'Nct Of Delhi': 'Delhi', 'National Capital Territory Of Delhi': 'Delhi' };
function titleCase(s) {
  s = String(s || '').trim();
  if (!s) return s;
  if (s !== s.toUpperCase()) return s; // already mixed case
  return s.toLowerCase().replace(/(^|[\s\-'(.])([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/\bLate\b/gi, 'Late');
}
function slug(s) { return String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
function fixRel(s) { return String(s || '').replace(/\bLAte\b/g, 'Late').replace(/\bLate\b/g, 'Late').trim(); }
function normState(s) { s = titleCase(String(s || '').trim()); return STATE_FIX[s] || s; }

const index = [];
const groups = {};
for (const page of Object.keys(PAGE_STATE)) {
  const dir = path.join(CACHE, page);
  if (!fs.existsSync(dir)) continue;
  const cfg = PAGE_STATE[page];
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.json'));
  for (const f of files) {
    let r;
    try { r = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { continue; }
    const house = r.house || cfg.house;
    const state = normState(house === 'MP' ? (r.state || 'India') : cfg.state);
    const district = house === 'MLA' ? titleCase(r.district || '') : '';
    const name = titleCase(r.name || '');
    const constituency = titleCase(r.constituency || '');
    const gkey = (house === 'MP' ? 'mp-' : 'mla-') + slug(state);
    const rec = {
      id: (house === 'MP' ? 'mp' : 'mla') + '-' + page.toLowerCase() + '-' + r.id,
      house, name, state, district, constituency,
      party: r.party || '', age: r.age || null, photo: r.photo || '',
      relative_name: fixRel(r.relative_name || ''),
      self_profession: r.self_profession || '', spouse_profession: r.spouse_profession || '',
      education: r.education || '', education_detail: r.education_detail || '',
      assets: r.assets, liabilities: r.liabilities, movable_assets: r.movable_assets, immovable_assets: r.immovable_assets,
      crime_count: r.crime_count || 0, cases: r.cases || [], itr: r.itr || [],
      election: r.election || page, source: r.source || '', fetched_at: r.fetched_at || '',
      group: gkey
    };
    if (!groups[gkey]) groups[gkey] = {};
    groups[gkey][rec.id] = rec;
    index.push({
      id: rec.id, h: house, n: name, s: state, c: constituency, d: district, p: rec.party,
      a: rec.age, ph: rec.photo, cr: rec.crime_count, as: rec.assets, li: rec.liabilities, g: gkey
    });
  }
}
index.sort((a, b) => a.h.localeCompare(b.h) || a.s.localeCompare(b.s) || a.c.localeCompare(b.c));
for (const g of Object.keys(groups)) fs.writeFileSync(path.join(OUT, g + '.json'), JSON.stringify(groups[g]));
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ generated: new Date().toISOString(), source: 'myneta.info (ADR) candidate affidavits', count: index.length, records: index }));
const mps = index.filter(r => r.h === 'MP').length;
console.log('index', index.length, 'MPs', mps, 'MLAs', index.length - mps, 'groups', Object.keys(groups).length);
for (const g of Object.keys(groups).sort()) if (g.startsWith('mp-') || g === 'mla-odisha') console.log(' ', g, Object.keys(groups[g]).length, (fs.statSync(path.join(OUT, g + '.json')).size / 1024).toFixed(0) + 'KB');
console.log('index size', (fs.statSync(path.join(OUT, 'index.json')).size / 1024).toFixed(0) + 'KB');
