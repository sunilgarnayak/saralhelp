// NVIDIA NIM client: rotating key pool (all NVIDIA_KEY_<n> in .env, any count).
// Secrets come from .env or process.env. Never logs key values.
//
// KEY ROLES (each key has defined work; all chat keys share one cooling-aware pool):
//   NVIDIA_KEY_1..6    — CI pool (set as GitHub Actions secrets; user pastes values, agent cannot).
//   NVIDIA_KEY_7..13   — local burst capacity (same pool locally; CI uses them once added).
//   NVIDIA_IMAGE_KEY_1..2 — image-generation primaries (agent/images/nvidia-flux.mjs; also
//                        chat-eligible there as last resort).
// MODEL ROLES: articles ultra -> super-vl -> nano-omni -> lightning -> laguna/inkling-2-small;
// triage/cards/micro lightning-first -> inkling-2-mini -> ...; embeds nemotron-3.5-embed-1b/8b.
// Partner-org models (thinkingmachines/poolside) run on the SAME key pool (models.yaml 2026-12-20). A key that answers 429 cools down for
// its Retry-After (default 30s) and is skipped until then, so runs never stall on a cap.
import { loadEnv } from './env.mjs';

export const NIM_BASE = process.env.NIM_BASE_URL || 'https://integrate.api.nvidia.com/v1';
export const VL_MODEL = 'nvidia/nemotron-3.5-super-vl-120b-a12b';
export const EMBED_MODEL = 'nvidia/nemotron-3.5-embed-1b';
export const LIGHTNING_MODEL = 'nvidia/nemotron-3.5-lightning-30b-a3b';
export const ULTRA_MODEL = 'nvidia/nemotron-3-ultra-550b-a55b';
export const SAFETY_MODEL = 'nvidia/llama-3.1-nemotron-safety-guard-8b-v3';

let rr = 0;
// Per-key 429 cooldowns (in-memory, per process): a capped key is skipped until its
// Retry-After (or a 30s default) expires. Long generation runs therefore spread across
// the whole pool instead of burning retries on one rate-limited key.
const coolingUntil = new Map();
// A key 403'd by >=3 distinct models is a dead account (entitlement lost), not a
// model-specific gap - disable it for the process so rotation stops wasting attempts.
const forbiddenModels = new Map();
const DEFAULT_COOLDOWN_MS = 30000;
// Models NIM reports as DEGRADED are down for every key; memoise with a TTL and skip
// instantly so per-item loops do not re-probe a dead deployment hundreds of times.
// TTL (not process-lifetime): NIM sometimes returns 400 DEGRADED transiently per
// backend instance - a hard memo once killed an entire run even though the primary
// model was healthy again seconds later.
const DEGRADED_TTL_MS = 10 * 60 * 1000;
const degradedModels = new Map();

function pickKeys(keys) {
  const now = Date.now();
  for (const [k, until] of coolingUntil) if (until <= now) coolingUntil.delete(k);
  const fresh = keys.filter((k) => !coolingUntil.has(k));
  if (fresh.length) return fresh;
  // Everything is cooling: use the key that frees up first rather than failing the task.
  return [...keys].sort((a, b) => (coolingUntil.get(a) ?? 0) - (coolingUntil.get(b) ?? 0)).slice(0, 1);
}

function coolKey(key, res) {
  const ra = Number(res?.headers?.get?.('retry-after'));
  const ms = Number.isFinite(ra) && ra >= 0 ? ra * 1000 : DEFAULT_COOLDOWN_MS;
  coolingUntil.set(key, Date.now() + Math.min(ms, 300000));
}

function noteForbidden(key, model, keys) {
  const models = forbiddenModels.get(key) || new Set();
  models.add(model);
  forbiddenModels.set(key, models);
  if (models.size >= Math.min(3, keys.length)) coolingUntil.set(key, Date.now() + 6 * 3600 * 1000);
}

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
  const model = body?.model || '';
  if (model && (degradedModels.get(model) || 0) > Date.now()) throw new Error(`NIM ${model} is DEGRADED upstream (skipping; memoised for ${DEGRADED_TTL_MS / 60000}min)`);
  let lastErr;
  // Rotate across the whole pool: some keys lack entitlement for some models (fast 403),
  // so auth failures must fall through to the next key instead of aborting the task.
  // Wall-clock budget: one slow/hung key must not multiply the timeout by the pool size.
  const maxAttempts = Math.min(keys.length, 6);
  const deadline = Date.now() + timeoutMs;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const remain = deadline - Date.now();
    if (remain < 250) { lastErr = lastErr || new Error(`NIM ${path} timed out after ${timeoutMs}ms`); break; }
    const pool = pickKeys(keys);
    const key = pool[rr++ % pool.length];
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), remain);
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
      if (r.status === 429) coolKey(key, r);
      if (r.status === 401 || r.status === 403) { noteForbidden(key, model, keys); continue; }
      if (r.status === 429 || r.status >= 500) continue;
      if (r.status === 400 && /DEGRADED/i.test(text)) {
        // Model-wide upstream outage: one probe is enough, keys cannot fix it. Memoise with a
        // TTL so the rest of the run falls to the next model in the chain without re-probing,
        // but a later run (or batch retry past the TTL) re-probes in case the outage was
        // transient - NIM serves this 400 per degraded backend instance, not per model lifetime.
        degradedModels.set(model, Date.now() + DEGRADED_TTL_MS);
        throw lastErr;
      }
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
