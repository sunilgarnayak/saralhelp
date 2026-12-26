// Fill the pins whose MP is missing (cross-state PIN->PC errors cleared earlier) from Wikipedia:
// every Indian assembly constituency article carries `loksabha_cons` (or states it in the lead).
// For each missing (state, assembly) we read the AC's PC, then resolve the PC to our MP seat of the same
// state. Only unambiguous matches are written; the rest stay honestly empty.
// Run: node scripts/fix_pins_mp_wiki.mjs   (writes data/reps/out/pins.json in place)
import fs from 'node:fs';
const ROOT = 'D:/project/website';
const pinsPath = ROOT + '/data/reps/out/pins.json';
const idx = JSON.parse(fs.readFileSync(ROOT + '/data/reps/out/index.json', 'utf8')).records;
const pins = JSON.parse(fs.readFileSync(pinsPath, 'utf8'));
const UA = 'SaralHelpLocalDirectory/1.0 (https://saralhelp.com/local/)';
const ns = (s) => String(s || '').toLowerCase().replace(/&/g, 'and').replace(/\band\b/g, ' ').replace(/[^a-z]/g, '');
const normPc = (s) => ns(String(s || '').replace(/\(.*?\)/g, ' '));
const mps = idx.filter((r) => r.h === 'MP');
const mpByStatePc = {}; mps.forEach((r) => { const k = ns(r.s) + '|' + normPc(r.c); (mpByStatePc[k] = mpByStatePc[k] || []).push(r); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// candidates for the article title of an assembly name inside a state
function titlesFor(state, ac) {
  const base = String(ac || '').replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  const clean = base.replace(/[^A-Za-z0-9 ]/g, '').trim().replace(/\s+/g, '_');
  const alt = String(ac).replace(/\s+/g, '_').replace(/[^A-Za-z0-9_()]/g, '');
  const list = [clean + '_Assembly_constituency', alt + '_Assembly_constituency', clean + '_(Vidhan_Sabha_constituency)', clean + '_Assembly_constituency_(' + state.replace(/\s+/g, '_') + ')'];
  if (state === 'Delhi') list.unshift(clean + '_Assembly_constituency_(Delhi)');
  return [...new Set(list.filter((x) => x.length > 26))];
}
async function wikitext(title) {
  const u = 'https://en.wikipedia.org/w/api.php?action=parse&page=' + encodeURIComponent(title) + '&prop=wikitext&format=json&redirects=1';
  try {
    const r = await fetch(u, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(15000) });
    if (!r.ok) return '';
    const j = await r.json();
    return (j && j.parse && j.parse.wikitext && j.parse.wikitext['*']) || '';
  } catch (e) { return ''; }
}
function pcFromText(w) {
  if (!w) return '';
  let v = '';
  let m = w.match(/\|\s*loksabha_cons\s*=\s*([^\n|]+)/i);
  if (m) {
    v = m[1].trim();
    const l = v.match(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/);
    if (l) v = (l[2] || l[1]).replace(/\s*\(Lok Sabha constituency\)\s*/i, '').replace(/\s*Lok Sabha constituency\s*/i, '');
    v = v.replace(/<ref[\s\S]*?<\/ref>/g, '').replace(/<ref[^>]*\/>/g, '').replace(/\{\{.*?\}\}/g, '').replace(/\[\[|\]\]/g, '').trim();
  }
  if (!v) {
    m = w.match(/\[\[([^\]|]+?)\s*(?:\(Lok Sabha constituency\)|Lok Sabha constituency)\|?([^\]]*)\]\]/i);
    if (m) v = (m[2] || m[1]).trim();
  }
  if (!v) {
    m = w.match(/constituencies of the \[\[([^\]|]+?)(?: \(Lok Sabha constituency\))?\|?([^\]]*)\]\] Lok Sabha/i) || w.match(/in the \[\[([^\]|]+?)(?: \(Lok Sabha constituency\))?\|?([^\]]*)\]\] Lok Sabha constituency/i);
    if (m) v = (m[2] || m[1]).trim();
  }
  if (!v) return '';
  v = v.replace(/\s*\(Lok Sabha constituency\)\s*/i, '').replace(/\s*Lok Sabha constituency\s*/i, '').replace(/\s*\(SC\)\s*$|\s*\(ST\)\s*$/i, '').trim();
  return v.length < 60 ? v : '';
}
async function main() {
  const todo = {}; // state|assembly -> pins
  for (const [pin, v] of Object.entries(pins)) {
    if (!v || !v.a || (v.mp || []).length) continue;
    const k = v.s + '|' + v.a; (todo[k] = todo[k] || { s: v.s, a: v.a, pins: [] }); todo[k].pins.push(pin);
  }
  const keys = Object.keys(todo);
  console.log('assemblies missing MP:', keys.length);
  let fixed = 0, fixedPins = 0; const miss = [];
  let ci = 0;
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (ci < keys.length) {
      const k = keys[ci++]; const t = todo[k];
      let pc = '';
      for (const title of titlesFor(t.s, t.a)) { const w = await wikitext(title); pc = pcFromText(w); if (pc) break; await sleep(40); }
      const cands = pc ? (mpByStatePc[ns(t.s) + '|' + normPc(pc)] || []) : [];
      if (cands.length === 1) {
        t.pins.forEach((p) => { pins[p].mp = [cands[0].id]; pins[p].p = cands[0].c; });
        fixed++; fixedPins += t.pins.length;
        console.log('fixed', t.s + '/' + t.a, '->', pc, '=> MP', cands[0].n, '(' + cands[0].c + ', ' + cands[0].s + ')', 'pins', t.pins.length);
      } else { miss.push(t.s + '/' + t.a + ' pc=' + (pc || '?')); }
      await sleep(30);
    }
  }));
  fs.writeFileSync(pinsPath, JSON.stringify(pins));
  console.log(JSON.stringify({ fixedAssemblies: fixed, fixedPins, stillMissing: miss.length }));
  console.log(miss.join('\n'));
}
main().catch((e) => { console.error(e); process.exit(1); });
