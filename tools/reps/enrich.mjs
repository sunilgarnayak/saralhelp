// Enrich MP records with MPLADS utilisation (empoweredindian.in API / mospi) and official contacts
// (sansad.in member API), complete missing Lok Sabha seats, and build pin -> MLA/MP id tags
// from pin-constituency.v1.json (spatial join of India Post points to AC/PC shapefiles).
import fs from 'node:fs';
import path from 'node:path';
const ROOT = 'D:/project/website';
const OUT = path.join(ROOT, 'data/reps/out');
const indexFile = path.join(OUT, 'index.json');
const indexJson = JSON.parse(fs.readFileSync(indexFile, 'utf8'));
const groups = {};
for (const f of fs.readdirSync(OUT)) {
  if (f === 'index.json' || !f.endsWith('.json')) continue;
  groups[f.replace(/\.json$/, '')] = JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8'));
}
const mplads = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/reps/mplads-summary.json'), 'utf8')).filter(r => r.house === 'Lok Sabha');
const sansad = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/reps/sansad-ls18.json'), 'utf8'));

const norm = s => String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
const comp = s => norm(s).replace(/\b(sc|st)\b/g, '').replace(/\s+/g, '');
const nameTokens = s => norm(s).replace(/\b(shri|smt|dr|prof|adv|late|shrimati|kumari|mr|mrs|ms)\b/g, '').split(' ').filter(x => x.length > 1);
const stateFix = s => norm(s).replace(/\band\b/g, ' and ').replace(/\bnct\b/g, '').replace(/\s+/g, ' ').trim();
const STATE_ALIAS = { orissa: 'odisha', pondicherry: 'puducherry', uttaranchal: 'uttarakhand', 'delhi nct': 'delhi', 'nct of delhi': 'delhi', 'jammu and kashmir': 'jammu and kashmir' };
const stKey = s => { let k = norm(s).replace(/\bnct\b/g, '').replace(/\s+/g, ' ').trim(); return STATE_ALIAS[k] || k; };
const slug = s => String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const PC_ALIAS = {
  'bangalore north': 'bengaluru north', 'bangalore south': 'bengaluru south', 'bangalore central': 'bengaluru central', 'bangalore rural': 'bengaluru rural',
  'mysore': 'mysuru', 'belgaum': 'belagavi', 'gulbarga': 'kalaburagi', 'bellary': 'ballari', 'bijapur': 'vijayapura', 'shimoga': 'shivamogga',
  'tumkur': 'tumakuru', 'chikmagalur': 'chikkamagaluru', 'chikkodi': 'chikkodi', 'haveri': 'haveri',
  'trichur': 'thrissur', 'trivandrum': 'thiruvananthapuram', 'quilon': 'kollam', 'alleppey': 'alappuzha', 'cannanore': 'kannur', 'calicut': 'kozhikode', 'palghat': 'palakkad', 'kasaragod': 'kasaragod', 'ottapalam': 'palakkad',
  'allahabad': 'prayagraj', 'faizabad': 'ayodhya', 'kanpur': 'kanpur', 'badaun': 'budaun', 'bulandshahr': 'bulandshahr', 'rae bareli': 'rae bareli',
  'aurangabad': 'chhatrapati sambhajinagar', 'osmanabad': 'dharashiv', 'ahmednagar': 'ahilyanagar',
  'bangalore': 'bengaluru', 'mumbai south central': 'mumbai south central', 'secunderabad': 'secunderabad', 'hyderabad': 'hyderabad',
  'tirupati': 'tirupati', 'vizianagaram': 'vizianagaram', 'visakhapatnam': 'visakhapatnam', 'araku': 'araku',
  'wayanad': 'wayanad', 'kottayam': 'kottayam', 'mavelikkara': 'mavelikkara', 'pathanamthitta': 'pathanamthitta',
  'srinagar': 'srinagar', 'baramulla': 'baramulla', 'anantnag': 'anantnag', 'anantnag rajouri': 'anantnag rajouri', 'udhampur': 'udhampur', 'jammu': 'jammu',
  'dibrugarh': 'dibrugarh', 'jorhat': 'jorhat', 'sonitpur': 'sonitpur', 'kaziranga': 'kaziranga', 'mangaldoi': 'mangaldoi', 'tezpur': 'sonitpur', 'nowgong': 'nowgong', 'autonomous district': 'autonomous district', 'diphu': 'autonomous district'
};
const pcNorm = s => { const k = norm(s).replace(/\b(sc|st)\b/g, '').replace(/\s+/g, ' ').trim(); return PC_ALIAS[k] || k; };

function nameScore(a, b) {
  const A = nameTokens(a), B = nameTokens(b);
  if (!A.length || !B.length) return 0;
  let hit = 0;
  for (const x of A) if (B.includes(x)) hit++;
  return hit / Math.max(A.length, B.length);
}
function phonesOf(s) {
  const out = [];
  const clean = v => String(v || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  [s.personalPhone, s.delhiPhone, ...(Array.isArray(s.phone) ? s.phone : [])].forEach(v => {
    const t = clean(v);
    if (!t) return;
    const nums = t.match(/(?:\+91[\s-]?)?(?:0?\d{2,4}[\s-]?)?\d{5,8}/g) || [];
    (nums.length ? nums : [t]).forEach(n => { const x = n.trim(); if (x.length >= 6 && !out.includes(x)) out.push(x); });
  });
  return out.slice(0, 4);
}
function emailsOf(s) {
  const e = (Array.isArray(s.email) ? s.email : (s.email ? [s.email] : [])).map(x => String(x).trim().toLowerCase()).filter(x => /^[^@\s]+@[^@\s]+\.[a-z]+$/.test(x));
  return [...new Set(e)].slice(0, 3);
}

// existing MP records
const mpGroups = Object.keys(groups).filter(g => g.startsWith('mp-'));
const existing = [];
for (const g of mpGroups) for (const id of Object.keys(groups[g])) existing.push(groups[g][id]);
console.log('existing MPs', existing.length, 'mplads rows', mplads.length, 'sansad', sansad.length);

function matchList(rows, target, rowName, rowState, rowConst, strictConst) {
  // score every plausible row <-> record pair, then assign best scores first so a fuzzy
  // constituency match (e.g. "Mumbai South Central" vs "Mumbai South") cannot steal a seat
  const cand = [];
  for (let ri = 0; ri < rows.length; ri++) {
    const r = rows[ri];
    const rs = stKey(rowState(r)), rc = strictConst(rowConst(r));
    for (const t of target) {
      if (stKey(t.state) !== rs) continue;
      const tc = strictConst(t.constituency);
      let cs = 0;
      if (tc === rc) cs = 1; else if (tc && (tc.includes(rc) || rc.includes(tc))) cs = 0.6;
      const ns = nameScore(rowName(r), t.name);
      if (cs < 1 && ns < 0.5) continue;
      if (cs === 0 && ns < 0.7) continue;
      cand.push({ ri, id: t.id, r, t, score: cs * 2 + ns });
    }
  }
  cand.sort((a, b) => b.score - a.score);
  const usedRows = new Set(), usedTargets = new Set(), pairs = [];
  for (const c of cand) {
    if (usedRows.has(c.ri) || usedTargets.has(c.id)) continue;
    usedRows.add(c.ri); usedTargets.add(c.id); pairs.push([c.r, c.t]);
  }
  return pairs;
}
const sansadUsed = new Set();
const mpladsMatched = new Map(); // record id -> mplads row
{
  const pairs = matchList(mplads, existing, r => r.mpName, r => r.state, r => r.constituency, pcNorm);
  for (const [r, t] of pairs) mpladsMatched.set(t.id, r);
  console.log('mplads matched existing', pairs.length);
}
// sansad match existing by name+state+constituency
const sansadMatched = new Map();
{
  const pairs = matchList(sansad, existing, s => [s.initial, s.firstName, s.lastName].join(' '), s => s.stateName, s => s.constName, comp);
  for (const [r, t] of pairs) { sansadMatched.set(t.id, r); sansadUsed.add(r.mpsno); }
  console.log('sansad matched existing', pairs.length);
}
// unmatched mplads -> create missing MP records from sansad (or minimal mplads)
let created = 0;
for (const r of mplads) {
  if ([...mpladsMatched.values()].some(x => x === r)) continue;
  // same seat may already exist under a different name spelling: match by state + constituency first
  let seatMatch = existing.find(t => stKey(t.state) === stKey(r.state) && pcNorm(t.constituency) === pcNorm(r.constituency) && ![...mpladsMatched.keys()].includes(t.id));
  if (seatMatch) {
    mpladsMatched.set(seatMatch.id, r);
    const sx = sansad.find(x => stKey(x.stateName) === stKey(r.state) && comp(x.constName) === comp(r.constituency));
    if (sx && !sansadMatched.has(seatMatch.id)) { sansadMatched.set(seatMatch.id, sx); sansadUsed.add(sx.mpsno); }
    continue;
  }
  // find sansad row unused matching state + constituency + name
  let s = sansad.find(x => !sansadUsed.has(x.mpsno) && stKey(x.stateName) === stKey(r.state) && comp(x.constName) === comp(r.constituency) && nameScore([x.initial, x.firstName, x.lastName].join(' '), r.mpName) >= 0.5)
    || sansad.find(x => !sansadUsed.has(x.mpsno) && stKey(x.stateName) === stKey(r.state) && comp(x.constName) === comp(r.constituency));
  if (s) sansadUsed.add(s.mpsno);
  const state = s ? s.stateName : r.state;
  const stateNorm = s ? s.stateName : (r.state === 'Delhi' ? 'Delhi' : r.state);
  const stateDisp = stateNorm === 'Delhi' ? 'Delhi' : stateNorm;
  const id = 'mp-extra-' + (s ? s.mpsno : slug(r.mpName + '-' + r.constituency));
  const gkey = 'mp-' + slug(stateDisp);
  const name = s ? [s.initial, s.firstName, s.lastName].filter(Boolean).join(' ') : r.mpName;
  const rec = {
    id, house: 'MP', name: name.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/\bShri\b/g, 'Shri').replace(/\bSmt\b/g, 'Smt').replace(/\bDr\b/g, 'Dr'),
    state: stateDisp, district: '', constituency: (s ? s.constName : r.constituency).toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()),
    party: s ? (s.partySname || s.partyFname || '') : '', age: s ? s.age : null,
    photo: s && s.imageUrl ? s.imageUrl : '',
    relative_name: '', self_profession: s ? (s.profession || '') : '', spouse_profession: '',
    education: s ? (s.qualification || '') : '', education_detail: '',
    assets: null, liabilities: null, movable_assets: null, immovable_assets: null,
    crime_count: 0, cases: [], itr: [],
    election: 'Lok Sabha 2024', source: s && s.profileUrl ? s.profileUrl : 'https://www.myneta.info/LokSabha2024/',
    fetched_at: new Date().toISOString(), group: gkey
  };
  groups[gkey] = groups[gkey] || {};
  groups[gkey][id] = rec;
  existing.push(rec);
  mpladsMatched.set(id, r);
  if (s) sansadMatched.set(id, s);
  created++;
}
console.log('created missing MPs', created, 'total MPs', existing.length);

// attach mplads + contacts + official IDs
let withFund = 0, withContact = 0;
const mpladsClean = r => ({
  allocated: r.allocatedAmount, spent: r.totalExpenditure, recommended: r.totalRecommendedAmount,
  utilizationPct: r.utilizationPercentage, expenditurePct: r.expenditurePercentage, completionRate: r.completionRate,
  worksCompleted: r.completedWorksCount, worksRecommended: r.recommendedWorksCount, pendingWorks: r.pendingWorks,
  unspent: r.unspentAmount, unpaid: r.unpaidBalance, completedValue: r.completedWorksValue,
  utilizationDefinition: r.utilizationDefinition, source: 'MPLADS (mplads.mospi.gov.in via empoweredindian.in)'
});
for (const t of existing) {
  const m = mpladsMatched.get(t.id);
  if (m) { t.mplads = mpladsClean(m); withFund++; }
  const s = sansadMatched.get(t.id);
  if (s) {
    t.contacts = { emails: emailsOf(s), phones: phonesOf(s), official: 'https://sansad.in/ls/members/biographyM/' + s.mpsno, source: 'sansad.in member directory' };
    if (!t.photo && s.imageUrl) t.photo = s.imageUrl;
    if (!t.party && s.partySname) t.party = s.partySname;
    if (!t.age && s.age) t.age = s.age;
    if ((!t.education || !t.education.trim()) && s.qualification) t.education = s.qualification;
    if (!t.self_profession && s.profession) t.self_profession = s.profession;
    t.dob = s.dob || '';
    withContact++;
  } else if (t.contacts == null) {
    t.contacts = { emails: [], phones: [], official: '', source: '' };
  }
}
console.log('MPs with MPLADS', withFund, 'with sansad contacts', withContact);

// merge duplicate MP seats (same state + constituency): keep the affidavit record, copy MPLADS/contacts
{
  const seen = new Map();
  for (const g of Object.keys(groups)) {
    if (!g.startsWith('mp-')) continue;
    for (const id of Object.keys(groups[g])) {
      const r = groups[g][id];
      const k = stKey(r.state) + '|' + pcNorm(r.constituency);
      if (!seen.has(k)) { seen.set(k, { g, id, r }); continue; }
      const prev = seen.get(k);
      const keepNew = (r.assets != null && prev.r.assets == null) || String(r.id).startsWith('mp-loksabha2024') && !String(prev.r.id).startsWith('mp-loksabha2024');
      const keep = keepNew ? { g, id, r } : prev;
      const drop = keepNew ? prev : { g, id, r };
      for (const f of ['mplads', 'contacts', 'party', 'age', 'photo', 'education', 'self_profession', 'dob']) {
        if ((keep.r[f] == null || keep.r[f] === '' || (Array.isArray(keep.r[f]) && !keep.r[f].length)) && drop.r[f] != null && drop.r[f] !== '') keep.r[f] = drop.r[f];
      }
      delete groups[drop.g][drop.id];
      const ix = existing.findIndex(x => x.id === drop.id);
      if (ix > -1) existing.splice(ix, 1);
      seen.set(k, keep);
    }
  }
  console.log('after dedupe MPs', existing.length);
}

// rewrite group files + index
const recs = [];
for (const g of Object.keys(groups)) {
  for (const id of Object.keys(groups[g])) {
    const r = groups[g][id];
    if (r.house === 'MP') {
      recs.push({ id: r.id, h: 'MP', n: r.name, s: r.state, c: r.constituency, d: r.district || '', p: r.party, a: r.age, ph: r.photo, cr: r.crime_count || 0, as: r.assets, li: r.liabilities, g });
    }
  }
}
// preserve MLA index entries
for (const r of indexJson.records) if (r.h === 'MLA') recs.push(r);
recs.sort((a, b) => a.h.localeCompare(b.h) || a.s.localeCompare(b.s) || a.c.localeCompare(b.c));
for (const g of Object.keys(groups)) fs.writeFileSync(path.join(OUT, g + '.json'), JSON.stringify(groups[g]));
fs.writeFileSync(indexFile, JSON.stringify({ generated: new Date().toISOString(), source: 'myneta.info (ADR) candidate affidavits; MPLADS via empoweredindian.in; contacts via sansad.in; pin tags via India Post + ECI constituency maps', count: recs.length, records: recs }));
console.log('index rewritten', recs.length, 'MP', recs.filter(r => r.h === 'MP').length);

// ---- pin -> MLA / MP ids ----
const pinGeo = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/reps/pin-constituency.v1.json'), 'utf8'));
// Owner-reported boundary correction: PIN 759145 (Nalconagar, Angul district) is Angul AC / Dhenkanal PC;
// the postal point set straddles the Chhendipada boundary and previously resolved to Sambalpur PC.
pinGeo['759145'] = ['Angul', 'Dhenkanal', 'Odisha'];
const dirData = JSON.parse(fs.readFileSync(path.join(ROOT, 'wp/local-directory.v2.json'), 'utf8'));
const mlas = [];
for (const g of Object.keys(groups)) if (g.startsWith('mla-')) for (const id of Object.keys(groups[g])) mlas.push(groups[g][id]);
const mps = existing;
const byAc = new Map(), byPc = new Map();
for (const r of mlas) { const k = stKey(r.state) + '|' + comp(r.constituency); if (!byAc.has(k)) byAc.set(k, []); byAc.get(k).push(r.id); }
for (const r of mps) { const k = stKey(r.state) + '|' + pcNorm(r.constituency); if (!byPc.has(k)) byPc.set(k, []); byPc.get(k).push(r.id); }
const acByState = new Map(), pcByState = new Map();
for (const [k, ids] of byAc) { const [s, n] = k.split('|'); if (!acByState.has(s)) acByState.set(s, []); acByState.get(s).push([n, ids]); }
for (const [k, ids] of byPc) { const [s, n] = k.split('|'); if (!pcByState.has(s)) pcByState.set(s, []); pcByState.get(s).push([n, ids]); }
function lev(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (Math.abs(m - n) > 2) return 3;
  const d = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = d[0]; d[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return d[n];
}
function matchIn(mapState, sk, name) {
  const c = comp(name);
  const list = mapState.get(sk) || [];
  for (const [n, ids] of list) if (n === c) return ids;
  // compact containment (handles Bhubaneswar(Madhya) vs Bhubaneswar Madhya, smaller suffixes)
  let best = null, bestScore = 0;
  for (const [n, ids] of list) {
    let sc = 0;
    if (n.includes(c) || c.includes(n)) sc = 0.8;
    else if (lev(n, c) <= 2) sc = 0.75;
    else {
      const a = n.split(' '), b = c.split(' ');
      const hit = a.filter(x => x.length > 2 && b.includes(x)).length;
      if (hit > 0) sc = 0.5 * hit / Math.max(a.length, b.length);
      const aS = a.filter(x => x.length > 2), bS = b.filter(x => x.length > 2);
      const short = aS.length <= bS.length ? aS : bS, long = aS.length <= bS.length ? bS : aS;
      if (short.length && short.every(x => long.includes(x))) sc = Math.max(sc, 0.65);
    }
    if (sc > bestScore) { bestScore = sc; best = ids; }
  }
  return bestScore >= 0.5 ? best : [];
}
let okMla = 0, okMp = 0, both = 0;
const missAc = {}, missPc = {};
const pinsOut = {};
// State resolver: the India Post directory and the ECI shapefiles disagree near state borders
// (same-named stations across the line, and the directory labels every 14xxxx as Punjab).
// The PIN's own post-office state wins when it matches a real state; otherwise the shapefile
// state is used only when it can actually be matched. Rows where the directory says NA but the
// shapefile found a seat with a real MLA/MP are kept — that combination is the truthful one.
const allStateKeys = new Set([...acByState.keys(), ...pcByState.keys()]);
const nameToDirSt = new Map();
for (const [pin, v] of Object.entries(dirData.pins || {})) {
  if (v && v[1] && v[1] !== 'NA') nameToDirSt.set(pin, v[1]);
}
const validStateKeys = new Set([...nameToDirSt.values()].map(stKey));
function resolveState(pin, dInfo, geoSt) {
  const dirSt = dInfo && dInfo[1] && dInfo[1] !== 'NA' ? dInfo[1] : '';
  const geoK = stKey(geoSt);
  const dirK = dirSt ? stKey(dirSt) : '';
  if (dirK && allStateKeys.has(dirK)) {
    // real state from directory; if shapefile agrees, great. If not, trust directory.
    return { st: dirSt, sk: dirK, altSk: geoK !== dirK ? geoK : '' };
  }
  if (geoK && allStateKeys.has(geoK)) return { st: dirSt || geoSt, sk: geoK, altSk: '' };
  return { st: dirSt || geoSt, sk: dirK || geoK, altSk: '' };
}
for (const [pin, v] of Object.entries(pinGeo)) {
  const [ac, pc, geoSt] = v;
  const dInfo = dirData.pins && dirData.pins[pin];
  const R = resolveState(pin, dInfo, geoSt);
  let sk = R.sk;
  let st = R.st;
  let mIds = byAc.get(sk + '|' + comp(ac)) || matchIn(acByState, sk, ac);
  let pIds = byPc.get(sk + '|' + pcNorm(pc)) || matchIn(pcByState, sk, pc);
  // If the directory state is real but its names didn't resolve (border PIN), try the
  // shapefile state when it differs and resolves to an MLA/MP.
  if (R.altSk && (!mIds.length || !pIds.length)) {
    const m2 = byAc.get(R.altSk + '|' + comp(ac)) || matchIn(acByState, R.altSk, ac);
    const p2 = byPc.get(R.altSk + '|' + pcNorm(pc)) || matchIn(pcByState, R.altSk, pc);
    if (m2.length || p2.length) {
      // prefer a state where both resolve
      if ((m2.length && p2.length) || (!mIds.length && !pIds.length)) {
        sk = R.altSk; mIds = m2; pIds = p2;
        if (R.altSk !== stKey(geoSt)) st = geoSt;
      }
    }
  }
  // Display state: if the directory state's labels are real but seats resolved in a different
  // state (border PIN), report the state the resolved seats belong to.
  if (mIds.length || pIds.length) {
    const seatSt = (mlas.find(r => r.id === mIds[0]) || mps.find(r => r.id === pIds[0]) || {}).state;
    if (seatSt) st = seatSt;
  }
  if (mIds.length) okMla++; else { const k = st + ' :: ' + ac; missAc[k] = (missAc[k] || 0) + 1; }
  if (pIds.length) okMp++; else { const k = st + ' :: ' + pc; missPc[k] = (missPc[k] || 0) + 1; }
  if (mIds.length && pIds.length) both++;
  pinsOut[pin] = { a: ac, p: pc, s: st, m: mIds, mp: pIds };
}
console.log('pin tags: geo', Object.keys(pinGeo).length, 'MLA matched', okMla, 'MP matched', okMp, 'both', both);
console.log('unmatched AC sample', Object.entries(missAc).sort((a, b) => b[1] - a[1]).slice(0, 25));
console.log('unmatched PC sample', Object.entries(missPc).sort((a, b) => b[1] - a[1]).slice(0, 25));
fs.writeFileSync(path.join(OUT, 'pins.json'), JSON.stringify(pinsOut));
console.log('pins.json written', (fs.statSync(path.join(OUT, 'pins.json')).size / 1048576).toFixed(2) + 'MB');
