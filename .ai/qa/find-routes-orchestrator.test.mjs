// Self-check for the Find Routes orchestrator's pure helpers.
// Run: node .ai/qa/find-routes-orchestrator.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const src = readFileSync(new URL('../../wp/find-routes.js', import.meta.url), 'utf8');
const ctx = { console, globalThis: {} };
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(src, ctx);
const R = ctx.globalThis.ShFindRoutes;

const fails = [];
let passed = 0;
function check(name, fn) {
  try { fn(); passed++; } catch (e) { fails.push(name + ': ' + e.message); }
}

// AbhiBus markdown sample (real shape, 22 Dec 2026)
const BUS = [
  '### Pune → Mumbai', '',
  'Fri, 25 Dec 2026 · 572 buses · from **₹270**', '',
  '_🌃 after midnight is the night of Thu, 24 Dec._', '',
  '| # | Time | Bus | Fare |',
  '|--:|:--|:--|--:|',
  '| 1 | 🌃 **3:50 AM** → 5:50 AM | **Prasanna - Purple Bus** · AC Sleeper (2 + 1) · ★ 3.9 | **₹2,439** |',
  '| 2 | 🌅 **6:15 AM** → 8:15 AM | **Prasanna - Purple Bus** · VOLVO 9600 SLX AC Multiaxis Sleeper (2 + 1) · ★ 3.9 | **₹2,739** |'
].join('\n');

check('bus count + starting fare', () => {
  const b = R.parseBusText(BUS);
  assert.equal(b.ok, true);
  assert.equal(b.count, 572);
  assert.equal(b.fromPrice, 270);
  assert.equal(b.rows.length, 2);
});
check('bus first row facts', () => {
  const r = R.parseBusText(BUS).rows[0];
  assert.equal(r.dep, '3:50 AM');
  assert.equal(r.arr, '5:50 AM');
  assert.equal(r.overnight, true);
  assert.equal(r.operator, 'Prasanna - Purple Bus');
  assert.equal(r.rating, '3.9');
  assert.equal(r.fare, 2439);
});
check('bus junction copy is rejected', () => {
  const b = R.parseBusText('### A → B\n\nNo buses found.');
  assert.equal(b.rows.length, 0);
});

check('clock maths', () => {
  assert.equal(R.clockMin('3:50 AM'), 230);
  assert.equal(R.clockMin('12:05 AM'), 5);
  assert.equal(R.clockMin('12:30 PM'), 750);
  assert.equal(R.clockMin(''), null);
});

check('seats: confirmed / none / out of range', () => {
  const train = { avl: { SL: ['6', '', '0'], '3A': ['', '4', '2'] } };
  const s1 = R.railSeats(train, 'SL', '2026-12-21', '2026-12-21');
  assert.equal(s1.state, 'confirmed'); assert.equal(s1.n, 6);
  assert.equal(R.railSeats(train, 'SL', '2026-12-23', '2026-12-21').state, 'none');
  assert.equal(R.railSeats(train, 'SL', '2026-12-22', '2026-12-21').state, 'unknown');
  assert.equal(R.railSeats(train, 'SL', '2027-01-05', '2026-12-21').state, 'unknown');
  assert.equal(R.railSeats(null, 'SL', '2026-12-21', '2026-12-21').state, 'unknown');
});

const rail = (seats) => ({
  id: 'rail:1', kind: 'train', short: 'rail', totalTime: 600,
  cost: { known: true, perPerson: 500, total: 500 }, seats
});
const bus = { id: 'bus:1', kind: 'bus', short: 'bus', totalTime: 700, cost: { known: true, perPerson: 400, total: 400 } };
const air = { id: 'multi:1', kind: 'multi', short: 'flight', totalTime: 300, cost: { known: true, perPerson: 4000, total: 4000 } };
const car = { id: 'road:1', kind: 'road', short: 'road', totalTime: 800, cost: { known: true, perPerson: 1000, total: 2000, travellers: 2 } };

check('confirmed rail is recommended first', () => {
  const r = R.rankRoutes([bus, rail({ state: 'confirmed', n: 4 }), air, car]);
  assert.equal(r.recommended, 'rail:1');
  assert.equal(r.cards[0], 'rail:1');
  assert.ok(r.badges['rail:1'].some((b) => b.key === 'rec'));
});
check('no confirmed seats demotes rail and warns', () => {
  const r = R.rankRoutes([rail({ state: 'none', n: 0 }), bus, air, car]);
  assert.notEqual(r.cards[0], 'rail:1');
  assert.ok(r.badges['rail:1'].some((b) => b.key === 'warn'));
  assert.equal(r.cards[0], 'multi:1');
});
check('car callout only when it beats the dearest known plan', () => {
  const r = R.rankRoutes([rail({ state: 'none', n: 0 }), bus, air, car]);
  const saves = (r.badges['road:1'] || []).find((b) => b.key === 'saves');
  assert.ok(saves, 'car should earn a saves badge vs the flight');
  assert.match(saves.label, /Saves ₹2,000 for 2 travellers vs flight/);
});
check('four cards at most, no duplicates', () => {
  const r = R.rankRoutes([rail({ state: 'none', n: 0 }), bus, air, car]);
  assert.equal(r.cards.length, 4);
  assert.equal(new Set(r.cards).size, 4);
});

/* ---------- map segments ---------- */
const PUNE = { lat: 18.5204, lon: 73.8567 };
const MUM = { lat: 19.076, lon: 72.8777 };
const cab = (a, b) => ({ mode: 'cab', geometry: [[a.lat, a.lon], [b.lat, b.lon]] });

check('car: one solid line, no dashed', () => {
  const s = R.segmentsFor([cab(PUNE, MUM)], PUNE, MUM);
  assert.equal(s.solid.length, 1);
  assert.equal(s.solid[0].length, 2);
  assert.equal(s.dashed.length, 0);
  assert.equal(JSON.stringify(s.solid[0][0]), JSON.stringify([PUNE.lon, PUNE.lat]));
});
check('rail with cabs: two cab lines solid, one hub-to-hub chord dashed', () => {
  const hubA = { lat: 18.53, lon: 73.87 }, hubB = { lat: 19.07, lon: 72.88 };
  const legs = [cab(PUNE, hubA), { mode: 'rail' }, cab(hubB, MUM)];
  const s = R.segmentsFor(legs, PUNE, MUM);
  assert.equal(s.solid.length, 2, 'each cab is its own line, never joined');
  assert.equal(s.dashed.length, 1);
  assert.equal(JSON.stringify(s.dashed[0]), JSON.stringify([[hubA.lon, hubA.lat], [hubB.lon, hubB.lat]]));
});
check('flight: an arc in the dashed group', () => {
  const s = R.segmentsFor([{ mode: 'air' }], PUNE, MUM);
  assert.equal(s.solid.length, 0);
  assert.equal(s.dashed.length, 1);
  assert.equal(s.dashed[0].length, 41);
});
check('no legs at all: a single arc fallback', () => {
  const s = R.segmentsFor([], PUNE, MUM);
  assert.equal(s.dashed.length, 1);
  assert.equal(s.dashed[0].length, 41);
  assert.equal(s.solid.length, 0);
});
check('a null leg is skipped, not fatal', () => {
  const s = R.segmentsFor([null, { mode: 'rail' }], PUNE, MUM);
  assert.equal(s.dashed.length, 1);
  assert.equal(s.solid.length, 0);
});

check('night halt: step clock', () => {
  const road = { steps: [{ duration: 30000, location: [73.5, 18.5] }, { duration: 40000, location: [75.2, 20.1] }] };
  assert.deepEqual(Array.from(R.nightHaltPoint(road, 600, 700)), [20.1, 75.2]);
});

check('night halt: geometry fallback when no steps', () => {
  const road = { geometry: [[18.5, 73.8], [19.0, 74.5], [20.1, 75.2], [20.8, 76.1], [21.2, 86.0]] };
  assert.deepEqual(Array.from(R.nightHaltPoint(road, 600, 1200)), [20.1, 75.2]);
  assert.equal(R.nightHaltPoint({}, 600, 1200), null);
});

if (fails.length) {
  console.error('FAIL\n' + fails.join('\n'));
  process.exit(1);
}
console.log('find-routes orchestrator self-check: ' + passed + ' passed');
