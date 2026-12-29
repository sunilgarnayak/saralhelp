#!/usr/bin/env node
/**
 * Download raw sources for the Education Atlas into data/edu-atlas/raw/.
 * Sources (all official/open):
 *  - UDISE+ Basic Details of Schools (Ministry of Education, 1.37M records, pincode+coords)
 *    via India Data Portal CKAN datastore (open API, CSV, field-trimmed, paginated).
 *  - AISHE institutions master (70,865 HEIs: universities/colleges/standalone/R&D) - gist mirror.
 *  - NCOG college coordinates (25,443; ~20k mapped) via india-geodata release (gpkg+dir csv).
 *  - staffroom india-board-schools-open-data (CC BY 4.0): board-affiliated schools + board files.
 * Usage: node agent/edu-atlas/download.mjs [--only=udise|aishe|ncog|staffroom]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');
const RAW = path.join(ROOT, 'data', 'edu-atlas', 'raw');
fs.mkdirSync(RAW, { recursive: true });

const UA = 'SaralHelpAtlas/1.0 (https://saralhelp.com/local/; contact: saralhelp.com/contact)';
const args = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)(?:=(.*))?$/); return [m[1], m[2] == null ? true : m[2]]; }));
const only = args.only ? String(args.only).split(',').map(s => s.trim()) : null;
const log = (...a) => console.log('[download]', new Date().toISOString().slice(11, 19), ...a);
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function outPath(name) { return path.join(RAW, name); }
function saveStream(name, res) {
  const p = outPath(name);
  fs.writeFileSync(p, Buffer.from(res));
  return p;
}

async function fetchText(url, timeoutMs = 120000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json, text/csv, */*' }, signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return Buffer.from(await r.arrayBuffer()).toString('utf8');
  } finally { clearTimeout(t); }
}
async function fetchBuf(url, timeoutMs = 300000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return Buffer.from(await r.arrayBuffer());
  } finally { clearTimeout(t); }
}

/* ---------- 1. UDISE schools via CKAN datastore_search (CSV, paginated) ---------- */
const CKAN = 'https://ckan.indiadataportal.com/api/3/action/datastore_search';
const RES = '457fddf1-982f-4c85-855d-5095578accc1';
const UDISE_FIELDS = ['school_name', 'udise_school_code', 'pincode', 'state_name', 'district_name', 'subdistrict_name', 'cluster_name', 'village_name', 'school_category', 'school_type', 'management', 'year_of_establishment', 'longitude', 'latitude', 'status', 'location_type', 'class_from', 'class_to', 'aff_board_sec', 'aff_board_h_sec'].join(',');
const UDISE_HEADER = UDISE_FIELDS + '\n';

function countCsvRows(s) { // quote-aware row count (no header in body)
  let rows = 0, q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === '"') { if (s[i + 1] === '"') i++; else q = false; }
      continue;
    }
    if (c === '"') { q = true; continue; }
    if (c === '\n') rows++;
  }
  if (s.length && !/\n$/.test(s)) rows++;
  return rows;
}

async function downloadUdise() {
  const PAGE = 30000; // CKAN caps csv pages near 32k rows; stay under it
  const probeResp = await fetchText(`${CKAN}?resource_id=${RES}&limit=1`);
  const total = JSON.parse(probeResp).result.total;
  log('udise total rows =', total);
  const file = path.join(RAW, 'udise-schools.csv');
  const fd = fs.openSync(file, 'w');
  fs.writeSync(fd, UDISE_HEADER);
  const offsets = [];
  for (let o = 0; o < total; o += PAGE) offsets.push(o);
  let written = 0;
  async function run(i) {
    if (i >= offsets.length) return;
    const offset = offsets[i];
    for (let attempt = 1; attempt <= 6; attempt++) {
      try {
        const txt = await fetchText(`${CKAN}?resource_id=${RES}&limit=${PAGE}&offset=${offset}&records_format=csv&fields=${encodeURIComponent(UDISE_FIELDS)}`, 300000);
        const j = JSON.parse(txt);
        const recs = j.result && j.result.records;
        if (typeof recs !== 'string') throw new Error('no csv records in response');
        const n = countCsvRows(recs);
        fs.writeSync(fd, recs.replace(/\r?\n$/, '') + '\n');
        written += n;
        if (written % 90000 < n) log(`udise ${written}/${total} rows`);
        await run(i + 3);
        return;
      } catch (e) {
        log(`udise @${offset} attempt ${attempt} failed: ${e.message}`);
        if (attempt === 6) throw new Error(`udise @${offset} exhausted retries`);
        await sleep(2500 * attempt);
      }
    }
  }
  await Promise.all([run(0), run(1), run(2)]);
  fs.closeSync(fd);
  const sizeMB = (fs.statSync(file).size / 1048576).toFixed(1);
  log(`udise done: ${written} rows across ${offsets.length} pages (${sizeMB} MB)`);
}

/* ---------- 2. AISHE institutions master (managerial mirror of the dashboard directory) ---------- */
const AISHE_URL = 'https://raw.githubusercontent.com/BrahmjotSingh0/aishe-institutions-list/main/data/institutions.json';

async function downloadAishe() {
  const buf = await fetchBuf(AISHE_URL);
  saveStream('aishe-institutions.json', buf);
  log('aishe done (', buf.length, 'bytes)');
}

/* ---------- 3. NCOG college coordinates (india-geodata) ---------- */
async function downloadNcog() {
  const dir = await fetchBuf('https://github.com/yashveeeeeeer/india-geodata/releases/download/india-colleges-2026-12/cleaned-college-directory.csv');
  saveStream('ncog-college-directory.csv', dir);
  const gpkg = await fetchBuf('https://github.com/yashveeeeeeer/india-geodata/releases/download/india-colleges-2026-12/cleaned-colleges.gpkg.zip');
  saveStream('ncog-colleges.gpkg.zip', gpkg);
  log('ncog done (dir', dir.length, 'gpkg', gpkg, 'bytes)');
}

/* ---------- 4. staffroom board-affiliated schools (CC BY 4.0) ---------- */
async function downloadStaffroom() {
  const files = ['schools.csv', 'school_mapping.csv', 'cbse.csv', 'icse.csv', 'cambridge.csv', 'ib.csv'];
  for (const f of files) {
    const buf = await fetchBuf(`https://raw.githubusercontent.com/thestaffroom/india-board-schools-open-data/main/${f}`, 180000);
    saveStream('staffroom-' + f, buf);
    log('staffroom', f, buf.length, 'bytes');
    await sleep(400);
  }
}

const jobs = [['udise', downloadUdise], ['aishe', downloadAishe], ['ncog', downloadNcog], ['staffroom', downloadStaffroom]];
for (const [name, fn] of jobs) {
  if (only && !only.includes(name)) continue;
  log('---', name, '---');
  await fn();
}
log('ALL DONE');
