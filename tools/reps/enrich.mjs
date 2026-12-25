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
  if (f === 'index.json' || f === 'pins.json' || f.startsWith('mlc-') || !f.endsWith('.json')) continue;
  groups[f.replace(/\.json$/, '')] = JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8'));
}
const mplads = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/reps/mplads-summary.json'), 'utf8')).filter(r => r.house === 'Lok Sabha');
const sansad = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/reps/sansad-ls18.json'), 'utf8'));

const norm = s => String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
const comp = s => norm(s).replace(/\b(sc|st)\b/g, '').replace(/\s+/g, '');
const nameTokens = s => norm(s).replace(/\b(shri|smt|dr|prof|adv|late|shrimati|kumari|mr|mrs|ms)\b/g, '').split(' ').filter(x => x.length > 1);
const stateFix = s => norm(s).replace(/\band\b/g, ' and ').replace(/\bnct\b/g, '').replace(/\s+/g, ' ').trim();
const STATE_ALIAS = {
  orissa: 'odisha', pondicherry: 'puducherry', uttaranchal: 'uttarakhand', 'delhi nct': 'delhi', 'nct of delhi': 'delhi', 'jammu and kashmir': 'jammu and kashmir',
  'daman and diu': 'dadra and nagar haveli and daman and diu', 'dadra and nagar haveli': 'dadra and nagar haveli and daman and diu',
  'dadra and nagar haveli and daman and diu': 'dadra and nagar haveli and daman and diu'
};
const stKey = s => { let k = norm(s).replace(/\bnct\b/g, '').replace(/^the\s+/, '').replace(/\s+/g, ' ').trim(); return STATE_ALIAS[k] || k; };
// Canonical display names for states whose records disagree in casing/& (Delhi, merged DNH&DD UT)
function canonState(s) {
  const k = stKey(s);
  if (k === 'dadra and nagar haveli and daman and diu') return 'Dadra and Nagar Haveli and Daman and Diu';
  if (k === 'delhi') return 'Delhi';
  if (k === 'jammu and kashmir') return 'Jammu & Kashmir';
  return String(s || '').replace(/^the\s+/i, '').replace(/\s+/g, ' ').trim();
}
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
  'srinagar': 'srinagar', 'baramulla': 'baramulla', 'anantnag': 'anantnag rajouri', 'anantnag rajouri': 'anantnag rajouri', 'udhampur': 'udhampur', 'jammu': 'jammu',
  'narasapuram': 'narsapuram', 'narasaraopet': 'narsaraopet', 'thirupathi': 'tirupati',
  'dibrugarh': 'dibrugarh', 'jorhat': 'jorhat', 'sonitpur': 'sonitpur', 'kaziranga': 'kaziranga', 'mangaldoi': 'darrang udalguri', 'darrang udalguri': 'darrang udalguri', 'tezpur': 'sonitpur', 'nowgong': 'nagaon',
  'autonomous district': 'diphu', 'diphu': 'diphu',
  'gauhati': 'guwahati', 'guwahati': 'guwahati', 'pondicherry': 'puducherry', 'puducherry': 'puducherry',
  'burdwan durgapur': 'bardhaman durgapur', 'bardhaman durgapur': 'bardhaman durgapur',
  'nainital udhamsingh nagar': 'nainital udham singh nagar', 'nainital udham singh nag': 'nainital udham singh nagar', 'udham singh nagar': 'nainital udham singh nagar',
  'mumbai south': 'mumbai south', 'mumbai north': 'mumbai north', 'mumbai north west': 'mumbai north west', 'mumbai north east': 'mumbai north east', 'mumbai north central': 'mumbai north central',
  'nagercoil': 'kanniyakumari', 'tuticorin': 'thoothukudi', 'tirunelveli': 'tirunelveli', 'tiruchirapalli': 'tiruchirappalli', 'tiruchchirappalli': 'tiruchirappalli',
  'coimbatore': 'coimbatore', 'nilgiris': 'nilgiris', 'chidambaram': 'chidambaram'
};
// Parentheticals like "(SC)", "(ex Mangaldoi)" are stripped before normalising so old and new PC
// names agree; then alias spelling variants (Gauhati/Guwahati, Burdwan/Bardhaman, etc.).
const pcNorm = s => {
  const k = norm(String(s || '').replace(/\([^)]*\)/g, ' ')).replace(/\b(sc|st)\b/g, '').replace(/\bnag\.?$/g, 'nagar').replace(/\s+/g, ' ').trim();
  return PC_ALIAS[k] || k;
};

function nameScore(a, b) {
  const A = nameTokens(a), B = nameTokens(b);
  if (!A.length || !B.length) return 0;
  let hit = 0;
  for (const x of A) if (B.includes(x)) hit++;
  return hit / Math.max(A.length, B.length);
}
function phonesOf(s) {
  // Parse sansad.in phone fields into complete numbers only: mobile 10-digit (optional leading 0)
  // and landline with its STD code. Fax lines, labels and 6-digit local fragments are dropped.
  const out = [];
  const push = (n) => {
    n = String(n || '').replace(/[^\d+]/g, '').replace(/^\+91/, '');
    if (!n) return;
    const d = n.replace(/\D/g, '');
    const mobile = /^(0?[6-9]\d{9})$/.test(d);            // 10-digit mobile, optional trunk 0
    const land = /^0\d{9,11}$/.test(d) && !/^0[6-9]\d{9}$/.test(d); // STD code + local number
    if (!mobile && !land) return;
    if (!out.includes(d)) out.push(d);
  };
  [s.personalPhone, s.delhiPhone, ...(Array.isArray(s.phone) ? s.phone : [])].forEach(v => {
    let t = String(v || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ')
      .replace(/\bfax\b[^\n,;]*/gi, ' ').replace(/\bTels?\b\.?/gi, ' ').replace(/\((?:M|R|O)\)/gi, ' ');
    // join a parenthesised STD code with the local number that follows: "(03192) 233375" -> "03192-233375"
    t = t.replace(/\(\s*0?(\d{2,5})\s*\)[\s-]*(\d{5,9})/g, '0$1-$2');
    for (const piece of t.split(/[,;\n]/)) {
      const m = piece.match(/(?:\+?91[\s-]?)?(?:0\d{1,4}[\s-])?\d{6,10}/g) || [];
      for (const n of m) push(n);
    }
  });
  return out.slice(0, 4);
}
function emailsOf(s) {
  const e = (Array.isArray(s.email) ? s.email : (s.email ? [s.email] : [])).map(x => String(x).trim().toLowerCase())
    .filter(x => /^[^@\s]+@[^@\s]+\.[a-z]+$/.test(x) && !/^(na|n\/a|none|nil|test|abc|xyz)@/.test(x) && x !== 'na@gmail.com');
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

// Bye-election MPs replace the original member for that Lok Sabha seat: MyNeta lists the bye as
// "Seat : Bye Election On dd-mm-yyyy". Keep the bye winner under the clean seat name (the sitting
// MP), drop the superseded original, then merge any remaining duplicate seats (same state + PC).
{
  const byeRe = /^(.*?)\s*:\s*Bye Election On\s*(.+)$/i;
  const seatKeyOf = r => stKey(r.state) + '|' + pcNorm(r.constituency);
  const byeSeats = new Map();
  for (const g of Object.keys(groups)) {
    if (!g.startsWith('mp-')) continue;
    for (const id of Object.keys(groups[g])) {
      const r = groups[g][id];
      const m = String(r.constituency).match(byeRe);
      if (!m) continue;
      const clean = { ...r, constituency: m[1].trim(), bye_date: m[2].trim(), election: (r.election || '') + ' (bye-election ' + m[2].trim() + ')' };
      byeSeats.set(seatKeyOf(clean), clean);
    }
  }
  for (const g of Object.keys(groups)) {
    if (!g.startsWith('mp-')) continue;
    for (const id of Object.keys(groups[g])) {
      const r = groups[g][id];
      if (byeRe.test(r.constituency) && !groups[g][id].bye_date) {
        const clean = byeSeats.get(seatKeyOf(r));
        if (clean) { groups[g][id] = clean; }
      } else if (byeSeats.has(seatKeyOf(r))) {
        delete groups[g][id];
      }
    }
  }
  // Two passes: exact normalised PC name, then phonetic-ish compact key (Narasapuram/Narsapuram).
  const seen = new Map();
  const live = [];
  const mergeInto = (keep, drop) => {
    for (const f of ['mplads', 'contacts', 'party', 'age', 'photo', 'education', 'self_profession', 'dob']) {
      if ((keep.r[f] == null || keep.r[f] === '' || (Array.isArray(keep.r[f]) && !keep.r[f].length)) && drop.r[f] != null && drop.r[f] !== '') keep.r[f] = drop.r[f];
    }
    delete groups[drop.g][drop.id];
  };
  for (const pass of ['exact', 'compact']) {
    seen.clear();
    for (const g of Object.keys(groups)) {
      if (!g.startsWith('mp-')) continue;
      for (const id of Object.keys(groups[g])) {
        const r = groups[g][id];
        const k = pass === 'exact' ? seatKeyOf(r) : stKey(r.state) + '|' + pcNorm(r.constituency).replace(/\s+/g, '');
        if (!seen.has(k)) { seen.set(k, { g, id, r }); continue; }
        const prev = seen.get(k);
        // Keep the record that carries affidavit assets; on a tie prefer the MyNeta Lok Sabha record.
        const keepNew = (r.assets != null && prev.r.assets == null) || ((r.assets != null) === (prev.r.assets != null) && String(r.id).startsWith('mp-loksabha2024') && !String(prev.r.id).startsWith('mp-loksabha2024'));
        const keep = keepNew ? { g, id, r } : prev;
        const drop = keepNew ? prev : { g, id, r };
        mergeInto(keep, drop);
        seen.set(k, keep);
      }
    }
  }
  for (const g of Object.keys(groups)) if (g.startsWith('mp-')) for (const id of Object.keys(groups[g])) live.push(groups[g][id]);
  // canonical display state + group key for every MP (Delhi (Nct) -> Delhi, merged DNH&DD UT)
  for (const r of live) {
    r.state = canonState(r.state);
    r.constituency = String(r.constituency || '').replace(/\s*:\s*Bye Election On.*$/i, '').trim();
    const gk = 'mp-' + slug(r.state);
    if (r.group !== gk) { delete groups[r.group]?.[r.id]; r.group = gk; (groups[gk] = groups[gk] || {})[r.id] = r; }
  }
  existing.length = 0;
  existing.push(...live);
  console.log('after bye-replace + dedupe MPs', existing.length);
}
// Canonical state for every MLA record + group key (collapses stray uppercase state labels).
for (const g of Object.keys(groups)) {
  if (!g.startsWith('mla-')) continue;
  for (const id of Object.keys(groups[g])) {
    const r = groups[g][id];
    r.state = canonState(r.state);
    const gk = 'mla-' + slug(r.state);
    if (r.group !== gk) { delete groups[r.group]?.[r.id]; r.group = gk; (groups[gk] = groups[gk] || {})[r.id] = r; }
  }
}
// (Two same-named seats in one state are legitimate when one is SC/ST-reserved — e.g. Kalyanpur
// and Kalyanpur (SC) in Bihar — so no compact-name dedupe is done for MLAs.)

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
for (const r of indexJson.records) if (r.h === 'MLA' || r.h === 'MLC') recs.push(r);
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
// State-cased duplicates in MLA groups (e.g. a stray "ASSAM" record) are folded into canonical keys.
const byAc = new Map(), byPc = new Map();
for (const r of mlas) { const k = stKey(r.state) + '|' + comp(r.constituency); if (!byAc.has(k)) byAc.set(k, []); byAc.get(k).push(r.id); }
for (const r of mps) { const k = stKey(r.state) + '|' + pcNorm(r.constituency); if (!byPc.has(k)) byPc.set(k, []); byPc.get(k).push(r.id); }
const acByState = new Map(), pcByState = new Map();
for (const [k, ids] of byAc) { const [s, n] = k.split('|'); if (!acByState.has(s)) acByState.set(s, []); acByState.get(s).push([n, ids]); }
for (const [k, ids] of byPc) { const [s, n] = k.split('|'); if (!pcByState.has(s)) pcByState.set(s, []); pcByState.get(s).push([n, ids]); }
function lev(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (Math.abs(m - n) > 2) return 99;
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
// Constituency-name matching inside one state. Word-level (not compact) so "Bhatar" cannot match
// "Kharar", and prefix containment needs >= 5 chars so short names don't collide.
const acNorm = s => norm(String(s || '').replace(/\([^)]*\)/g, ' ')).replace(/\b(sc|st|bl)\b/g, '').replace(/\s+/g, ' ').trim();
const acWords = s => acNorm(s).replace(/^(dr|sri|shri|smts?)\s+/, '').split(' ').filter(x => x.length > 1);
// Shapefile spellings that differ from MyNeta's latest winners (post-delimitation / renaming).
const AC_ALIAS = {
  'odisha': { 'bhubaneswarmadhya': 'bhubaneswar central madhya', 'bhubaneswaruttar': 'bhubaneswar north uttar', 'ekamrabhubaneswar': 'ekamra bhubaneshwar' },
  'karnataka': { 'byndoor': 'baindur', 'hoovinahadagali': 'hadagali', 'chiknayakanhalli': 'chikkanayakanahalli' },
  'telangana': { 'jangoan': 'jangaon' },
  'madhya pradesh': { 'naryawali': 'naryoli', 'sumaoli': 'sumawali', 'chachoda': 'chachoura', 'alote': 'alot', 'ujjain north': 'ujjain uttar', 'ujjain south': 'ujjain dakshin', 'jabalpur west': 'jabalpur paschim', 'jabalpur north': 'jabalpur uttar', 'barwah': 'badwaha' },
  'gujarat': { 'dehgam': 'dahegam', 'shahera': 'shehra' },
  'uttarakhand': { 'manglaur': 'manglore', 'lalkuwa': 'lalkuan' },
  'uttar pradesh': { 'sawaijpur': 'sawayazpur' },
  'rajasthan': { 'sumaoli': 'mavli' },
  'west bengal': { 'naoda': 'nowda' }
};
function matchIn(mapState, sk, name) {
  const c0 = acNorm(name), c = acNorm((AC_ALIAS[sk] || {})[c0.replace(/\s+/g, '')] || c0), cw = acWords(c), cc = c.replace(/\s+/g, '');
  const list = mapState.get(sk) || [];
  for (const [n, ids] of list) if (n === cc) return ids;
  let best = null, bestScore = 0;
  for (const [n, ids] of list) {
    let sc = 0;
    const nw = acWords(n);
    const minLen = Math.min(n.length, cc.length);
    if (n === cc) sc = 1;
    else if (minLen >= 5 && (n.startsWith(cc) || cc.startsWith(n))) sc = 0.8;
    else if (nw.length && cw.length && nw.every(x => cw.includes(x))) sc = 0.78;
    else {
      const d = lev(n, cc);
      // spelling transliterations: allow more edits only on long names so "Bhatar" never matches "Kharar"
      const limit = minLen >= 12 ? 3 : minLen >= 9 ? 2 : minLen >= 5 ? 1 : 0;
      if (d <= limit) sc = 0.7;
      else if (nw.length && cw.length) {
        const short = nw.length <= cw.length ? nw : cw, long = nw.length <= cw.length ? cw : nw;
        const hit = short.filter(x => long.includes(x)).length;
        if (hit === short.length) sc = 0.65;
        else if (hit === short.length - 1 && short.length >= 2) sc = 0.6;
      }
    }
    if (sc > bestScore) { bestScore = sc; best = ids; }
  }
  return bestScore >= 0.6 ? best : [];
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
  let pIds = byPc.get(sk + '|' + pcNorm(pc)) || matchIn(pcByState, sk, pcNorm(pc));
  // If the directory state is real but its names didn't resolve (border PIN), try the
  // shapefile state when it differs and resolves to an MLA/MP.
  const tryState = (candSk) => {
    const m2 = byAc.get(candSk + '|' + comp(ac)) || matchIn(acByState, candSk, ac);
    const p2 = byPc.get(candSk + '|' + pcNorm(pc)) || matchIn(pcByState, candSk, pcNorm(pc));
    return { m2, p2 };
  };
  if (R.altSk && (!mIds.length || !pIds.length)) {
    const { m2, p2 } = tryState(R.altSk);
    // Each seat resolves independently: a border PIN can sit in an AC of one state while its PC
    // is tagged to a neighbouring UT (e.g. Kharar AC in Punjab, Chandigarh PC).
    if (!mIds.length && m2.length) { mIds = m2; sk = R.altSk; }
    if (!pIds.length && p2.length) { pIds = p2; if (!mIds.length) sk = R.altSk; }
  }
  // Still unresolved (directory/geo state wrong near borders): search other states, but accept a
  // cross-state match only when exactly one state has that seat name (so "Aurangabad" can't jump).
  function across(mapState, name, currentSk, exactKey) {
    const hits = [];
    for (const candSk of allStateKeys) {
      if (candSk === currentSk) continue;
      const ids = matchIn(mapState, candSk, name);
      if (!ids.length) continue;
      const exact = (mapState.get(candSk) || []).some(([n, i]) => n === exactKey && i === ids);
      hits.push({ candSk, ids, exact });
    }
    return hits;
  }
  const pickAcross = (h) => {
    const ex = h.filter(x => x.exact);
    if (ex.length === 1) return ex[0].ids;
    if (!ex.length && h.length === 1) return h[0].ids;
    return [];
  };
  if (!mIds.length) mIds = pickAcross(across(acByState, ac, sk, comp(ac)));
  if (!pIds.length) pIds = pickAcross(across(pcByState, pcNorm(pc), sk, pcNorm(pc).replace(/\s+/g, '')));
  // Display state: if the directory state's labels are real but seats resolved in a different
  // state (border PIN), report the state the resolved seats belong to.
  if (mIds.length || pIds.length) {
    const seatSt = (mlas.find(r => r.id === mIds[0]) || mps.find(r => r.id === pIds[0]) || {}).state;
    if (seatSt) st = canonState(seatSt);
  } else if (st) st = canonState(st);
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
