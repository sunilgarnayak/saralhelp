// Loads agent/config/image-taxonomy.yaml (BluePrint v2 §13.2).
// The file is deliberately simple YAML: `category:` then `  - subject` items.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { REPO_ROOT } from './env.mjs';

export function loadTaxonomy(file = join(REPO_ROOT, 'agent', 'config', 'image-taxonomy.yaml')) {
  const taxonomy = {};
  let current = null;
  for (const raw of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.replace(/\s+#.*$/, '');
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const cat = line.match(/^([a-z0-9-]+):\s*$/);
    if (cat) { current = cat[1]; taxonomy[current] = []; continue; }
    const sub = line.match(/^\s+-\s+([a-z0-9-]+)\s*$/);
    if (sub && current) taxonomy[current].push(sub[1]);
    else throw new Error('image-taxonomy.yaml: cannot parse line: ' + raw);
  }
  return taxonomy;
}

export function taxonomyList(taxonomy) {
  return Object.entries(taxonomy).flatMap(([category, subjects]) => subjects.map((subject) => ({ category, subject })));
}
