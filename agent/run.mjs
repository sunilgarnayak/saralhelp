// Content pipeline entrypoint (workflow generate job): ingest -> triage -> cluster -> generate -> validate -> drafts.
import { pathToFileURL } from 'node:url';
import { ingestFeeds } from './ingest/run.mjs';
import { generateAll } from './generate/run.mjs';

export async function runPipeline(opts = {}) {
  const ingest = await ingestFeeds(opts);
  if (!ingest.items) return { ingest, generate: { note: 'no items' } };
  const generate = await generateAll(opts);
  return { ingest: { feeds_configured: ingest.feeds_configured, items: ingest.items }, generate };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const res = await runPipeline().catch((e) => ({ error: String(e.stack || e) }));
  console.log(JSON.stringify(res, null, 2));
  process.exit(res.error ? 1 : 0);
}
