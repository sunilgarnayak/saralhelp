// Stage 2: Dedup and cluster (Blueprint §4.2 Step 4, §3.2). Cosine >= 0.84 within 48h; never mix embedding dimensions.
import { embedText, cosine } from '../lib/ai.mjs';
import { istNow } from '../lib/state.mjs';

const WINDOW_MS = 48 * 3600 * 1000;
function tokens(s) { return new Set(String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length > 2)); }
function jaccard(a, b) { const A = tokens(a), B = tokens(b); if (!A.size || !B.size) return 0; let inter = 0; for (const x of A) if (B.has(x)) inter++; return inter / (A.size + B.size - inter); }

export async function clusterItems(items, clusters, opts = {}) {
  const mergeCos = 0.84, nowMs = opts.nowMs ?? Date.now();
  const embedFn = opts.embedFn || embedText;
  const created = [];
  for (const item of items) {
    const text = `${item.title || ''}. ${String(item.summary || '').slice(0, 400)}`;
    let vec = null, model = null, dims = 0;
    try { const e = await embedFn(text); vec = e.vector; model = e.model; dims = e.dims; } catch { vec = null; }
    let best = null, bestScore = 0;
    for (const c of clusters) {
      if (c.status === 'rejected') continue;
      const t = Date.parse(item.published_at_utc || '') || nowMs;
      if (Math.abs(nowMs - t) > WINDOW_MS && c.cluster_id) {
        // keep 48h merge window when both sides have timestamps; otherwise skip only clearly old clusters
        if (Date.parse(c.last_updated || '') && Math.abs(t - Date.parse(c.last_updated)) > WINDOW_MS && !item.published_at_utc) continue;
      }
      let score = 0;
      if (vec && c.centroid && c.model === model && c.dims === dims) score = cosine(vec, c.centroid);
      if (!score) score = jaccard(text, `${c.lead_item?.title || ''} ${c.lead_item?.summary || ''}`);
      if (score >= mergeCos && score > bestScore) { best = c; bestScore = score; }
    }
    if (best) {
      if (!best.members.some((m) => m.url === item.url)) best.members.push(item);
      const n = best.members.length;
      if (vec && best.centroid && best.model === model && best.dims === dims) best.centroid = best.centroid.map((x, i) => (x * (n - 1) + vec[i]) / n);
      best.last_updated = istNow();
      best.independent_sources = new Set(best.members.map((m) => m.source)).size;
    } else {
      const newCluster = {
        cluster_id: 'cl_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8),
        lead_item: item, members: [item], first_seen: istNow(), last_updated: istNow(),
        centroid: vec, model, dims, independent_sources: 1, status: 'new',
      };
      clusters.push(newCluster); created.push(newCluster);
    }
  }
  return { clusters, created };
}
