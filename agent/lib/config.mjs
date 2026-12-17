// Config loader — the agent/config/*.yaml files are JSON-compatible YAML.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { REPO_ROOT } from './env.mjs';

const cache = new Map();
export function loadConfig(name) {
  if (!cache.has(name)) cache.set(name, JSON.parse(readFileSync(join(REPO_ROOT, 'agent', 'config', name + '.yaml'), 'utf8')));
  return cache.get(name);
}
export const slugify = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70);
