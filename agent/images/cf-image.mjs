// Cloudflare Workers AI image generation — provider #2 after NVIDIA FLUX.
// Env vars (names only): CF_AI_TOKEN (required — Workers AI "Edit" permission; never logged),
// CF_ACCOUNT_ID (optional — falls back to the account constant below).
// Free-tier models (2026-12-20 research: .ai/research/cf-workers-ai-image-spec.md):
//   primary  @cf/black-forest-labs/flux-2-klein-4b — multipart body, NATIVE 16:9 (256-1920),
//            ~60-80 neurons/image (~130 images/day on the 10k neuron free tier).
//   fallback @cf/black-forest-labs/flux-1-schnell — live schema is STRICTLY {prompt, steps}
//            (square 1024x1024 only); we request square and centre-crop to 16:9 with sharp.
// SDXL / sdxl-lightning / dreamshaper / sd-xl-refiner are DEAD (deprecated 2026-11-20, 410
// Gone) — never code against them.
// Output encoding varies by model: sniff JPEG/PNG magic bytes, don't assume.
// Prompts MUST keep the editorial rules buildNewsHeroPrompt (news-hero.mjs) enforces:
// 16:9 photojournalism, absolutely no text/lettering, no real-person or celebrity likenesses.
// Never throws: returns {ok:true, buffer, model, source} | {ok:false, reason} so callers fall through.
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { loadEnv } from '../lib/env.mjs';

loadEnv();

export const CF_SOURCE = 'cloudflare_workers_ai';
export const CF_ACCOUNT_ID_FALLBACK = 'fde6eb27daa44e08130ffebf31bee13a'; // account id, not a secret
export const CF_MODEL = '@cf/black-forest-labs/flux-2-klein-4b';
export const CF_FALLBACK_MODEL = '@cf/black-forest-labs/flux-1-schnell';
export const CF_MODELS = {
  [CF_MODEL]: { multipart: true, native16x9: true },
  [CF_FALLBACK_MODEL]: { multipart: false, native16x9: false },
};
export const CF_DEFAULT_STEPS = 4;
export const CF_MAX_STEPS = 8;
const CF_SQUARE = 1024;
const MAX_PROMPT = 2000;
const MIN_BUFFER = 2000; // a real photograph is never this small; guards an empty envelope
const TIMEOUT_MS = 60000;

export function validateCfRequest({ prompt, width = 1024, height = 576 }) {
  if (typeof prompt !== 'string' || !prompt.trim()) return { ok: false, reason: 'empty_prompt' };
  if (prompt.length > MAX_PROMPT) return { ok: false, reason: 'prompt_too_long' };
  for (const [name, v] of [['width', width], ['height', height]]) {
    // klein-4b API range is 256-1920 (research spec 2026-12-20); 1048576 area cap keeps free-tier neuron burn sane.
    if (!Number.isInteger(v) || v < 256 || v > 1920 || v % 8 !== 0) return { ok: false, reason: `invalid_${name}` };
  }
  if (width * height > 1048576) return { ok: false, reason: 'area_too_large' };
  return { ok: true };
}

// Largest centre crop of srcW x srcH matching wantW:wantH, then it is resized to the exact request.
export function cropBox(srcW, srcH, wantW, wantH) {
  const target = wantW / wantH;
  let width = srcW;
  let height = srcH;
  if (srcW / srcH > target) width = Math.min(srcW, Math.round(srcH * target));
  else height = Math.min(srcH, Math.round(srcW / target));
  return { left: Math.floor((srcW - width) / 2), top: Math.floor((srcH - height) / 2), width, height };
}

function isDimensionRejection(status, text) {
  return (status === 400 || status === 422) && /dimension|width|height|size|aspect|square|unsupported/i.test(String(text || ''));
}

function redact(text, token) {
  return token ? String(text || '').replaceAll(token, '<TOKEN>') : String(text || '');
}

async function requestImage({ fetchImpl, accountId, token, model, prompt, width, height, steps, timeoutMs }) {
  const spec = CF_MODELS[model] || CF_MODELS[CF_MODEL];
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    let init;
    if (spec.multipart) {
      // FLUX.2 family: multipart/form-data even for prompt-only calls (input_image_0..3 slot in later for img2img).
      const form = new FormData();
      form.append('prompt', prompt);
      form.append('width', String(width));
      form.append('height', String(height));
      form.append('steps', String(steps));
      init = { method: 'POST', headers: { authorization: `Bearer ${token}`, accept: 'application/json' }, body: form, signal: ctl.signal };
    } else {
      // flux-1-schnell live schema is strictly {prompt, steps}: square 1024x1024 only.
      init = { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ prompt, steps }), signal: ctl.signal };
    }
    const res = await fetchImpl(`https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`, init);
    const text = await res.text();
    if (!res.ok) return { ok: false, status: res.status, reason: `http_${res.status}:${redact(text.slice(0, 140), token)}` };
    let data;
    try { data = JSON.parse(text); } catch { return { ok: false, status: res.status, reason: 'invalid_json' }; }
    if (data?.success === false) return { ok: false, status: res.status, reason: `api_error:${redact(data?.errors?.[0]?.message || 'unknown', token)}` };
    const b64 = data?.result?.image;
    if (typeof b64 !== 'string' || !b64) return { ok: false, status: res.status, reason: 'no_image_in_response' };
    const buffer = Buffer.from(b64, 'base64');
    if (buffer.length < MIN_BUFFER) return { ok: false, status: res.status, reason: 'empty_image' };
    const isPng = buffer[0] === 0x89 && buffer.subarray(1, 4).toString('ascii') === 'PNG';
    const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8;
    if (!isPng && !isJpeg) return { ok: false, status: res.status, reason: 'unknown_image_format' };
    return { ok: true, buffer };
  } catch (e) {
    return { ok: false, status: 0, reason: e?.name === 'AbortError' ? 'timeout' : 'network_error' };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Generate one image via Cloudflare Workers AI. Never throws for provider failures:
 * returns {ok:false, reason} so the caller can fall through to the next provider.
 */
export async function generateCfImage(opts = {}) {
  const {
    prompt,
    width = 1024,
    height = 576,
    model,
    steps = CF_DEFAULT_STEPS,
    token = process.env.CF_AI_TOKEN,
    accountId = process.env.CF_ACCOUNT_ID || CF_ACCOUNT_ID_FALLBACK,
    fetchImpl = globalThis.fetch,
    timeoutMs = TIMEOUT_MS,
  } = opts;
  const v = validateCfRequest({ prompt, width, height });
  if (!v.ok) return v;
  if (!token) return { ok: false, reason: 'cf_not_configured' };

  const safeSteps = Math.min(CF_MAX_STEPS, Math.max(1, Number.isInteger(steps) ? steps : CF_DEFAULT_STEPS));
  const models = model ? [model] : Object.keys(CF_MODELS);
  const cropAndReturn = async (buffer, m) => {
    const out = await sharp(buffer).extract(cropBox(CF_SQUARE, CF_SQUARE, width, height)).resize(width, height).png().toBuffer();
    return { ok: true, buffer: out, model: m, source: CF_SOURCE };
  };
  let lastReason = 'provider_error';

  for (const m of models) {
    const spec = CF_MODELS[m] || { multipart: true, native16x9: true };
    const wantSquare = !spec.native16x9 && width !== height;
    const first = await requestImage({ fetchImpl, accountId, token, model: m, prompt, width: wantSquare ? CF_SQUARE : width, height: wantSquare ? CF_SQUARE : height, steps: safeSteps, timeoutMs });
    if (first.ok) {
      if (!wantSquare) return { ok: true, buffer: first.buffer, model: m, source: CF_SOURCE };
      return await cropAndReturn(first.buffer, m);
    }
    lastReason = first.reason;
    // A native-16:9 model that still rejects the dimensions: square retry, centre-crop.
    if (width !== height && isDimensionRejection(first.status, first.reason)) {
      const sq = await requestImage({ fetchImpl, accountId, token, model: m, prompt, width: CF_SQUARE, height: CF_SQUARE, steps: safeSteps, timeoutMs });
      if (sq.ok) return await cropAndReturn(sq.buffer, m);
      lastReason = sq.reason;
    }
  }
  return { ok: false, reason: lastReason };
}

// ---------- self-test (no network; mocked fetch) ----------
async function selfTest() {
  const assert = (cond, msg) => { if (!cond) throw new Error('SELFTEST FAIL: ' + msg); };

  // Validation
  assert(validateCfRequest({ prompt: '' }).reason === 'empty_prompt', 'empty prompt rejected');
  assert(validateCfRequest({ prompt: 'x'.repeat(2001) }).reason === 'prompt_too_long', 'long prompt rejected');
  assert(validateCfRequest({ prompt: 'x', width: 1004, height: 576 }).reason === 'invalid_width', 'non-multiple-of-8 rejected');
  assert(validateCfRequest({ prompt: 'x', width: 240, height: 576 }).reason === 'invalid_width', 'too-small dim rejected');
  assert(validateCfRequest({ prompt: 'x', width: 1280, height: 720 }).ok, 'hero-standard 1280x720 accepted (1920 API cap, not 1024)');
  assert(validateCfRequest({ prompt: 'x', width: 1928, height: 576 }).reason === 'invalid_width', 'over-1920 rejected');
  assert(validateCfRequest({ prompt: 'x', width: 1024, height: 1024 }).ok, 'square accepted');

  // Crop math
  assert(JSON.stringify(cropBox(1024, 1024, 1024, 576)) === JSON.stringify({ left: 0, top: 224, width: 1024, height: 576 }), '16:9 centre crop box');
  assert(JSON.stringify(cropBox(1024, 1024, 576, 1024)) === JSON.stringify({ left: 224, top: 0, width: 576, height: 1024 }), 'portrait centre crop box');
  assert(JSON.stringify(cropBox(1024, 1024, 1024, 1024)) === JSON.stringify({ left: 0, top: 0, width: 1024, height: 1024 }), 'square needs no crop');

  const png16x9 = await sharp({ create: { width: 1024, height: 576, channels: 3, background: '#445566' } }).png().toBuffer();
  const pngSq = await sharp({ create: { width: 1024, height: 1024, channels: 3, background: '#445566' } }).png().toBuffer();
  const b169 = png16x9.toString('base64');
  const bSq = pngSq.toString('base64');
  const jsonRes = (obj, status = 200) => ({ ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(obj), headers: { get: () => null } });

  // Primary model (multipart): native 1024x576 passes straight through, no crop
  let calls = 0;
  const f1 = async (url, init) => {
    calls++;
    const form = init.body;
    if (form.get('width') !== '1024' || form.get('height') !== '576') return jsonRes({ success: false, errors: [{ message: 'bad dims' }] }, 400);
    return jsonRes({ success: true, result: { image: b169, usage: { neurons: 70 } } });
  };
  const r1 = await generateCfImage({ prompt: 'scene', width: 1024, height: 576, token: 'tok', fetchImpl: f1 });
  assert(r1.ok && r1.source === CF_SOURCE && r1.model === CF_MODEL, 'klein native 16:9: ok + source + model');
  const m1 = await sharp(r1.buffer).metadata();
  assert(m1.width === 1024 && m1.height === 576, 'native request is not cropped');
  assert(calls === 1, 'single request, no retries');

  // Fallback model (schnell, JSON square-only): primary 500s, schnell returns square -> cropped to 16:9
  calls = 0;
  const f2 = async (url, init) => {
    calls++;
    if (String(url).includes('klein')) return jsonRes({ success: false, errors: [{ message: 'overloaded' }] }, 500);
    const body = JSON.parse(init.body);
    if (typeof body.prompt !== 'string' || !('steps' in body) || !(!('width' in body) && !('height' in body))) return jsonRes({ success: false, errors: [{ message: 'schema' }] }, 400);
    return jsonRes({ success: true, result: { image: bSq } });
  };
  const r2 = await generateCfImage({ prompt: 'scene', width: 1024, height: 576, token: 'tok', fetchImpl: f2 });
  assert(r2.ok && r2.model === CF_FALLBACK_MODEL, 'falls through to schnell');
  const m2 = await sharp(r2.buffer).metadata();
  assert(m2.width === 1024 && m2.height === 576, 'square frame centre-cropped to the requested 16:9, got ' + m2.width + 'x' + m2.height);

  // Dimension rejection on the native model: square retry + crop
  calls = 0;
  const f3 = async (url, init) => {
    calls++;
    const form = init.body;
    if (form.get('width') !== form.get('height')) return jsonRes({ success: false, errors: [{ message: 'unsupported width/height for this model' }] }, 422);
    return jsonRes({ success: true, result: { image: bSq } });
  };
  const r3 = await generateCfImage({ prompt: 'scene', width: 1024, height: 576, token: 'tok', fetchImpl: f3 });
  assert(r3.ok && calls === 2, 'dimension rejection retries square then crops');
  const m3 = await sharp(r3.buffer).metadata();
  assert(m3.width === 1024 && m3.height === 576, 'retried square cropped to 16:9');

  // JPEG frames are accepted too (magic-byte sniff, not assumed PNG)
  const jpg = await sharp(pngSq).jpeg().toBuffer();
  const r4 = await generateCfImage({ prompt: 'scene', width: 1024, height: 1024, token: 'tok', fetchImpl: async () => jsonRes({ success: true, result: { image: jpg.toString('base64') } }) });
  assert(r4.ok, 'jpeg output accepted');

  // Not configured
  const r5 = await generateCfImage({ prompt: 'scene', token: '' });
  assert(!r5.ok && r5.reason === 'cf_not_configured', 'missing token -> cf_not_configured');

  console.log('SELFTEST PASS: cf-image (validation, crop math, klein multipart, schnell square fallback, dimension-retry, jpeg sniff, not-configured)');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes('--self-test')) await selfTest();
}
