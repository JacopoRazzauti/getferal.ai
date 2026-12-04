import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fetchCanonical, fetchJson, validateReference, validateSource } from './api-reference.mjs';

const [mode, value] = process.argv.slice(2);
let reference, source;
if (mode === '--source' && value) {
  reference = JSON.parse(await readFile(resolve(value), 'utf8'));
  source = { ...JSON.parse(await readFile(join(dirname(resolve(value)), 'api-source.json'), 'utf8')), channel: 'development' };
} else if (mode === '--release' && value) {
  const version = value === 'latest' ? (await fetchJson('https://pypi.org/pypi/feral/json')).info.version : value;
  ({ reference, source } = await fetchCanonical({ channel: 'release', version }));
} else {
  throw new Error('Use --source /path/to/feral/docs/api-reference.json or --release VERSION (or latest)');
}
validateReference(reference);
validateSource(source, reference);
await writeFile(new URL('../docs/api-reference.json', import.meta.url), JSON.stringify(reference, null, 2) + '\n');
await writeFile(new URL('../docs/api-source.json', import.meta.url), JSON.stringify(source, null, 2) + '\n');
console.log(`Synced ${source.channel} API ${reference.package_version}: ${reference.api_sha256}. Run npm run build.`);
