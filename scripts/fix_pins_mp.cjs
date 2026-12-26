// Sanity pass over data/reps/out/pins.json: a PIN's MP seat must be in the same state as the PIN.
//   - collapses duplicate MP seat names (Aurangabad, Maharajganj, Hamirpur exist in two states) to the
//     one in the PIN's state
//   - for an assembly that mostly maps to one PC, replaces a stray cross-state PC with the majority one
//     only when that majority PC names a single MP seat in the same state
// Run: node scripts/fix_pins_mp.cjs   (writes pins.json in place)
const fs = require('fs');
const ROOT = 'D:/project/website';
const pinsPath = ROOT + '/data/reps/out/pins.json';
const idx = JSON.parse(fs.readFileSync(ROOT + '/data/reps/out/index.json', 'utf8')).records;
const pins = JSON.parse(fs.readFileSync(pinsPath, 'utf8'));
const byId = {}; idx.forEach((r) => { byId[r.id] = r; });
const mps = idx.filter((r) => r.h === 'MP');
const normState = (s) => String(s || '').toLowerCase().replace(/&/g, 'and').replace(/\band\b/g, ' ').replace(/[^a-z]/g, '');
const stateOf = (r) => normState(r.s);
const byConsState = {}; mps.forEach((r) => { const k = String(r.c).toLowerCase() + '|' + stateOf(r); (byConsState[k] = byConsState[k] || []).push(r); });

// majority PC per (state, assembly)
const pairs = {};
for (const v of Object.values(pins)) { if (!v || !v.a || !v.p) continue; const k = normState(v.s) + '|' + v.a; (pairs[k] = pairs[k] || {}); pairs[k][v.p] = (pairs[k][v.p] || 0) + 1; }
const maj = {}; for (const [k, m] of Object.entries(pairs)) maj[k] = Object.entries(m).sort((a, b) => b[1] - a[1])[0][0];

let fixedState = 0, collapsed = 0, unresolved = 0; const ex = [];
for (const [pin, v] of Object.entries(pins)) {
  if (!v || !v.a) continue;
  const sN = normState(v.s);
  const ids = (v.mp || []).filter((id) => byId[id]);
  const wrong = ids.filter((id) => byId[id].s && sN && stateOf(byId[id]) !== sN);
  if (!wrong.length) continue;
  // 1) same-name seat in the PIN's own state
  let cand = null;
  const names = new Set(wrong.map((id) => byId[id].c.toLowerCase()));
  for (const nm of names) { const l = (byConsState[nm + '|' + sN] || []); if (l.length === 1) cand = l[0]; }
  // 2) majority PC of this assembly, resolved to a single same-state seat
  if (!cand) {
    const k = sN + '|' + v.a; const mj = (maj[k] || '').toLowerCase();
    const l = mj ? (byConsState[mj + '|' + sN] || []) : [];
    if (l.length === 1) cand = l[0];
  }
  if (!cand) { unresolved++; if (ex.length < 10) ex.push(pin + ' ' + v.s + '/' + v.a + ' mp=' + wrong.map((id) => byId[id].n + ' (' + byId[id].s + '/' + byId[id].c + ')').join(', ')); continue; }
  if (cand.c.toLowerCase() === (byId[wrong[0]] || {}).c.toLowerCase()) collapsed++; else fixedState++;
  v.p = cand.c; v.mp = [cand.id];
}
fs.writeFileSync(pinsPath, JSON.stringify(pins));
console.log(JSON.stringify({ fixedState, collapsed, unresolved }));
if (ex.length) console.log('unresolved examples:\n' + ex.join('\n'));
