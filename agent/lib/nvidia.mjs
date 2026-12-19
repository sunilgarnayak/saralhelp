// NVIDIA NIM client: rotating key pool (all NVIDIA_KEY_<n> in .env, any count).
// Secrets come from .env or process.env. Never logs key values.
import { loadEnv } from './env.mjs';

export const NIM_BASE = process.env.NIM_BASE_URL || 'https://integrate.api.nvidia.com/v1';
export const VL_MODEL = 'nvidia/nemotron-3.5-super-vl-120b-a12b';
export const EMBED_MODEL = 'nvidia/nemotron-3.5-embed-1b';
export const LIGHTNING_MODEL = 'nvidia/nemotron-3.5-lightning-30b-a3b';
export const ULTRA_MODEL = 'nvidia/nemotron-3-ultra-550b-a55b';
export const SAFETY_MODEL = 'nvidia/llama-3.1-nemotron-safety-guard-8b-v3';

let rr = 0;

export function nimKeys() {
  loadEnv();
  return Object.keys(process.env)
    .filter((k) => /^NVIDIA_KEY_\d+$/.test(k))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map((k) => process.env[k])
    .filter(Boolean);
}

async function call(path, body, { timeoutMs = 90000, keys = nimKeys() } = {}) {
  if (!keys.length) throw new Error('No NVIDIA keys configured (NVIDIA_KEY_1..N)');
  let lastErr;
  // Rotate across the whole pool: some keys lack entitlement for some models (fast 403),
  // so auth failures must fall through to the next key instead of aborting the task.
  for (let attempt = 0; attempt < Math.min(keys.length, 4); attempt++) {
    const key = keys[rr++ % keys.length];
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const r = await fetch(`${NIM_BASE}${path}`, {
        method: 'POST',
        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(body),
        signal: ctl.signal,
      });
      const text = await r.text();
      if (r.ok) return JSON.parse(text);
      lastErr = new Error(`NIM ${path} -> ${r.status} ${text.slice(0, 300)}`);
      if (r.status === 401 || r.status === 403 || r.status === 429 || r.status >= 500 || (r.status === 400 && /DEGRADED/i.test(text))) continue;
      throw lastErr;
    } catch (e) {
      lastErr = e.name === 'AbortError' ? new Error(`NIM ${path} timed out after ${timeoutMs}ms`) : e;
      if (/ -> 4\d\d /.test(String(e.message)) && !/ -> (401|403|429) /.test(String(e.message))) throw e;
    } finally { clearTimeout(timer); }
  }
  throw lastErr;
}

export async function nimModels() {
  const r = await fetch(`${NIM_BASE}/models`, { headers: { authorization: `Bearer ${nimKeys()[rr++ % nimKeys().length]}`, accept: 'application/json' } });
  if (!r.ok) throw new Error(`NIM /models -> ${r.status}`);
  return (await r.json()).data.map((m) => m.id);
}

// Pre-flight check (Blueprint §3): confirm the models we need are still served.
export async function assertModels(needed = [VL_MODEL, EMBED_MODEL, LIGHTNING_MODEL]) {
  const ids = new Set(await nimModels());
  const missing = needed.filter((m) => !ids.has(m));
  if (missing.length) throw new Error('NIM model catalogue changed; missing: ' + missing.join(', '));
  return true;
}

export async function nimChat(model, messages, opts = {}) {
  const { temperature = 0.2, max_tokens = 1500, timeoutMs = 90000, ...extra } = opts;
  const j = await call('/chat/completions', { model, messages, temperature, max_tokens, ...extra }, { timeoutMs });
  const msg = j.choices?.[0]?.message;
  const content = msg?.content;
  if (!content || !String(content).trim()) throw new Error(`NIM ${model} returned no content (finish=${j.choices?.[0]?.finish_reason})`);
  return String(content);
}

export async function nimEmbed(model, input) {
  const j = await call('/embeddings', { model, input: Array.isArray(input) ? input : [input], input_type: 'passage', encoding_format: 'float' }, { timeoutMs: 30000 });
  const vectors = j.data.map((d) => d.embedding);
  return { model, dims: vectors[0]?.length ?? 0, vectors };
}
