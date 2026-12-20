// NVIDIA NIM JSON model calls: loose JSON parsing + one repair retry + model fallback chain (Blueprint §3).
import { nimChat, nimEmbed, EMBED_MODEL } from './nvidia.mjs';
import { loadEnv } from './env.mjs';

loadEnv();

export function parseJsonLoose(text) {
  let t = String(text || '').trim();
  t = t.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try { return JSON.parse(t); } catch {}
  const starts = [t.indexOf('{'), t.indexOf('[')].filter((i) => i >= 0);
  if (!starts.length) throw new Error('model returned no JSON: ' + t.slice(0, 160));
  const start = Math.min(...starts);
  const open = t[start], close = open === '{' ? '}' : ']';
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < t.length; i++) {
    const c = t[i];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') { inStr = true; continue; }
    if (c === open) depth++;
    else if (c === close) { depth--; if (depth === 0) return JSON.parse(t.slice(start, i + 1)); }
  }
  throw new Error('model JSON truncated/unbalanced: ' + t.slice(0, 160));
}

export async function chatJson({ models, system, user, temperature = 0.2, max_tokens = 3500, timeoutMs = 90000, totalTimeoutMs, validate = null }) {
  const chain = (Array.isArray(models) ? models : [models]).filter(Boolean);
  const deadline = Date.now() + (totalTimeoutMs || timeoutMs * 2);
  let lastErr;
  for (const model of chain) {
    const remain = deadline - Date.now();
    if (remain < 500) break;
    let messages = [{ role: 'system', content: system }, { role: 'user', content: user }];
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        // Reasoning models burn max_tokens on hidden chain-of-thought (finish=length, no JSON).
        // JSON pipeline calls run with thinking disabled: content-only output, well inside timeouts.
        const text = await nimChat(model, messages, { temperature, max_tokens, timeoutMs: Math.max(1000, Math.min(timeoutMs, deadline - Date.now())), chat_template_kwargs: { thinking: false } });
        const json = parseJsonLoose(text);
        if (validate) { const v = validate(json); if (v !== true) throw new Error('schema: ' + v); }
        return { json, model, raw: text };
      } catch (e) {
        lastErr = e;
        // Provider-level failures (HTTP status, timeouts, upstream DEGRADED memos) will not
        // improve by re-asking the same model for JSON - fall to the next model in the chain
        // immediately. Only malformed-output errors deserve the one in-model retry with the
        // JSON nudge.
        if (/NIM .* -> \d{3}|timed out|DEGRADED upstream/i.test(String(e.message || e))) break;
        if (attempt === 0) {
          messages = [...messages, { role: 'assistant', content: '<<previous output>>' }, { role: 'user', content: `Return only valid JSON matching the requested schema. Previous error: ${String(e.message || e).slice(0, 300)}. No markdown fences or commentary.` }];
        }
      }
    }
  }
  throw lastErr || new Error('all models failed');
}

export async function embedText(text) {
  const res = await nimEmbed(EMBED_MODEL, text);
  return { model: res.model, dims: res.dims, vector: res.vectors[0] };
}

export function cosine(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length || !a.length) return 0;
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}
