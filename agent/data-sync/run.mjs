// Daily free data sync — Blueprint §8.2 (AMFI NAVAll.txt, Frankfurter FX). No API keys needed.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { REPO_ROOT } from '../lib/env.mjs';
import { istNow } from '../lib/state.mjs';

const out = { ok: true, sections: {} };
function writeData(rel, obj) { const p = join(REPO_ROOT, 'data', rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, JSON.stringify(obj, null, 2) + '\n', 'utf8'); }

export async function syncAmfi() {
  const res = await fetch('https://www.amfiindia.com/spages/NAVAll.txt', { headers: { 'user-agent': 'SaralHelpBot/1.0 (+https://saralhelp.com/about)' }, signal: AbortSignal.timeout(45000) });
  if (!res.ok) throw new Error('AMFI HTTP ' + res.status);
  const text = await res.text();
  const schemes = [];
  for (const line of text.split(/\r?\n/)) {
    const f = line.split(';');
    if (f.length < 8 || !/^\d+$/.test(f[0].trim())) continue;
    const nav = Number(f[6]);
    if (!Number.isFinite(nav)) continue;
    schemes.push({ scheme_code: f[0].trim(), isin_growth: f[1].trim() || null, isin_reinvest: f[2].trim() || null, scheme_name: f[3].trim(), plan: f[4].trim(), option: f[5].trim(), nav, date: f[7].trim() });
  }
  writeData('mf/amfi-nav.json', { generated_at: istNow(), source: 'AMFI NAVAll.txt (https://www.amfiindia.com/spages/NAVAll.txt)', stale: false, count: schemes.length, schemes });
  return { count: schemes.length };
}

export async function syncForex() {
  const res = await fetch('https://api.frankfurter.app/latest?from=USD&to=INR,EUR,GBP,JPY, AED'.replace(', AED', ',AED'), { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error('Frankfurter HTTP ' + res.status);
  const j = await res.json();
  writeData('rates/forex.json', { generated_at: istNow(), source: 'Frankfurter (ECB reference rates) https://api.frankfurter.app/', base: j.base, rate_date: j.date, rates: j.rates, stale: false });
  return { rate_date: j.date, rates: j.rates };
}

export async function syncAll() {
  for (const [name, fn] of [['amfi', syncAmfi], ['forex', syncForex]]) {
    try { out.sections[name] = await fn(); }
    catch (e) {
      out.ok = false; out.sections[name] = { error: String(e.message || e).slice(0, 160) };
      // Never fake fresh data: keep prior file if present, otherwise leave no file.
    }
  }
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const res = await syncAll();
  console.log(JSON.stringify(res, null, 2));
  process.exit(res.ok ? 0 : 1);
}
