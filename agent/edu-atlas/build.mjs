#!/usr/bin/env node
/**
 * Build the Education Atlas dataset for saralhelp.com /local/ from downloaded raw sources.
 *   raw/: udise-schools.csv, aishe-institutions.json, ncog-colleges.gpkg.zip,
 *         staffroom-*.csv (download.mjs)
 *   out/: school/{p3}.json.gz        all institutions grouped by pincode prefix (schools + board
 *                                     schools + colleges with pincode)
 *         hei/{state-slug}.json.gz   universities/colleges/standalone/R&D per state (incl. those
 *                                    without a pincode, for district/place views)
 *         manifest.v1.json           counts, shard map, sources, licences
 *
 * Record = [kind,pin,name,district,locality,cat,mgmt,classFrom,classTo,boards,la,lo,yr,srFlag,courses,web,affil]
 * kind: s=UDISE school, b=board-listed school, c=college, u=university, n=standalone HEI, r=research
 * Official/open sources; nothing invented. Empty field = not published by the source.
 * Usage: node agent/edu-atlas/build.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');
const RAW = path.join(ROOT, 'data', 'edu-atlas', 'raw');
const OUT = path.join(ROOT, 'data', 'edu-atlas', 'out');
const log = (...a) => console.log('[build]', ...a);

/* ---------- tiny RFC4180 CSV parser (whole-file, quote-aware) ---------- */
function parseCsv(text) {
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
  const rows = [];
  let row = [], field = '', q = false, i = 0;
  const n = text.length;
  while (i < n) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
        q = false; i++; continue;
      }
      field += c; i++; continue;
    }
    if (c === '"') { q = true; i++; continue; }
    if (c === ',') { row.push(field); field = ''; i++; continue; }
    if (c === '\r') { i++; continue; }
    if (c === '\n') { row.push(field); field = ''; rows.push(row); row = []; i++; continue; }
    field += c; i++;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows;
}
function readCsv(name) {
  const p = path.join(RAW, name);
  if (!fs.existsSync(p)) throw new Error('missing raw file: ' + name);
  const rows = parseCsv(fs.readFileSync(p, 'utf8'));
  const head = rows[0].map(s => s.trim());
  const out = [];
  for (let r = 1; r < rows.length; r++) {
    const line = rows[r];
    if (!line.length || (line.length === 1 && !line[0])) continue;
    const o = {};
    for (let i = 0; i < head.length; i++) o[head[i]] = line[i] == null ? '' : line[i].trim();
    out.push(o);
  }
  return out;
}

/* ---------- name / district normalisation ---------- */
const normName = (s) => String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '').trim();
const titleCase = (s) => { s = String(s || '').trim(); if (!s) return ''; if (s === s.toUpperCase()) s = s.toLowerCase(); return s.replace(/(^|[\s\-/'("])([a-z])/g, (m, a, b) => a + b.toUpperCase()); };
function editDist1(a, b) { // bounded levenshtein (returns >2 when clearly different)
  if (a === b) return 0;
  const la = a.length, lb = b.length; if (Math.abs(la - lb) > 2) return 9;
  if (Math.min(la, lb) > 5 && (a.includes(b) || b.includes(a))) return 1;
  let prev = new Array(lb + 1);
  for (let j = 0; j <= lb; j++) prev[j] = j;
  for (let i = 1; i <= la; i++) {
    let cur = [i], best = i;
    for (let j = 1; j <= lb; j++) {
      const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      cur[j] = v; if (v < best) best = v;
    }
    if (best > 2) return 9;
    prev = cur;
  }
  return prev[lb];
}

const STATES = [
  ['Andaman and Nicobar Islands', 'andaman-and-nicobar-islands'], ['Andhra Pradesh', 'andhra-pradesh'],
  ['Arunachal Pradesh', 'arunachal-pradesh'], ['Assam', 'assam'], ['Bihar', 'bihar'], ['Chandigarh', 'chandigarh'],
  ['Chhattisgarh', 'chhattisgarh'], ['Dadra and Nagar Haveli and Daman and Diu', 'dadra-and-nagar-haveli-and-daman-and-diu'],
  ['Delhi', 'delhi'], ['Goa', 'goa'], ['Gujarat', 'gujarat'], ['Haryana', 'haryana'], ['Himachal Pradesh', 'himachal-pradesh'],
  ['Jammu and Kashmir', 'jammu-and-kashmir'], ['Jharkhand', 'jharkhand'], ['Karnataka', 'karnataka'], ['Kerala', 'kerala'],
  ['Ladakh', 'ladakh'], ['Lakshadweep', 'lakshadweep'], ['Madhya Pradesh', 'madhya-pradesh'], ['Maharashtra', 'maharashtra'],
  ['Manipur', 'manipur'], ['Meghalaya', 'meghalaya'], ['Mizoram', 'mizoram'], ['Nagaland', 'nagaland'], ['Odisha', 'odisha'],
  ['Puducherry', 'puducherry'], ['Punjab', 'punjab'], ['Rajasthan', 'rajasthan'], ['Sikkim', 'sikkim'],
  ['Tamil Nadu', 'tamil-nadu'], ['Telangana', 'telangana'], ['Tripura', 'tripura'], ['Uttar Pradesh', 'uttar-pradesh'],
  ['Uttarakhand', 'uttarakhand'], ['West Bengal', 'west-bengal']
];
const STATE_KEY = { ...Object.fromEntries(STATES.map(([n, s]) => [normName(n), s])) };
STATE_KEY['orissa'] = 'odisha'; STATE_KEY['pondicherry'] = 'puducherry'; STATE_KEY['nctofdelhi'] = 'delhi';
STATE_KEY['newdelhi'] = 'delhi'; STATE_KEY['uttaranchal'] = 'uttarakhand'; STATE_KEY['jammuandkashmir'] = 'jammu-and-kashmir';
STATE_KEY['andamannicobarislands'] = 'andaman-and-nicobar-islands'; STATE_KEY['ladakhunionterritory'] = 'ladakh';
function stateSlugOf(raw) {
  let k = normName(raw);
  if (STATE_KEY[k]) return STATE_KEY[k];
  k = k.replace(/^(stateof|govtof)/, '');
  return STATE_KEY[k] || '';
}

/* ---------- 1. UDISE schools ---------- */
const udisePath = path.join(RAW, 'udise-schools.csv');
if (!fs.existsSync(udisePath)) throw new Error('udise-schools.csv not downloaded yet');
log('parsing udise-schools.csv …');
const udise = readCsv('udise-schools.csv');
log('udise rows:', udise.length);
// pages can slightly overlap (step 30k vs server caps) — dedupe by the unique UDISE school code
const seenCodes = new Set();
for (let i = udise.length - 1; i >= 0; i--) {
  const c = udise[i].udise_school_code || '';
  if (!c) continue;
  if (seenCodes.has(c)) udise.splice(i, 1);
  else seenCodes.add(c);
}
log('udise rows after dedupe:', udise.length);

const recs = []; // unified records
let noPin = 0, notOperational = 0, noName = 0;
const pinMeta = new Map(); // pin -> {state, district} (from UDISE)
for (const r of udise) {
  const name = (r.school_name || '').replace(/\s+/g, ' ').trim();
  if (!name) { noName++; continue; }
  const status = (r.status || '').trim();
  if (status && status.toLowerCase() !== 'operational') { notOperational++; continue; }
  const pin = (r.pincode || '').replace(/\D/g, '');
  if (pin.length !== 6) { noPin++; continue; }
  const st = titleCase(r.state_name || '');
  const dist = titleCase(r.district_name || '');
  if (st && !pinMeta.has(pin)) pinMeta.set(pin, { state: st, district: dist });
  const la = parseFloat(r.latitude), lo = parseFloat(r.longitude);
  const locality = [titleCase(r.village_name || ''), titleCase(r.subdistrict_name || '')].filter(Boolean).join(', ');
  recs.push(['s', pin, name, dist, locality, titleCase(r.school_category || ''), titleCase(r.management || ''),
    String(parseInt(r.class_from, 10) || ''), String(parseInt(r.class_to, 10) || ''),
    [r.aff_board_sec, r.aff_board_h_sec].map(s => String(s || '').trim().toUpperCase()).filter(Boolean).join(', '),
    isFinite(la) && la ? Math.round(la * 10000) / 10000 : null,
    isFinite(lo) && lo ? Math.round(lo * 10000) / 10000 : null,
    String(parseInt(r.year_of_establishment, 10) || ''),
    0, '', '', '']);
}
udise.length = 0;
const schoolCount = recs.length;
log(`UDISE: ${schoolCount} operational schools with pin (noPin ${noPin}, non-operational ${notOperational}, noName ${noName})`);

/* ---------- 2. staffroom board schools -> enrich or add ---------- */
const staff = readCsv('staffroom-schools.csv');
const mapping = readCsv('staffroom-school_mapping.csv');
const boardByCode = {};
for (const [b, f] of Object.entries({ cbse: 'staffroom-cbse.csv', icse: 'staffroom-icse.csv', cambridge: 'staffroom-cambridge.csv', ib: 'staffroom-ib.csv' })) {
  for (const r of readCsv(f)) {
    const code = r.affiliation_no || r.cisce_code || r.centre_number || r.ib_code || '';
    if (code) boardByCode[b + ':' + code] = r;
  }
}
const listingBySchool = new Map();
for (const m of mapping) {
  if (!listingBySchool.has(m.school_id)) listingBySchool.set(m.school_id, []);
  if (m.board_code) listingBySchool.get(m.school_id).push({ board: m.board, code: m.board_code });
}
log('staffroom schools:', staff.length);

const udiseByPin = new Map();
for (let i = 0; i < recs.length; i++) {
  if (!udiseByPin.has(recs[i][1])) udiseByPin.set(recs[i][1], []);
  udiseByPin.get(recs[i][1]).push(i);
}
let enriched = 0, boardExtra = 0, staffNoPin = 0;
for (const s of staff) {
  if (String(s.country || '').trim() !== 'India') continue;
  const pin = (s.pincode || '').replace(/\D/g, '');
  const boards = String(s.boards || '').trim();
  const progs = new Set(); const sites = new Set();
  for (const L of listingBySchool.get(s.school_id) || []) {
    const b = boardByCode[L.board + ':' + L.code]; if (!b) continue;
    if (L.board === 'icse' && b.courses) String(b.courses).split(/[,/]/).forEach(x => x.trim() && progs.add(x.trim()));
    if (L.board === 'cambridge' && b.programmes) String(b.programmes).split(/[,/]/).forEach(x => x.trim() && progs.add('Cambridge ' + x.trim()));
    if (L.board === 'ib' && b.programmes) String(b.programmes).split(/[,/]/).forEach(x => x.trim() && progs.add('IB ' + x.trim()));
    const w = b.website && /^[a-z]/i.test(b.website) ? b.website : '';
    if (w) sites.add(w);
  }
  const courses = progs.size ? [...progs].slice(0, 6).join(', ') : '';
  const web = sites.size ? [...sites][0] : '';
  let hit = -1;
  if (pin.length === 6) {
    const nn = normName(s.name);
    for (const idx of udiseByPin.get(pin) || []) {
      if (normName(recs[idx][2]) === nn) { hit = idx; break; }
    }
  }
  if (hit > -1) {
    const t = recs[hit];
    t[13] = 1;
    if (boards) t[9] = boards;
    if (courses) t[14] = courses;
    if (web) t[15] = web;
    enriched++;
  } else {
    if (pin.length !== 6) { staffNoPin++; continue; }
    recs.push(['b', pin, s.name, titleCase(s.district || ''), '', '', '', '', '', boards, null, null, '', 1, courses, web, '']);
    boardExtra++;
  }
}
log(`staffroom: enriched ${enriched} UDISE rows + ${boardExtra} board-only schools (${staffNoPin} skipped: no pincode)`);

/* ---------- 3. NCOG college coordinates/pincodes (gpkg via node:sqlite) ---------- */
function gpkgPointXY(b) { // GeoPackage binary + WKB point (bytes may arrive as plain {0:x,...} object)
  const u = Buffer.isBuffer(b) ? b : Object.keys(b || {}).length ? Buffer.from(Object.getOwnPropertyNames(b).length ? Uint8Array.from(Object.values(b)) : b) : null;
  if (!u || u.length < 32 || u[0] !== 0x47 || u[1] !== 0x50) return null; // 'GP' magic
  const env = (u[3] & 0x0E) >> 1;
  const off = 8 + (env === 0 ? 0 : env === 1 ? 16 : 32);
  if (u[off] === 1) return [u.readDoubleLE(off + 9), u.readDoubleLE(off + 17)];
  return [u.readDoubleBE(off + 9), u.readDoubleBE(off + 17)];
}
let ncog = new Map();
try {
  const { execSync } = await import('node:child_process');
  const zpath = path.join(RAW, 'ncog-colleges.gpkg.zip');
  execSync(`powershell -NoProfile -Command "Expand-Archive -Force -LiteralPath '${zpath}' -DestinationPath '${path.join(RAW, 'ncog-gpkg')}'"`);
  const gpkgFiles = fs.readdirSync(path.join(RAW, 'ncog-gpkg')).filter(f => f.endsWith('.gpkg'));
  if (gpkgFiles.length) {
    const { DatabaseSync } = await import('node:sqlite');
    const db = new DatabaseSync(path.join(RAW, 'ncog-gpkg', gpkgFiles[0]), { readOnly: true });
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(r => r.name);
    const tbl = tables.find(n => n === 'colleges') || tables.find(n => !/^(gpkg_|rtree|srs_|sqlite_)/.test(n));
    if (!tbl) throw new Error('no feature table in gpkg');
    const rows = db.prepare(`SELECT aishe_code,college,pincode,district,city,management,affiliated_to,established,geom FROM "${tbl}"`).all();
    for (const r of rows) {
      const code = String(r.aishe_code || '').trim(); if (!code) continue;
      const xy = gpkgPointXY(r.geom);
      const pin = String(r.pincode || '').replace(/\D/g, '');
      ncog.set(code.toUpperCase(), {
        la: xy ? Math.round(xy[0] * 10000) / 10000 : null, lo: xy ? Math.round(xy[1] * 10000) / 10000 : null,
        pin: pin.length === 6 ? pin : '', d: r.district || '', city: r.city || '',
        mgmt: r.management || '', affil: r.affiliated_to || '', est: r.established || ''
      });
    }
    db.close();
    log('ncog colleges loaded:', ncog.size);
  }
} catch (e) { log('WARN ncog unavailable:', e.message); }

/* ---------- 4. AISHE higher education -> HEI records ---------- */
const aishe = JSON.parse(fs.readFileSync(path.join(RAW, 'aishe-institutions.json'), 'utf8'));
log('aishe:', aishe.length);
// district inventory per state (canonical UDISE district names) for fuzzy district keys
const distByState = new Map();
for (const [, m] of pinMeta) {
  if (!m.state || !m.district) continue;
  const st = stateSlugOf(m.state); if (!st) continue;
  if (!distByState.has(st)) distByState.set(st, new Set());
  distByState.get(st).add(normName(m.district));
}
function districtKeyOf(state, district) {
  const dn = normName(district); if (!dn) return '';
  const set = distByState.get(state); if (!set) return dn;
  if (set.has(dn)) return dn;
  for (const cand of set) if (editDist1(dn, cand) <= 1 && Math.min(dn.length, cand.length) > 4) return cand;
  return dn;
}
const TYPE_OF = (code) => (/^U/i.test(code) && 'u') || (/^C/i.test(code) && 'c') || (/^S/i.test(code) && 'n') || 'r';
const heiByState = new Map();
let heiUnknownState = 0, ncogPinned = 0, types = {};
for (const a of aishe) {
  const slug = stateSlugOf(a.state || '');
  if (!slug) { heiUnknownState++; continue; }
  const t = TYPE_OF(String(a.aishe_code || '')); types[t] = (types[t] || 0) + 1;
  const nc = ncog.get(String(a.aishe_code || '').toUpperCase());
  const district = titleCase((nc && nc.d) || a.district || '');
  const pin = nc && nc.pin && !/^0{6}$/.test(nc.pin) ? nc.pin : '';
  if (pin) ncogPinned++;
  const rec = [t, pin, a.name, district, (nc && nc.city) || '', '', (nc && nc.mgmt) || '', '', '', '',
    nc ? nc.la : null, nc ? nc.lo : null, nc ? String(nc.est || '') : '', 0, '', '', (nc && nc.affil) || ''];
  if (!heiByState.has(slug)) heiByState.set(slug, []);
  heiByState.get(slug).push(rec);
  if (pin) recs.push(rec); // pincode-resolved HEIs join the pin shards
}
log('HEI types:', types, '| unmapped state:', heiUnknownState, '| with NCOG pincode:', ncogPinned);

/* ---------- 5. shrink districtKey of HEI records before writing ---------- */
// (kept implicit: dk matching happens client-side against place.district via districtKeyOf-like compare)

/* ---------- 6. write pin shards ---------- */
const byP3 = new Map();
for (const s of recs) {
  const p3 = s[1].slice(0, 3);
  if (!byP3.has(p3)) byP3.set(p3, []);
  byP3.get(p3).push(s);
}
log('pin shards:', byP3.size);
const shards = {};
for (const [p3, list] of byP3) {
  list.sort((a, b) => a[1].localeCompare(b[1]) || a[2].localeCompare(b[2]));
  shards[p3] = list.length;
  const gz = zlib.gzipSync(Buffer.from(JSON.stringify({ p3, n: list.length, r: list })), { level: 8 });
  fs.writeFileSync(path.join(OUT, 'school', p3 + '.json.gz'), gz);
}
recs.length = 0;
log('pin shards written:', Object.keys(shards).length);

/* ---------- 7. HEI per-state files ---------- */
const heiCounts = {};
for (const [slug, list] of heiByState) {
  list.sort((a, b) => String(a[3]).localeCompare(String(b[3])) || a[2].localeCompare(b[2]));
  const gz = zlib.gzipSync(Buffer.from(JSON.stringify({ st: slug, n: list.length, r: list })), { level: 8 });
  fs.writeFileSync(path.join(OUT, 'hei', slug + '.json.gz'), gz);
  heiCounts[slug] = list.length;
}
log('HEI state files:', Object.keys(heiCounts).length);

/* ---------- 8. manifest ---------- */
const manifest = {
  v: 1,
  builtAt: new Date().toISOString(),
  counts: {
    schools: schoolCount + boardExtra,
    schoolsUdise: schoolCount,
    schoolsBoardOnly: boardExtra,
    higherEd: Object.values(heiCounts).reduce((a, b) => a + b, 0),
    universities: types.u || 0,
    colleges: types.c || 0,
    standalone: types.n || 0,
    research: types.r || 0,
    skipped: { udiseNoPin: noPin, udiseNotOperational: notOperational, staffroomNoPin: staffNoPin }
  },
  shards,
  states: heiCounts,
  sources: {
    schools: 'UDISE+ (Unified District Information System for Education Plus), Ministry of Education, Government of India — Basic Details of Schools bulk dataset via India Data Portal (indiadataportal.com)',
    boards: 'Staffroom: India board-affiliated schools open data (CBSE/CISCE/Cambridge/IB listings matched one row per school), CC BY 4.0, snapshot 2026-09-21, thestaffroom.in; CBSE 2018 pincode column CC BY-SA 4.0 via deedy/cbse_schools_data',
    higherEd: 'AISHE Higher Education Institution Directory, Ministry of Education (via aishe-institutions-list mirror); college coordinates/pincodes: NCOG college locations via Indian Open Maps / india-geodata (CC BY 4.0), survey year 2020'
  },
  licences: [
    'UDISE+ bulk data: Government of India open data (India Data Portal)',
    'Staffroom matching + board data compilation: CC BY 4.0 — thestaffroom.in',
    'NCOG coordinates via india-geodata: CC BY 4.0',
    'AISHE directory: Open Government License - India'
  ],
  contactNote: 'The official directories do not publish institution emails or phone numbers as open data; contact fields are shown only where a source provides them.'
};
fs.writeFileSync(path.join(OUT, 'manifest.v1.json'), JSON.stringify(manifest, null, 1));
log('manifest counts:', JSON.stringify(manifest.counts));
const totalGz = fs.readdirSync(path.join(OUT, 'school')).reduce((a, f) => a + fs.statSync(path.join(OUT, 'school', f)).size, 0) +
  fs.readdirSync(path.join(OUT, 'hei')).reduce((a, f) => a + fs.statSync(path.join(OUT, 'hei', f)).size, 0);
log(`DONE. dataset size (gz): ${(totalGz / 1048576).toFixed(1)} MB`);
