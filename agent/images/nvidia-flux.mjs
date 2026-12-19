// On-demand NVIDIA FLUX image generation — Blueprint v2 §3, §13.7 Stage 3b.
// Rotates the full key pool (NVIDIA_IMAGE_KEY_* first, then every NVIDIA_KEY_*),
// persists only cooldown timestamps (never key values),
// and fails soft so the caller can fall back to a typographic header.
// shortcut: flux-3-image-klein began returning CONTENT_FILTERED for all prompts
// (Dec 2026); free-collection (Wikimedia Commons) is now the primary image path.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { REPO_ROOT, loadEnv } from '../lib/env.mjs';

export const FLUX_ENDPOINT = 'https://ai.api.nvidia.com/v1/genai/black-forest-labs/flux-3-image-klein';
export const FLUX_MODEL = 'flux-3-image-klein (NVIDIA)';
export const FLUX_WIDTH = 1280;
export const FLUX_HEIGHT = 720;
const MAX_PROMPT = 2000;
const BACKOFF_BASE = [2000, 4000, 8000, 16000]; // ms, attempt 1..4+ (cap at 16s)
const TIMEOUT_MS = 120000;
export const KEY_STATE_PATH = join(REPO_ROOT, 'state', 'nvidia-image-keys.json');

export function validateFluxRequest({ prompt, width = FLUX_WIDTH, height = FLUX_HEIGHT }) {
  if (typeof prompt !== 'string' || !prompt.trim()) return { ok: false, reason: 'empty_prompt' };
  if (prompt.length > MAX_PROMPT) return { ok: false, reason: 'prompt_too_long' };
  for (const [name, v] of [['width', width], ['height', height]]) {
    if (!Number.isInteger(v) || v < 512 || v > 1568 || v % 16 !== 0) return { ok: false, reason: `invalid_${name}` };
  }
  if (width * height > 1062400) return { ok: false, reason: 'area_too_large' };
  return { ok: true };
}

export function imageKeys() {
  loadEnv();
  const pick = (prefix) => Object.keys(process.env)
    .filter((k) => new RegExp(`^${prefix}_\\d+$`).test(k))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map((k) => process.env[k]).filter(Boolean);
  const pool = [];
  for (const key of [...pick('NVIDIA_IMAGE_KEY'), ...pick('NVIDIA_KEY')]) {
    if (!pool.includes(key)) pool.push(key);
  }
  return pool.map((key, i) => ({ n: i + 1, key }));
}

function loadKeyState(path) {
  try {
    if (existsSync(path)) {
      const s = JSON.parse(readFileSync(path, 'utf8'));
      return { updated_at: s.updated_at || null, next: Number.isInteger(s.next) && s.next >= 1 && s.next <= 64 ? s.next : 1, keys: s.keys || {}, filtered_until: typeof s.filtered_until === 'string' ? s.filtered_until : null };
    }
  } catch {}
  return { updated_at: null, next: 1, keys: {}, filtered_until: null };
}

function saveKeyState(state, path) {
  // Schema stores ONLY cooldown timestamps + round-robin pointer, never API key values.
  const clean = { updated_at: new Date().toISOString(), next: state.next, keys: {} };
  if (state.filtered_until) clean.filtered_until = state.filtered_until;
  for (const [n, st] of Object.entries(state.keys || {})) {
    if (st && typeof st.cooldown_until === 'string') clean.keys[n] = { cooldown_until: st.cooldown_until };
  }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(clean, null, 2) + '\n');
}

function retryAfterMs(header, nowMs) {
  if (!header) return undefined;
  const s = String(header).trim();
  if (/^\d+$/.test(s)) return Math.max(0, Number(s) * 1000);
  const t = Date.parse(s);
  if (!Number.isNaN(t)) return Math.max(0, t - nowMs);
  return undefined;
}

function exponentialBackoffMs(attempt, rng) {
  const base = BACKOFF_BASE[Math.min(attempt - 1, BACKOFF_BASE.length - 1)];
  return Math.round(base * (0.75 + rng() * 0.5)); // ±25% jitter
}

function redact(text, key) {
  return key ? String(text || '').replaceAll(key, '<KEY>') : String(text || '');
}

/**
 * Generate one JPEG via NVIDIA FLUX with key rotation + cooldowns.
 * Never throws for provider failures: returns {ok:false, reason} so publish can use a typographic header.
 */
export async function generateFluxImage(opts = {}) {
  const {
    prompt,
    width = FLUX_WIDTH,
    height = FLUX_HEIGHT,
    fetchImpl = globalThis.fetch,
    now = () => Date.now(),
    rng = Math.random,
    statePath = KEY_STATE_PATH,
    timeoutMs = TIMEOUT_MS,
  } = opts;
  const v = validateFluxRequest({ prompt, width, height });
  if (!v.ok) return v;

  const keys = opts.keys || imageKeys();
  if (!keys.length) return { ok: false, reason: 'no_nvidia_keys' };
  const byNum = new Map(keys.map((k) => [k.n, k]));
  const state = loadKeyState(statePath);
  // Endpoint-wide filter cooldown: when klein returns CONTENT_FILTERED it does so for every
  // key/prompt (upstream condition). Skip generation entirely for 10 minutes so runs fall
  // through to the free-collection fallback immediately instead of burning calls per article.
  if (state.filtered_until && Date.parse(state.filtered_until) > now()) {
    return { ok: false, reason: 'content_filtered_cooldown', attempts: 0 };
  }
  const disabledThisRun = new Set();
  let attempts = 0;
  let lastReason = 'all_keys_cooling';

  while (attempts < keys.length) {
    const nowMs = now();
    let chosen = null;
    for (let off = 0; off < keys.length; off++) {
      const n = ((state.next - 1 + off) % keys.length) + 1;
      const k = byNum.get(n);
      if (!k || disabledThisRun.has(n)) continue;
      const cd = state.keys[String(n)]?.cooldown_until;
      if (cd && Date.parse(cd) > nowMs) continue;
      chosen = k;
      break;
    }
    if (!chosen) break;

    state.next = (chosen.n % keys.length) + 1;
    attempts++;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const res = await fetchImpl(FLUX_ENDPOINT, {
        method: 'POST',
        headers: { authorization: `Bearer ${chosen.key}`, accept: 'application/json', 'content-type': 'application/json' },
        body: JSON.stringify({ prompt, width, height }),
        signal: ctl.signal,
      });
      const text = await res.text();
      if (res.ok) {
        let data;
        try { data = JSON.parse(text); } catch { return { ok: false, reason: 'invalid_json' }; }
        const art = data.artifacts?.[0];
        if (art?.finishReason && /CONTENT_FILTERED/i.test(art.finishReason)) {
          state.filtered_until = new Date(nowMs + 10 * 60 * 1000).toISOString();
          saveKeyState(state, statePath);
          return { ok: false, reason: 'content_filtered' };
        }
        if (!art?.base64) return { ok: false, reason: 'no_image_in_response' };
        const buffer = Buffer.from(art.base64, 'base64');
        if (buffer[0] !== 0xff || buffer[1] !== 0xd8) return { ok: false, reason: 'not_jpeg' };
        // Since 2026-12-20 the endpoint sometimes answers 200 with a ~3.7KB near-blank frame
        // and an empty finishReason; a real 1280x720 photograph is never this small.
        if (buffer.length < 20000) return { ok: false, reason: 'placeholder_blank_frame' };
        saveKeyState(state, statePath);
        return { ok: true, buffer, keyIndex: chosen.n, model: FLUX_MODEL, attempts };
      }
      if (res.status === 429 || res.status >= 500) {
        const wait = retryAfterMs(res.headers?.get?.('retry-after'), nowMs) ?? exponentialBackoffMs(attempts, rng);
        state.keys[String(chosen.n)] = { cooldown_until: new Date(nowMs + wait).toISOString() };
        saveKeyState(state, statePath);
        lastReason = res.status === 429 ? 'rate_limited' : 'provider_error';
        continue;
      }
      if (res.status === 401 || res.status === 403) {
        disabledThisRun.add(chosen.n);
        lastReason = 'auth_failed';
        continue;
      }
      return { ok: false, reason: `http_${res.status}:${redact(text.slice(0, 120), chosen.key)}` };
    } catch (e) {
      // Timeout/network: back off this key and move on, same as 5xx.
      const wait = exponentialBackoffMs(attempts, rng);
      state.keys[String(chosen.n)] = { cooldown_until: new Date(nowMs + wait).toISOString() };
      saveKeyState(state, statePath);
      lastReason = e?.name === 'AbortError' ? 'timeout' : 'network_error';
    } finally {
      clearTimeout(timer);
    }
  }
  saveKeyState(state, statePath);
  return { ok: false, reason: lastReason, attempts };
}
