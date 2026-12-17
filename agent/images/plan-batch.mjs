#!/usr/bin/env node
// Image Catalogue Builder — batch planner (Blueprint v2 §13.4 step 2).
// Uses NVIDIA NIM agents (one call per subject, keys rotated across 6 workers) to draft
// 4 distinct prompt variants per subject, then writes:
//   data/images/requests/batch-<N>.json   (requests with request_id p_xxxx + target stems)
//   inbox/queue/batch-<N>/<p_xxxx>.txt    (ready-to-send prompt text for Arena / image generation)
//
// usage: node agent/images/plan-batch.mjs --batch 1 [--subjects "law/court-gavel,economy-banking/rupee-notes-coins"]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { REPO_ROOT, loadEnv } from '../lib/env.mjs';
import { loadTaxonomy } from '../lib/taxonomy.mjs';
import { nimChat, assertModels, ULTRA_MODEL as PLANNER_MODEL } from '../lib/nvidia.mjs';
import { buildPrompt, imageId, SLUG_RE } from './prompts.mjs';

loadEnv();

const DEFAULT_SUBJECTS = [
  'law/court-gavel',
  'parliament-politics/ballot-box-voting-booth',
  'economy-banking/rupee-notes-coins',
  'bullion/gold-bars',
  'energy-fuel/petrol-pump-generic',
  'schemes-welfare/ration-shop-grains',
  'agriculture-mandi/mandi-vegetables',
  'travel-rail-road/train-platform-generic',
  'weather/monsoon-rain-street',
  'education-jobs/exam-hall-empty-desks',
];

const args = process.argv.slice(2);
const getArg = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const batch = Number(getArg('--batch') || 1);
const subjects = (getArg('--subjects') || DEFAULT_SUBJECTS.join(',')).split(',').map((s) => s.trim()).filter(Boolean);

const taxonomy = loadTaxonomy();
for (const s of subjects) {
  const [c, sub] = s.split('/');
  if (!taxonomy[c] || !taxonomy[c].includes(sub)) { console.error('Not in image-taxonomy.yaml: ' + s); process.exit(1); }
}

const AGENT_PROMPT = (category, subject) => `You are planning generic editorial illustrations for an Indian public-interest news site's image catalogue.
CATEGORY: ${category}
SUBJECT: ${subject}
Write exactly 4 distinct variants. Return JSON only, in this shape:
{"variants":[{"descriptor":"3-5-hyphenated-lowercase-words","subject_description":"a short literal scene description","composition":"camera angle and placement, one clause","light":"lighting, one clause"}]}
Rules:
- The image is a generic illustration of the subject, never a real event, person, place or news photo.
- Authentic Indian setting where relevant (materials, architecture, produce, street furniture), but no identifiable landmark and no insignia.
- Never include text, signage, letters, numbers, logos, brand names, flags, national emblem, official seals, currency portraits or watermarks.
- Write every description so the scene has nothing to write on: bare walls and plain surfaces instead of shop boards, posters, hoardings, banners or name plates; plain unmarked objects with smooth blank faces instead of labels, stamps, printed packaging or digital displays. Where the subject usually carries writing (documents, forms, screens, books, notes, coins, cards), describe it explicitly as blank, unmarked or plain: "blank paper", "unmarked gold bar", "plain cloth-covered book", "screen glowing in soft colours with no letters".
- No faces: if people are needed, only hands, backs or distant silhouettes.
- Four different angles / compositions (wide, close-up, overhead, side-lit, etc.) and vary the lighting.
- descriptor: lowercase a-z, 0-9 and hyphens only; unique among the 4 variants.
Output JSON only, no markdown fences.`;

async function planSubject(category, subject) {
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const text = await nimChat(PLANNER_MODEL, [{ role: 'user', content: AGENT_PROMPT(category, subject) }], { temperature: 0.6, max_tokens: 3000, timeoutMs: 120000 });
      const m = String(text).match(/\{[\s\S]*\}/);
      if (!m) throw new Error('no JSON in response: ' + String(text).slice(0, 120));
      const j = JSON.parse(m[0]);
      const vs = (j.variants || []).filter((v) => v && v.subject_description && v.composition && v.light && SLUG_RE.test(v.descriptor || ''));
      if (vs.length < 4) throw new Error('expected 4 valid variants, got ' + vs.length);
      const uniq = new Set();
      for (const v of vs) { let d = v.descriptor; let k = 2; while (uniq.has(d)) { d = `${v.descriptor}-${k++}`; } uniq.add(d); v.descriptor = d; }
      return vs.slice(0, 4);
    } catch (e) { lastErr = e; await new Promise((r) => setTimeout(r, 1500)); }
  }
  throw new Error(`plan ${category}/${subject}: ${lastErr.message}`);
}

await assertModels([PLANNER_MODEL, 'nvidia/nemotron-3.5-super-vl-120b-a12b', 'nvidia/nemotron-3.5-embed-1b']);
console.log(`Planning batch ${batch}: ${subjects.length} subjects x 4 variants (${PLANNER_MODEL}, 6 keys rotating)`);

const results = new Array(subjects.length);
let cursor = 0;
async function worker() {
  while (cursor < subjects.length) {
    const i = cursor++;
    const [category, subject] = subjects[i].split('/');
    const vs = await planSubject(category, subject);
    results[i] = { category, subject, variants: vs };
    console.log(`  done ${category}/${subject} (${vs.map((v) => v.descriptor).join(', ')})`);
  }
}
await Promise.all(Array.from({ length: Math.min(6, subjects.length) }, worker));

const manifestPath = join(REPO_ROOT, 'data', 'images', 'requests', `batch-${String(batch).padStart(3, '0')}.json`);
mkdirSync(join(REPO_ROOT, 'data', 'images', 'requests'), { recursive: true });
const queueDir = join(REPO_ROOT, 'inbox', 'queue', `batch-${String(batch).padStart(3, '0')}`);
mkdirSync(queueDir, { recursive: true });

const requests = [];
let seq = 1;
for (const r of results) {
  r.variants.forEach((v, vi) => {
    const nnn = vi + 1;
    const request_id = `p_${String((batch - 1) * 40 + seq++).padStart(4, '0')}`;
    const stem = imageId({ category: r.category, subject: r.subject, descriptor: v.descriptor, nnn });
    const prompt = buildPrompt(v);
    requests.push({ request_id, batch, category: r.category, subject: r.subject, nnn, descriptor: v.descriptor, target_stem: stem, subject_description: v.subject_description, composition: v.composition, light: v.light, prompt });
    writeFileSync(join(queueDir, `${request_id}.txt`), prompt + '\n');
  });
}
writeFileSync(manifestPath, JSON.stringify({ batch, created_at: new Date().toISOString(), planner_model: PLANNER_MODEL, requests }, null, 2));
console.log(`Wrote ${requests.length} requests -> ${manifestPath}`);
console.log(`Prompts -> ${queueDir}`);
