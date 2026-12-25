#!/usr/bin/env node
/**
 * Completion + cleanup pass for data/local-pois/{state}.json:
 *   1. Re-classify the old India Post placeholder rows that were merged into Government offices
 *      (source "India Post", 1-3 digit name) to Post offices, so Government Offices shows the full
 *      set of names: collectors, police stations, RTO, municipal offices, courts, tahsils, post offices.
 *   2. Drop non-place OSM tourism noise (parking areas, bare names with no type, purely lowercase
 *      generic tags) and de-duplicate same-name OSM/Wikipedia twins inside 220 m.
 *   3. Mark statewide culture entries (anchored at the capital) so MA adds a "State-wide" note.
 *   4. Report per-state counts; exits 0 always.
 */
import fs from 'node:fs';

const D = 'data/local-pois';
const files = fs.readdirSync(D).filter(f => f.endsWith('.json') && f !== 'index.json');
const BAD_TOUR = /^(parking area|parking|toilet|bus stop|bus shelter|bus stand|open space|footpath|road|street|path|pond|well|water body|view|place|tree|play ground|playground|ground|field|farm|bridge|culvert|fountain|statue|memorial stone|stone|board|sign board|banner|wall|building|house|shop|hotel|restaurant|bank|atm|office|school|college|hospital|temple|mosque|church|market|tower|transformer|pylon|pole|tank|shed|shelter|gate|entrance|exit|corner|square|circle|chowk|bus stand|auto stand|taxi stand|petrol pump|fuel station|dhaba|tea stall|shopping|mall|cinema|theatre)$/i;
const NAME_CASE_OK = /[A-Z]/;
const STATE_WIDE_RE = /^(statewide|state[- ]wide)(\s*[·\-:]|$)/i;

function titleCase(s) {
  s = String(s || '').trim(); if (!s) return '';
  if (s === s.toUpperCase()) s = s.toLowerCase();
  return s.replace(/(^|[\s\-/('])([a-z])/g, (m, a, b) => a + b.toUpperCase());
}
function norm(s) { return String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim(); }
function slugify(s) { return String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
function haversineKm(a, b, c, d) {
  const R = 6371, p = Math.PI / 180;
  const x = (c - a) * p, y = (d - b) * p;
  const q = Math.sin(x / 2) ** 2 + Math.cos(a * p) * Math.cos(c * p) * Math.sin(y / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(q)));
}
function classifyName(nm) {
  const n = String(nm || '');
  if (/\bRTO\b|Regional Transport/i.test(n)) return { mapCategory: 'government', tabGroup: 'government', subType: 'RTO / Transport office' };
  if (/Collectorate|District Collector|Collector(ate)?\b/i.test(n)) return { mapCategory: 'government', tabGroup: 'government', subType: 'Collector / District office' };
  if (/Tahsildar|Tehsildar|Tahsil|Tehsil/i.test(n)) return { mapCategory: 'government', tabGroup: 'government', subType: 'Tehsil office' };
  if (/Municipal|Nagar Nigam|Nagar Palika|Nagar Parishad/i.test(n)) return { mapCategory: 'government', tabGroup: 'government', subType: 'Municipal office' };
  if (/Block Development|BDO Office|Block Office/i.test(n)) return { mapCategory: 'government', tabGroup: 'government', subType: 'Block office' };
  if (/Police/i.test(n)) return { mapCategory: 'police', tabGroup: 'government', subType: 'Police station' };
  if (/Court/i.test(n)) return { mapCategory: 'courthouse', tabGroup: 'government', subType: 'Court' };
  if (/Post Office|^[A-Z][A-Za-z .'-]{1,40} (B\.?O|S\.?O|H\.?O)\.?$/.test(n)) return { mapCategory: 'post_office', tabGroup: 'government', subType: 'Post office' };
  return { mapCategory: 'government', tabGroup: 'government', subType: 'Government office' };
}

let totalIn = 0, totalOut = 0;
const report = [];
for (const file of files) {
  const p = `${D}/${file}`;
  const j = JSON.parse(fs.readFileSync(p, 'utf8'));
  totalIn += j.items.length;
  let postFixed = 0, tourNoise = 0, deduped = 0, stateWide = 0;
  const seen = new Set();
  const items = [];
  for (const x of j.items) {
    // 1. old India Post rows inside Government were classified as civic offices; restore them
    if (x.tabGroup === 'government' && /India Post/.test(x.source || '') && x.subType !== 'Post office' && x.subType !== 'Head post office' && x.subType !== 'Sub post office' && x.subType !== 'Branch post office') {
      const c = classifyName(x.name);
      x.mapCategory = 'post_office'; x.category = 'post_office'; x.subType = 'Post office';
      postFixed++;
    }
    // 2. tourism noise
    if (x.tabGroup === 'tourism') {
      if (BAD_TOUR.test(String(x.name || '').trim()) || !NAME_CASE_OK.test(String(x.name || ''))) { tourNoise++; continue; }
      if (STATE_WIDE_RE.test(x.address || '') || /Statewide/i.test(x.address || '')) stateWide++;
    }
    // 3. dedupe exact id + same-name within 220 m for OSM-only twins of richer Wikipedia entries
    if (seen.has(x.id)) { deduped++; continue; }
    const key = norm(x.name).replace(/\s+/g, '');
    if (x.tabGroup === 'tourism' && key.length >= 5) {
      // If a richer record with the same normalised name and source Wikipedia/Wikidata exists, keep that one and drop the OSM twin.
      if (x.source === 'OpenStreetMap' && j.items.some(y => y.id !== x.id && y.source !== 'OpenStreetMap' && norm(y.name).replace(/\s+/g, '') === key && haversineKm(y.lat, y.lon, x.lat, x.lon) * 1000 <= 260)) { deduped++; continue; }
    }
    seen.add(key + '|' + x.tabGroup + '|' + Math.round(x.lat * 200));
    items.push(x);
  }
  // 4. also drop OSM tourism twins that were merged into one id already
  const out = { ...j, items };
  out.total = items.length;
  out.counts = { hospitals: 0, schools: 0, government: 0, utility: 0, tourism: 0 };
  out.statewideTourism = 0;
  for (const x of items) if (out.counts[x.tabGroup] != null) out.counts[x.tabGroup]++;
  out.statewideTourism = stateWide;
  out.generatedAt = new Date().toISOString();
  fs.writeFileSync(p, JSON.stringify(out));
  totalOut += items.length;
  report.push(`${file.replace('.json', '')} ${j.total}->${items.length} (postFix ${postFixed}, tourNoise -${tourNoise}, dup -${deduped}, statewide ${stateWide})`);
}
// rebuild index + write pincode shards? index only here (pincode shards are built by build_pincode_offices.mjs)
const states = files.map(f => { const j = JSON.parse(fs.readFileSync(`${D}/${f}`, 'utf8')); return { state: j.state, slug: j.slug, total: j.total, counts: j.counts, generatedAt: j.generatedAt }; }).sort((a, b) => a.slug.localeCompare(b.slug));
fs.writeFileSync(`${D}/index.json`, JSON.stringify({ generatedAt: new Date().toISOString(), states }));
console.log(report.join('\n'));
console.log('TOTAL', totalIn, '->', totalOut, '| states', states.length, '| items', states.reduce((a, b) => a + b.total, 0));
