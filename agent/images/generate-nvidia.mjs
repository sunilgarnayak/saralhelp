#!/usr/bin/env node
// SaralHelp catalogue image generator — NVIDIA flux-3-image-klein (AGENTS.md §9: use NVIDIA, not Gemini/Arena).
// usage: node agent/images/generate-nvidia.mjs <batchNumber> [requestIdCsv]
// Reads data/images/requests/batch-NNN.json; writes JPEGs to inbox/images/<category>/<subject>/<request_id>.jpg.
// One worker per key: dedicated NVIDIA_IMAGE_KEY_1..2 first (else NVIDIA_KEY_1..6), via imageKeys() in nvidia-flux.mjs; skips requests already present in inbox/images or inbox/done.
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { REPO_ROOT, loadEnv } from '../lib/env.mjs';
import { imageKeys } from './nvidia-flux.mjs';

loadEnv();
const ENDPOINT = 'https://ai.api.nvidia.com/v1/genai/black-forest-labs/flux-3-image-klein';
export const GEN_MODEL = 'flux-3-image-klein (NVIDIA)';
// 1280x720 = 16:9, the size documented working in AGENTS.md §9 (1376x768 and 1344x768 came back pillarboxed).
const W = 1280, H = 720;
const INBOX = join(REPO_ROOT, 'inbox');
const TIMEOUT_MS = 120000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const [batchArg, filterCsv] = process.argv.slice(2);
if (!batchArg) { console.error('usage: node agent/images/generate-nvidia.mjs <batchNumber> [requestIdCsv]'); process.exit(2); }
const batch = String(batchArg).padStart(3, '0');
const manifestPath = join(REPO_ROOT, 'data', 'images', 'requests', `batch-${batch}.json`);
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const filter = filterCsv ? new Set(filterCsv.split(',')) : null;
const hasInbox = (r) => ['.jpg', '.jpeg', '.png', '.webp'].some((e) => existsSync(join(INBOX, 'images', r.category, r.subject, r.request_id + e)));
const catPath = join(REPO_ROOT, 'data', 'images', 'catalogue.json');
const accepted = new Set((existsSync(catPath) ? JSON.parse(readFileSync(catPath, 'utf8')).images : []).map((i) => i.generator_prompt_id).filter(Boolean));
const pending = manifest.requests.filter((r) => (!filter || filter.has(r.request_id)) && !hasInbox(r) && !accepted.has(r.request_id));
const keys = imageKeys().map((k) => k.key);
if (!keys.length) { console.error('no NVIDIA keys in .env (NVIDIA_IMAGE_KEY_1..2 or NVIDIA_KEY_1..6)'); process.exit(2); }
console.log(`batch ${batch}: total=${manifest.requests.length} pending=${pending.length} model=${GEN_MODEL} size=${W}x${H}`);

// flux occasionally returns white pillarbox bars; those images are unusable and get retried.
// A bar is a run of edge columns/rows that are near-pure white for their whole length (bright sky is not that uniform).
async function hasLetterbox(buf) {
  const { data, info } = await sharp(buf).greyscale().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const colWhite = (x) => { for (let y = 0; y < h; y += 2) if (data[y * w + x] < 246) return false; return true; };
  const rowWhite = (y) => { for (let x = 0; x < w; x += 2) if (data[y * w + x] < 246) return false; return true; };
  let l = 0; while (l < w - 1 && colWhite(l)) l++;
  let r = w - 1; while (r > 0 && colWhite(r)) r--;
  let t = 0; while (t < h - 1 && rowWhite(t)) t++;
  let b = h - 1; while (b > 0 && rowWhite(b)) b--;
  return r - l + 1 < w * 0.94 || b - t + 1 < h * 0.94;
}

async function gen(job, keyIdx) {
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    const key = keys[(keyIdx + attempt) % keys.length];
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: job.prompt, width: W, height: H }),
        signal: ctl.signal,
      });
      const text = await res.text();
      if (!res.ok) {
        lastErr = new Error(`HTTP ${res.status} ${text.slice(0, 200).replaceAll(key, '<KEY>')}`);
        if (res.status === 429 || res.status >= 500) { await sleep(2000 * (attempt + 1)); continue; }
        throw lastErr;
      }
      const art = JSON.parse(text).artifacts?.[0];
      if (art?.finishReason && /CONTENT_FILTERED/i.test(art.finishReason)) throw new Error('content filtered');
      if (!art?.base64) throw new Error('no image in response: ' + text.slice(0, 160));
      const buf = Buffer.from(art.base64, 'base64');
      if (buf[0] !== 0xff || buf[1] !== 0xd8) throw new Error('response is not JPEG');
      if (await hasLetterbox(buf)) { lastErr = new Error('white pillarbox bars in output'); await sleep(800); continue; }
      const dir = join(INBOX, 'images', job.category, job.subject);
      mkdirSync(dir, { recursive: true });
      const out = join(dir, job.request_id + '.jpg');
      writeFileSync(out, buf);
      return { out, bytes: buf.length };
    } catch (e) {
      lastErr = e.name === 'AbortError' ? new Error(`timeout after ${TIMEOUT_MS}ms`) : e;
      if (String(e.message).includes('content filtered') || /HTTP 4(?!29)/.test(String(e.message))) break;
      await sleep(1500 * (attempt + 1));
    } finally { clearTimeout(timer); }
  }
  throw lastErr;
}

let idx = 0; const failures = [];
async function worker(w) {
  while (idx < pending.length) {
    const job = pending[idx++];
    try {
      const { out, bytes } = await gen(job, w);
      job.generator = GEN_MODEL;
      console.log(`OK ${job.request_id} ${job.category}/${job.subject} ${bytes}b -> ${out.slice(REPO_ROOT.length + 1)}`);
    } catch (e) {
      failures.push(job.request_id);
      console.log(`FAIL ${job.request_id} ${job.category}/${job.subject}: ${String(e.message).slice(0, 160)}`);
    }
  }
}
await Promise.all(Array.from({ length: Math.min(keys.length, pending.length) }, (_, i) => worker(i)));
if (pending.some((r) => r.generator === GEN_MODEL)) writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
console.log(`batch ${batch}: done=${pending.length - failures.length} failed=${failures.length}${failures.length ? ' (' + failures.join(',') + ')' : ''}`);
process.exit(failures.length ? 1 : 0);
