// Cloudflare Workers AI image generation — provider #2 after NVIDIA FLUX.
// Env vars (names only): CF_AI_TOKEN (required — Workers AI "Edit" permission; never logged),
// CF_ACCOUNT_ID (optional — falls back to the account constant below).
// Free-tier model choice: @cf/black-forest-labs/flux-1-schnell (steps default 4, max 8);
// fallback @cf/stabilityai/stable-diffusion-xl-base-1.0 when schnell is unavailable.
// Workers AI returns square frames, so a rejected non-square request retries at 1024x1024
// and is centre-cropped with sharp to the requested 16:9.
// Prompts MUST keep the editorial rules buildNewsHeroPrompt (news-hero.mjs) enforces:
// 16:9 photojournalism, absolutely no text/lettering, no real-person or celebrity likenesses.
// Never throws: returns {ok:true, buffer, model, source} | {ok:false, reason} so callers fall through.
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { loadEnv } from '../lib/env.mjs';

loadEnv();

export const CF_SOURCE = 'cloudflare_workers_ai';
export const CF_ACCOUNT_ID_FALLBACK = 'fde6eb27daa44e08130ffebf31bee13a'; // account id, not a secret
export const CF_MODEL = '@cf/black-forest-labs/flux-1-schnell';
export const CF_FALLBACK_MODEL = '@cf/stabilityai/stable-diffusion-xl-base-1.0';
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
    if (!Number.isInteger(v) || v < 256 || v > 1024 || v % 8 !== 0) return { ok: false, reason: `invalid_${name}` };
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
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const body = { prompt, width, height };
    if (/flux/i.test(model)) body.steps = steps;
    const res = await fetchImpl(`https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(body),
      signal: ctl.signal,
    });
    const text = await res.text();
    if (!res.ok) return { ok: false, status: res.status, reason: `http_${res.status}:${redact(text.slice(0, 140), token)}` };
    let data;
    try { data = JSON.parse(text); } catch { return { ok: false, status: res.status, reason: 'invalid_json' }; }
    if (data?.success === false) return { ok: false, status: res.status, reason: `api_error:${redact(data?.errors?.[0]?.message || 'unknown', token)}` };
    const b64 = data?.result?.image;
    if (typeof b64 !== 'string' || !b64) return { ok: false, status: res.status, reason: 'no_image_in_response' };
    const buffer = Buffer.from(b64, 'base64');
    if (buffer.length < MIN_BUFFER) return { ok: false, status: res.status, reason: 'empty_image' };
    if (buffer[0] !== 0x89 || buffer.subarray(1, 4).toString('ascii') !== 'PNG') return { ok: false, status: res.status, reason: 'not_png' };
    return { ok: true, buffer };
  } catch (e) {
    return { ok: false, status: 0, reason: e?.name === 'AbortError' ? 'timeout' : 'network_error' };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Generate one PNG via Cloudflare Workers AI. Never throws for provider failures:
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
  const models = model ? [model] : [CF_MODEL, CF_FALLBACK_MODEL];
  let lastReason = 'provider_error';

  for (const m of models) {
    const first = await requestImage({ fetchImpl, accountId, token, model: m, prompt, width, height, steps: safeSteps, timeoutMs });
    if (first.ok) return { ok: true, buffer: first.buffer, model: m, source: CF_SOURCE };
    lastReason = first.reason;
    // Square-frame models: a rejected non-square request retries at 1024x1024 and is centre-cropped.
    if (width !== height && isDimensionRejection(first.status, first.reason)) {
      const sq = await requestImage({ fetchImpl, accountId, token, model: m, prompt, width: CF_SQUARE, height: CF_SQUARE, steps: safeSteps, timeoutMs });
      if (sq.ok) {
        const buffer = await sharp(sq.buffer).extract(cropBox(CF_SQUARE, CF_SQUARE, width, height)).resize(width, height).png().toBuffer();
        return { ok: true, buffer, model: m, source: CF_SOURCE };
      }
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
  assert(validateCfRequest({ prompt: 'x', width: 1024, height: 1024 }).ok, 'square accepted');

  // Crop math
  assert(JSON.stringify(cropBox(1024, 1024, 1024, 576)) === JSON.stringify({ left: 0, top: 224, width: 1024, height: 576 }), '16:9 centre crop box');
  assert(JSON.stringify(cropBox(1024, 1024, 576, 1024)) === JSON.stringify({ left: 224, top: 0, width: 576, height: 1024 }), 'portrait centre crop box');
  assert(JSON.stringify(cropBox(1024, 1024, 1024, 1024)) === JSON.stringify({ left: 0, top: 0, width: 1024, height: 1024 }), 'square needs no crop');

  const png = await sharp({ create: { width: 1024, height: 1024, channels: 3, background: '#445566' } }).png().toBuffer();
  const b64 = png.toString('base64');
  const jsonRes = (obj, status = 200) => ({ ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(obj), headers: { get: () => null } });

  // Envelope parse + base64 decode (square request: no retry)
  let calls = 0;
  const r1 = await generateCfImage({ prompt: 'scene', width: 1024, height: 1024, token: 'tok', fetchImpl: async () => { calls++; return jsonRes({ success: true, result: { image: b64 } }); } });
  assert(r1.ok && r1.source === CF_SOURCE && r1.model === CF_MODEL, 'square: ok + source + model');
  assert(r1.buffer.subarray(1, 4).toString('ascii') === 'PNG', 'base64 decoded to PNG');
  assert(calls === 1, 'square request is not retried');

  // Non-square rejection -> 1024x1024 fallback + centre crop to the requested 16:9
  calls = 0;
  const f2 = async (url, init) => {
    calls++;
    const body = JSON.parse(init.body);
    if (body.width !== body.height) return jsonRes({ success: false, errors: [{ message: 'unsupported width/height' }] }, 400);
    return jsonRes({ success: true, result: { image: b64 } });
  };
  const r2 = await generateCfImage({ prompt: 'scene', width: 1024, height: 576, token: 'tok', fetchImpl: f2 });
  assert(r2.ok, 'non-square falls back to the square frame');
  const meta = await sharp(r2.buffer).metadata();
  assert(meta.width === 1024 && meta.height === 576, 'cropped to the requested 16:9, got ' + meta.width + 'x' + meta.height);
  assert(calls === 2, 'exactly one square retry');

  // Model chain: schnell unavailable -> SDXL answers
  const f3 = async (url) => (/flux/i.test(url) ? jsonRes({ success: false, errors: [{ message: 'model not available' }] }, 404) : jsonRes({ success: true, result: { image: b64 } }));
  const r3 = await generateCfImage({ prompt: 'scene', width: 1024, height: 1024, token: 'tok', fetchImpl: f3 });
  assert(r3.ok && r3.model === CF_FALLBACK_MODEL, 'falls through to the fallback model');

  // Not-configured path: no token, no network touched
  const r4 = await generateCfImage({ prompt: 'scene', token: '', fetchImpl: () => { throw new Error('network must not be called'); } });
  assert(!r4.ok && r4.reason === 'cf_not_configured', 'missing token -> cf_not_configured');

  console.log('SELFTEST PASS: cf-image (validation, envelope parse, base64 decode, crop math, model chain, cf_not_configured)');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  if (args.includes('--self-test')) await selfTest();
  else if (args.includes('--json')) {
    const res = await generateCfImage(JSON.parse(args[args.indexOf('--json') + 1] || '{}'));
    console.log(JSON.stringify(res.ok ? { ok: true, model: res.model, source: res.source, bytes: res.buffer.length } : res, null, 2));
    process.exit(res.ok ? 0 : 1);
  } else {
    console.log('usage: node agent/images/cf-image.mjs --self-test | --json \'{"prompt":"..."}\'');
  }
}
