#!/usr/bin/env node
/**
 * Parallel NVIDIA NIM pass: rewrite raw Wikipedia/Wikidata extracts of tourist, culture and
 * festival items into clean 1-2 sentence visitor descriptions. The prompt only allows facts
 * present in the supplied extract; on any failure the original extract is kept untouched.
 *
 * Uses the rotating NVIDIA key pool in agent/lib/nvidia.mjs with 12 concurrent agents.
 * Run after build_local_pois_india.mjs:  node scripts/enrich_local_pois_nim.mjs [--states=odisha]
 */
import fs from 'node:fs';
import { nimChat, LIGHTNING_MODEL } from '../agent/lib/nvidia.mjs';

const DIR = 'data/local-pois';
const args = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)(?:=(.*))?$/); return m ? [m[1], m[2] == null ? true : m[2]] : [a, true]; }));
const only = args.states ? String(args.states).split(',').map(s => s.trim().toLowerCase()) : null;
const CONCURRENCY = Number(args.concurrency || 12);
const BATCH = 10;
const SYS = 'You write concise visitor descriptions for a civic directory. For each item, rewrite the supplied Wikipedia extract into 1-2 plain sentences (max 200 characters) using ONLY facts present in that extract. Do not add facts, opinions, or place names that are not in the extract. No emojis, no quotes, no markdown. Return strict JSON only: {"items":[{"id":"...","summary":"..."}]}';
function parseJson(text) {
  let s = String(text || '').trim();
  s = s.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a > -1 && b > a) s = s.slice(a, b + 1);
  return JSON.parse(s);
}
function clean(s, src) {
  s = String(s || '').replace(/\s+/g, ' ').trim();
  if (!s || s.length < 12) return '';
  if (s.length > 240) s = s.slice(0, 237).replace(/\s+\S*$/, '') + '…';
  // reject outputs that balloon far beyond the source extract (likely added content)
  if (src && s.length > Math.max(120, src.length * 1.25 + 30)) return '';
  return s;
}
async function doBatch(batch, tries = 3) {
  const items = batch.map(x => ({ id: x.id, name: x.name, extract: x.sourceSummary.slice(0, 700) }));
  for (let a = 0; a < tries; a++) {
    try {
      const raw = await nimChat(LIGHTNING_MODEL, [{ role: 'system', content: SYS }, { role: 'user', content: JSON.stringify({ items }) }], { temperature: 0, max_tokens: 1100, thinking: false, timeoutMs: 45000 });
      const j = parseJson(raw);
      const map = {};
      for (const it of (j.items || [])) { const s = clean(it.summary, (batch.find(x => x.id === it.id) || {}).sourceSummary || ''); if (s) map[String(it.id)] = s; }
      if (Object.keys(map).length) return map;
    } catch (e) { /* retry */ }
  }
  return {};
}
async function pool(tasks, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, tasks.length) }, async () => { while (i < tasks.length) { const t = tasks[i++]; await fn(t); } }));
}
async function main() {
  const files = fs.readdirSync(DIR).filter(f => f.endsWith('.json') && f !== 'index.json' && (!only || only.includes(f.replace(/\.json$/, ''))));
  for (const file of files) {
    const slug = file.replace(/\.json$/, '');
    const p = `${DIR}/${file}`;
    const state = JSON.parse(fs.readFileSync(p, 'utf8'));
    const targets = state.items.filter(x => x.tabGroup === 'tourism' && x.summary && String(x.summary).length > 25 && /Wikipedia|Wikidata/.test(x.source || ''));
    if (!targets.length) { console.log(`[nim ${slug}] no targets`); continue; }
    const batches = [];
    for (let i = 0; i < targets.length; i += BATCH) batches.push(targets.slice(i, i + BATCH).map(x => ({ id: x.id, name: x.name, sourceSummary: x.summary })));
    let updated = 0; const t0 = Date.now();
    await pool(batches, CONCURRENCY, async (b) => {
      const map = await doBatch(b);
      for (const it of b) {
        if (!map[it.id]) continue;
        const rec = targets.find(x => x.id === it.id);
        if (rec && map[it.id] !== rec.summary) { rec.summary = map[it.id]; updated++; }
      }
    });
    if (updated) {
      state.generatedAt = new Date().toISOString();
      fs.writeFileSync(p, JSON.stringify(state));
    }
    console.log(`[nim ${slug}] ${updated}/${targets.length} tourism summaries refined (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
  }
}
main().catch(e => { console.error(e); process.exit(1); });
