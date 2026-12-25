// Merge data/reps/mlc-source.json into data/reps/out: writes mlc-<state>.json groups and appends
// MLC records to index.json. Run after tools/reps/build.mjs and tools/reps/enrich.mjs.
import fs from 'node:fs';
import path from 'node:path';
const OUT = 'D:/project/website/data/reps/out';
const src = JSON.parse(fs.readFileSync('D:/project/website/data/reps/mlc-source.json', 'utf8'));
const slug = s => String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const idxPath = path.join(OUT, 'index.json');
const idx = JSON.parse(fs.readFileSync(idxPath, 'utf8'));
const keep = idx.records.filter(r => r.h !== 'MLC');
const added = [];
for (const [state, c] of Object.entries(src.councils)) {
  const g = 'mlc-' + slug(state);
  const group = {};
  c.members.forEach((m, i) => {
    const id = 'mlc-' + slug(state) + '-' + String(i + 1).padStart(3, '0');
    const quota = m.constituency || m.category || '';
    const rec = {
      id, house: 'MLC', name: m.name, state, district: '', constituency: quota,
      party: m.party || '', age: null, photo: '', relative_name: '', self_profession: '', spouse_profession: '',
      education: '', education_detail: '', assets: null, liabilities: null, movable_assets: null, immovable_assets: null,
      crime_count: 0, cases: [], itr: [], term_start: m.term_start || '', term_end: m.term_end || '',
      election: 'Legislative Council term to ' + (m.term_end || ''), source: c.page, fetched_at: new Date().toISOString(), group: g,
      source_note: 'Current MLC per Wikipedia list of members; MLCs are not tied to a single PIN code'
    };
    group[id] = rec;
    added.push({ id, h: 'MLC', n: m.name, s: state, c: quota, d: '', p: m.party || '', a: null, ph: '', cr: 0, as: null, li: null, g });
  });
  fs.writeFileSync(path.join(OUT, g + '.json'), JSON.stringify(group));
  console.log(state, 'MLCs', c.members.length, '/ strength', c.strength);
}
const records = keep.concat(added).sort((a, b) => a.h.localeCompare(b.h) || a.s.localeCompare(b.s) || a.c.localeCompare(b.c));
fs.writeFileSync(idxPath, JSON.stringify({ ...idx, generated: new Date().toISOString(), count: records.length, records }));
console.log('index now', records.length, 'records incl MLC', added.length);
