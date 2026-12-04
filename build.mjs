import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { renderMarkdown, sha256, validateReference, validateSource } from './scripts/api-reference.mjs';
const reference = validateReference(JSON.parse(readFileSync('docs/api-reference.json', 'utf8')));
const source = JSON.parse(readFileSync('docs/api-source.json', 'utf8'));
validateSource(source, reference);
if (!['development', 'release'].includes(source.channel) || source.version !== reference.package_version) throw new Error('API source metadata disagrees with reference');
mkdirSync('assets', { recursive: true });
await build({ entryPoints: ['src/site.jsx'], bundle: true, minify: true, outfile: 'assets/site.js', define: { 'process.env.NODE_ENV': '"production"' }, legalComments: 'linked' });
execFileSync(process.execPath, ['node_modules/tailwindcss/lib/cli.js', '-i', 'src/tailwind.css', '-o', 'assets/site.css', '--minify'], { stdio: 'inherit' });
writeFileSync('docs/reference.md', renderMarkdown(reference, source));
writeFileSync('docs/api-build.json', JSON.stringify({
  schema_version: 1,
  package_version: reference.package_version,
  api_sha256: reference.api_sha256,
  channel: source.channel,
  source_commit: source.source_commit,
  source_dirty: source.source_dirty,
  bundle_sha256: sha256(readFileSync('assets/site.js')),
}, null, 2) + '\n');
