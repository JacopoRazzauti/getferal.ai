import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { assertMatches, assertSourceMatches, fetchCanonical, fetchJson, renderMarkdown, sha256, validateReference, validateSource } from './api-reference.mjs';

const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');
const readJson = async path => JSON.parse(await read(path));
const [mode, value] = process.argv.slice(2);

if (mode === '--live' || mode === '--deployed') {
  const base = 'https://www.getferal.ai';
  // Deployment verification compares the exact source snapshot from this site
  // build. It must not depend on PyPI publication happening first.
  const canonical = mode === '--deployed'
    ? { reference: validateReference(await readJson('docs/api-reference.json')),
        source: await readJson('docs/api-source.json') }
    : await fetchCanonical({ channel: 'release', version: (await fetchJson('https://pypi.org/pypi/feral/json')).info.version });
  validateSource(canonical.source, canonical.reference);
  const version = canonical.reference.package_version;
  const published = await fetchJson(`${base}/docs/api-reference.json`);
  const build = await fetchJson(`${base}/docs/api-build.json`);
  assertMatches(published, canonical.reference);
  assert.equal(build.channel, 'release', 'The live page must document a released API');
  assert.equal(build.package_version, version);
  assert.equal(build.api_sha256, canonical.reference.api_sha256);
  assertSourceMatches(build, canonical.source);
  const source = await fetchJson(`${base}/docs/api-source.json`);
  validateSource(source, published);
  assertSourceMatches(source, canonical.source);
  assert.equal(source.channel, 'release', 'Agent documentation must identify a released API');
  assert.equal(source.version, version);
  const markdown = await fetch(`${base}/docs/reference.md`, { signal: AbortSignal.timeout(30000) });
  assert(markdown.ok, 'Could not fetch live agent reference');
  assert.equal(await markdown.text(), renderMarkdown(canonical.reference, source), 'Live agent reference is stale');
  const response = await fetch(`${base}/assets/site.js`, { signal: AbortSignal.timeout(30000) });
  assert(response.ok, 'Could not fetch live site bundle');
  assert.equal(sha256(Buffer.from(await response.arrayBuffer())), build.bundle_sha256, 'Live JavaScript is stale');
  if (mode === '--deployed') {
    assert.equal(build.bundle_sha256, sha256(await readFile(new URL('assets/site.js', root))), 'Live website differs from this exact site build');
  }
  console.log(`Live API page matches ${mode === '--live' ? 'latest PyPI' : 'this build of FERAL'} ${version}, commit ${canonical.source.source_commit}: ${canonical.reference.api_sha256}`);
} else {
  const reference = validateReference(await readJson('docs/api-reference.json'));
  const source = await readJson('docs/api-source.json');
  validateSource(source, reference);
  const build = await readJson('docs/api-build.json');
  assert.equal(build.package_version, reference.package_version);
  assert.equal(source.version, reference.package_version);
  assert.equal(build.channel, source.channel);
  assert.equal(build.api_sha256, reference.api_sha256);
  assertSourceMatches(build, source);
  assert.equal(build.bundle_sha256, sha256(await readFile(new URL('assets/site.js', root))), 'Run npm run build: site bundle is stale');
  assert.equal(await read('docs/reference.md'), renderMarkdown(reference, source), 'Generated Markdown reference is stale');
  if (mode !== '--local') {
    const canonical = mode === '--canonical' && value
      ? { reference: JSON.parse(await readFile(value, 'utf8')),
          source: JSON.parse(await readFile(join(dirname(value), 'api-source.json'), 'utf8')) }
      : await fetchCanonical(source);
    validateSource(canonical.source, canonical.reference);
    assertMatches(reference, canonical.reference);
    assertSourceMatches(source, canonical.source);
  }
  console.log(`API data, Markdown and built page agree: commit ${source.source_commit}${source.source_dirty ? ' + uncommitted source changes' : ''}; API ${reference.api_sha256}`);
}
