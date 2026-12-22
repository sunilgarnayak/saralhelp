// Autonomous finance-rate refresh: fetch each configured source page (RBI + lender rate pages),
// extract rates with NVIDIA NIM (every number must appear verbatim in the fetched text), validate
// client-side, merge into data/banks-master.json, publish to R2 (same key, refresh pattern), purge CF.
// Design rule: extraction, never generation - a source that fails or fails validation keeps its
// previous committed value, so the page can never show a model-invented rate.
// Run: node agent/finance/update-loan-rates.mjs            (local or .github/workflows/update-loan-rates.yml)
//      node agent/finance/update-loan-rates.mjs --selftest (offline unit checks of the validators)
import fs from 'node:fs';
import { putR2Object } from '../lib/r2.mjs';
import { chatJson } from '../lib/ai.mjs';
import { loadEnv } from '../lib/env.mjs';
loadEnv();

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0 Safari/537.36';
const SOURCES_PATH = 'data/finance/rate-sources.json';
const MASTER_PATH = 'data/banks-master.json';
const R2_KEY = 'media/site/data/banks-master.v1.json';
const MODELS = process.env.FIN_NIM_MODELS ? process.env.FIN_NIM_MODELS.split(',') : ['nvidia/nemotron-3.5-lightning-30b-a3b', 'thinkingmachines/inkling-2-mini', 'nvidia/nemotron-3.5-super-vl-120b-a12b'];

const MODEL_MOD = new URL('../../wp/finance-model.js', import.meta.url);
const MODEL = (await import(MODEL_MOD)).default || (await import(MODEL_MOD));

// ---------- text helpers ----------
function pageToText(html) {
  return String(html)
    .replace(/<script[\s\S]{0,80000}?<\/script>/gi, ' ').replace(/<style[\s\S]{0,80000}?<\/style>/gi, ' ')
    .replace(/<[^>]{1,400}>/g, ' ')
    .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&[%]?/g, '%').replace(/&#x?[0-9a-f]+;/gi, ' ')
    .replace(/\s+/g, ' ');
}
// Condense page text to the windows around rate-like figures so the NIM prompt stays small
function rateCondensate(plain) {
  const out = [];
  const re = /\d{1,2}[.,]\d{1,2}\s*%/g; let m, last = -1;
  while ((m = re.exec(plain)) && out.length < 24000) {
    if (m.index - 120 <= last) { last = Math.min(plain.length, m.index + 240); continue; }
    out.push(plain.slice(Math.max(0, m.index - 120), Math.min(plain.length, m.index + 240)));
    last = Math.min(plain.length, m.index + 240);
  }
  return out.join(' … ').slice(0, 18000);
}
// Deposit pages show tenure tables with bare numbers (no % per cell); parseDepositRates handles them
// structurally, so no NIM pass or condensate is needed for deposits.
function textHasNumber(plain, v) {
  const s = String(v);
  const variants = [s, Number(v).toFixed(2), Number(v).toFixed(2).replace('.', ',')];
  return variants.some((x) => plain.includes(x));
}
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
function mpcIso(text) { // "February 3-5, 2027" -> "2027-02-03 to 2027-02-05"
  const m = String(text || '').match(/\b([A-Za-z]{3,9})\s+(\d{1,2})(?:\s*[-–]\s*(\d{1,2}))?,\s*(\d{4})\b/);
  if (!m) return null;
  const mo = MONTHS[m[1].toLowerCase().slice(0, 4)] || MONTHS[m[1].toLowerCase().slice(0, 3)];
  if (!mo) return null;
  const p = (n) => String(n).padStart(2, '0');
  const start = `${m[4]}-${p(mo)}-${p(+m[2])}`;
  const endDay = m[3] ? +m[3] : +m[2];
  const end = `${m[4]}-${p(mo)}-${p(endDay)}`;
  return m[3] ? `${start} to ${end}` : start;
}
const istToday = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);

// ---------- validators (offline - covered by --selftest) ----------
// On multi-product rate hubs (SBI-style pages) a bare "Start From 10.00%" cannot be trusted to be
// the right product, so require the product keyword in the label; single-product pages are exempt.
const KIND_WORD = {
  home: /home|housing|rewrite|maxgain/i,
  car: /car|vehicle|auto/i,
  personal: /personal|xpress/i,
  education: /education|student|study|vidya/i,
  gold: /gold/i,
  eblr: /eblr|repo|external benchmark|ebr\b/i,
};
function extractLenderRates(ratesArr, kinds, plain, lim, prevVal) {
  const kept = {};
  const byKind = {};
  const hub = kinds.length > 1;
  for (const r of ratesArr || []) {
    if (!r || !kinds.includes(r.kind)) continue;
    if (/sav(ing|ings)|deposit|penalt|charg|fee|yield|historical/i.test(String(r.label || ''))) continue; // label junk guard
    if (hub && !(KIND_WORD[r.kind] || /./).test(String(r.label || ''))) continue;
    const v = Number(r.value);
    if (!Number.isFinite(v) || v < lim.loan_pct_min || v > lim.loan_pct_max) continue;
    if (!textHasNumber(plain, v)) continue; // verbatim rule
    if (byKind[r.kind] == null || v < byKind[r.kind]) byKind[r.kind] = v; // starting rate = minimum
  }
  for (const kind of kinds) {
    const v = byKind[kind];
    if (v == null) continue;
    if (prevVal[kind] != null && Math.abs(v - prevVal[kind]) > lim.max_loan_delta_pp) { kept['!' + kind] = v; continue; }
    kept[kind] = Math.round(v * 100) / 100;
  }
  return kept;
}
function checkPolicy(p, plain, lim, prev) {
  const out = {};
  const num = (x) => { const n = parseFloat(String(x).replace('%', '').trim()); return n; };
  for (const [key, val] of Object.entries({ repo_rate: p.repo_rate, sdf: p.sdf, msf: p.msf })) {
    const v = num(val);
    if (!Number.isFinite(v) || v < lim.policy_pct_min || v > lim.policy_pct_max) return null; // all-or-nothing
    if (!textHasNumber(plain, v)) return null;
    out[key] = v;
  }
  if (Math.abs(out.sdf - (out.repo_rate - 0.25)) > 0.06) return null;  // RBI corridor sanity
  if (Math.abs(out.msf - (out.repo_rate + 0.25)) > 0.06) return null;
  if (prev && Math.abs(out.repo_rate - prev.repo_rate) > lim.max_policy_delta_pp) return null;
  out.stance = typeof p.stance === 'string' && p.stance.length > 1 && p.stance.length < 60 ? p.stance : null;
  out.next_mpc = mpcIso(p.next_mpc_text);
  return out;
}

// ---------- NIM extraction ----------
async function nimExtractPolicy(text) {
  const system = 'You extract CURRENT Indian RBI policy rates from a web page text. Use ONLY figures present verbatim in the text. Fields: repo_rate (current policy repo rate), sdf (Standing Deposit Facility), msf (Marginal Standing Facility / bank rate current row), stance (short MPC stance phrase as written), next_mpc_text (next MPC meeting date as written, e.g. "February 3-5, 2027"). Return only valid JSON {"found":boolean,...}; omit any field you cannot find in the text; {"found":false} if none. Never invent or correct numbers.';
  const j = await chatJson({ models: MODELS, system, user: 'PAGE TEXT: ' + text, temperature: 0.1, max_tokens: 400, timeoutMs: 80000 });
  const j2 = j && (j.json || j);
  return j2 && j2.found !== false ? j2 : null;
}
async function nimExtractLender(text, kinds) {
  const system = 'You extract retail loan interest rates from a lender page text. Use ONLY percentages present verbatim in the text. Each: {"kind": one of ' + JSON.stringify(kinds) + ', "value": number copied exactly (strip %), "label": nearest label text <=70 chars}. Skip deposit/FD tables, savings rates, fees, penalties, historical values and rates with no nearby loan label. Return only valid JSON {"found":boolean,"rates":[...]} - {"found":false} when none. Never invent numbers.';
  const j = await chatJson({ models: MODELS, system, user: 'PAGE TEXT: ' + text, temperature: 0.1, max_tokens: 1600, timeoutMs: 90000 });
  const j2 = j && (j.json || j);
  return j2 && j2.found !== false && Array.isArray(j2.rates) ? j2.rates : [];
}
// Deposit side: term-deposit (FD) rates by tenure bucket. fd1/fd3/fd5 = the 1/3/5-year card rates.


// Deposit side: deterministic parse of tenure-table rows. NIM copies proved unreliable for per-cell
// values (anchored on the wrong column), so the table grammar is parsed directly instead:
//   "<tenure words ending in years/days/months> <general rate> [<senior rate>]"
// Only year-anchored rows qualify; day/month rows, junk labels and out-of-range values are rejected.
function parseDepositRates(plain) {
  const rows = [];
  const re = /([A-Za-z0-9(][A-Za-z0-9 ,.()&/-]{2,44}?(?:years?|days|months))[^%\d]{0,6}(\d\.\d{1,2})(?![\d%])(?:\s+(\d\.\d{1,2}))?/gi;
  let m;
  while ((m = re.exec(plain))) rows.push({ label: m[1].trim(), v1: Number(m[2]) });
  const CLASS = [
    { out: 'y1', re: /^1\s*year/i },
    { out: 'y3', re: /^(2\s*years?\s*(?:to|-|–)\s*(?:less\s*than\s*)?3|3\s*years?)/i },
    { out: 'y5', re: /^(5\s*years?|4\s*years?\s*(?:to|-|–))/i },
  ];
  const out = {};
  for (const c of CLASS) {
    const row = rows.find((r) => c.re.test(r.label)
      && !/days|month|sav(ing|ings)|loan|mclr|eblr|nri|bulk|callable|historical|we-?care/i.test(r.label)
      && r.v1 >= 2.5 && r.v1 <= 9.5 && textHasNumber(plain, r.v1));
    if (row) out[c.out] = Math.round(row.v1 * 100) / 100;
  }
  if (out.y1 != null) out.special = Math.max(out.y1, out.y3 ?? out.y1, out.y5 ?? out.y1);
  return out;
}

async function fetchPage(url, lim) {
  const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'text/html' }, signal: AbortSignal.timeout(lim.fetch_timeout_ms), redirect: 'follow' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return pageToText(await r.text());
}

async function purgeCf(keys) {
  const zones = [process.env.CF_ZONE_ID, process.env.CF_ZONE_ID_IN].filter(Boolean);
  const files = keys.map((k) => 'https://saralhelp.com/' + k);
  for (const zone of zones) {
    try {
      const r = await fetch(`https://api.cloudflare.com/client/v4/zones/${zone}/purge_cache`, {
        method: 'POST', headers: { authorization: `Bearer ${process.env.CF_API_TOKEN}`, 'content-type': 'application/json' },
        body: JSON.stringify({ files }),
      });
      const j = await r.json().catch(() => ({}));
      console.log('CF purge', zone.slice(0, 8), j.success ? 'ok' : JSON.stringify(j.errors || []).slice(0, 200));
    } catch (e) { console.log('CF purge failed', zone.slice(0, 8), String(e.message || e)); }
  }
}

// ---------- main ----------
async function main() {
  if (process.argv.includes('--selftest')) return selftest();
  const limits = JSON.parse(fs.readFileSync(SOURCES_PATH, 'utf8')).limits;
  const src = JSON.parse(fs.readFileSync(SOURCES_PATH, 'utf8'));
  const master = JSON.parse(fs.readFileSync(MASTER_PATH, 'utf8'));
  const inst = Object.fromEntries(master.institutions.map((x) => [x.id, x]));
  master.meta.lender_rates = master.meta.lender_rates || {};
  const today = istToday();
  const report = { run: today, sources: [] };

  // policy
  try {
    const plain = await fetchPage(src.policy.url, limits);
    const ex = await nimExtractPolicy(rateCondensate(plain));
    const prev = master.meta.rbi_policy;
    const chk = ex && checkPolicy(ex, plain, limits, prev);
    if (chk) {
      const changed = prev && prev.repo_rate !== chk.repo_rate;
      master.meta.rbi_policy = {
        repo_rate: chk.repo_rate, repo_effective: changed ? today : (prev?.repo_effective || today),
        sdf: chk.sdf, msf: chk.msf, bank_rate: chk.msf, stance: chk.stance || prev?.stance || '',
        next_mpc: chk.next_mpc || prev?.next_mpc,
        source: `Auto-verified from ${src.policy.url} on ${today} (NIM extraction, verbatim + corridor checked)`,
      };
      report.sources.push({ id: 'policy', ok: true, committed: { repo: chk.repo_rate, sdf: chk.sdf, msf: chk.msf } });
    } else report.sources.push({ id: 'policy', ok: false, reason: 'extraction/validation failed - policy numbers kept at previous committed values' });
  } catch (e) { report.sources.push({ id: 'policy', ok: false, reason: String(e.message || e) }); }

  // lenders
  for (const L of src.lenders) {
    const target = inst[L.institution];
    if (!target) { report.sources.push({ id: L.institution, ok: false, reason: 'unknown institution id' }); continue; }
    try {
      const plain = await fetchPage(L.url, limits);
      const prior = master.meta.lender_rates[L.institution] || {};
      const held = [];
      const loan = Object.fromEntries(Object.entries(prior.loan || {}).filter(([k]) => !L.kinds.includes(k))); // this source owns its kinds: drop stale entries it no longer verifies
      if (L.kinds?.length) {
        const rates = extractLenderRates(await nimExtractLender(rateCondensate(plain), L.kinds), L.kinds, plain, limits, prior.loan || {});
        for (const k of Object.keys(rates).filter((k) => k.startsWith('!'))) held.push(k.slice(1) + '=' + rates[k] + ' (delta > ' + limits.max_loan_delta_pp + 'pp)');
        Object.assign(loan, Object.fromEntries(Object.entries(rates).filter(([k]) => !k.startsWith('!'))));
      }
      let fd = null;
      if (L.fd) {
        const fdRates = parseDepositRates(plain);
        if (fdRates.y1 != null) {
          const prevFd = prior.fd || {};
          const jumped = Object.keys(fdRates).some((k) => prevFd[k] != null && Math.abs(fdRates[k] - prevFd[k]) > limits.max_loan_delta_pp);
          if (jumped) report.sources.push({ id: L.institution + '-fd', ok: false, reason: 'fd delta guard - previous fd values kept' });
          else fd = fdRates;
        }
      }
      if (!Object.keys(loan).length && !fd) { report.sources.push({ id: L.institution, ok: false, reason: 'no rates passed validation' }); continue; }
      master.meta.lender_rates[L.institution] = {
        label: L.label, loan,
        fd: fd || prior.fd, // keep previously verified fd when this run found none
        verified_on: today, source_url: L.url,
        held: held.length ? held : undefined,
      };
      report.sources.push({ id: L.institution, ok: true, committed: { loan: Object.keys(loan), fd: fd || undefined }, held: held.map((h) => h.split('=')[0]) });
    } catch (e) { report.sources.push({ id: L.institution, ok: false, reason: String(e.message || e) }); }
  }

  // verified minimums become the scheme starting rates (scheme ids only - eblr stays lender-level)
  const SCHEME_IDS = new Set(['home', 'personal', 'car', 'education', 'gold']);
  const schemeMins = {};
  for (const { loan } of Object.values(master.meta.lender_rates)) {
    for (const [kind, v] of Object.entries(loan)) {
      if (v != null && SCHEME_IDS.has(kind) && (schemeMins[kind] == null || v < schemeMins[kind])) schemeMins[kind] = v;
    }
  }
  if (Object.keys(schemeMins).length) master.meta.scheme_rates = schemeMins;
  master.meta.as_of = today;

  fs.writeFileSync(MASTER_PATH, JSON.stringify(master, null, 1) + '\n');
  const body = fs.readFileSync(MASTER_PATH);
  await putR2Object({ key: R2_KEY, body, contentType: 'application/json; charset=utf-8', cacheControl: 'public, max-age=300' });
  await purgeCf([R2_KEY]);
  report.published = R2_KEY;
  console.log('REPORT ' + JSON.stringify(report, null, 1));
}

// ---------- offline selftest ----------
function selftest() {
  const lim = { loan_pct_min: 4, loan_pct_max: 20, policy_pct_min: 3, policy_pct_max: 9, max_loan_delta_pp: 2.5, max_policy_delta_pp: 1.0 };
  const assert = (c, m) => { if (!c) { console.error('FAIL ' + m); process.exit(1); } };
  assert(textHasNumber('EBLR 6.00% applies', 6) === true, 'textHas 6');
  assert(mpcIso('February 3-5, 2027') === '2027-02-03 to 2027-02-05', 'mpc same-month');
  assert(mpcIso('Feb 5, 2027') === '2027-02-05', 'mpc single');
  assert(mpcIso('garbage') === null, 'mpc garbage');
  let r = extractLenderRates([
    { kind: 'home', value: 8.25, label: 'home loan 8.25%' }, { kind: 'home', value: 8.9, label: 'home loan 8.9%' },
    { kind: 'car', value: 30, label: 'car 30%' }, { kind: 'personal', value: 11.5, label: 'personal 11.5%' },
    { kind: 'home', value: 6.4, label: 'Start From 6.40%' },
  ], ['home', 'car', 'personal'], 'home loan 8.25% … 8.9% … 30% junk … 11.5% … 6.40%', lim, {});
  assert(r.home === 8.25 && r.car === undefined && r.personal === 11.5, 'min-per-kind + clamp + verbatim + hub keyword guard');
  r = extractLenderRates([{ kind: 'home', value: 15.9, label: 'home loan 15.9%' }], ['home'], '15.9%', lim, { home: 8.3 });
  assert(r['!home'] === 15.9, 'delta guard holds big jumps');
  assert(checkPolicy({ repo_rate: 6.0, sdf: 5.75, msf: 6.25 }, 'repo 6.00% sdf 5.75% msf 6.25%', lim, null) !== null, 'policy ok');
  assert(checkPolicy({ repo_rate: 6.0, sdf: 5.75, msf: 7.25 }, '6.00% 5.75% 7.25%', lim, null) === null, 'policy corridor broken');
  assert(checkPolicy({ repo_rate: 8.0, sdf: 7.75, msf: 8.25 }, '8.00% 7.75% 8.25%', lim, { repo_rate: 6.0 }) === null, 'policy delta guard');
  const sbiFdtxt = 'The revised interest rates are as under : (Rates in % p.a) Tenors Public Senior Citizen 7 days to 45 days 3.05 3.55 46 days to 90 days 5.00 5.50 91 days to 179 days 5.20 5.70 180 days to 210 days 5.65 6.15 211 days to less than 1 year 5.90 6.40 1 Year to less than 2 years 6.50 7.00 2 years to less than 3 years 6.65 7.15 3 years to less than 5 years 6.30 6.80 5 years and up to 10 years 6.05 7.05* *Including additional premium of 50 bps under We-care deposit scheme. NON-CALLABLE TERM DEPOSIT - RETAIL w.e.f 15.12.2026 Tenors Particulars General Public Senior Citizen 1 Year 0.15% above Card Rate 6.65%';
  const fd = parseDepositRates(sbiFdtxt);
  assert(fd.y1 === 6.5 && fd.y3 === 6.65 && fd.y5 === 6.05 && fd.special === 6.65, 'deposit rows: year-anchored, day rows and non-callable rejected');
  assert(parseDepositRates('no tables here at all 8.88').y1 === undefined, 'deposit parse: nothing without tenure rows');
  console.log('selftest OK');
}
main().catch((e) => { console.error('FATAL', e); process.exit(1); });
