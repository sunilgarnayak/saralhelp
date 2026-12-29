// Rebuild the minified assets the page loads (landing.min.css / landing.min.js) from the readable sources
// (landing.css / landing.js). Run after editing either source:   node landing/build.mjs
// Uses esbuild through npx (no project dependency needed).
import { execSync } from 'node:child_process';
import { statSync } from 'node:fs';
const dir = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const jobs = [
  ['landing.css', 'landing.min.css', '--target=chrome100'],
  ['landing.js', 'landing.min.js', '--target=es2018']
];
for (const [src, out, target] of jobs) {
  execSync(`npx -y esbuild@0.25.0 "${src}" --minify ${target} --legal-comments=none --outfile="${out}"`, { cwd: dir, stdio: 'inherit', shell: true });
  console.log(out, statSync(dir + '/' + out).size, 'bytes');
}
