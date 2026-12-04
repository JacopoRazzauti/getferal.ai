import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { buildSync } from 'esbuild';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server.js';
import { assertMatches, assertSourceMatches, fetchCanonical, renderMarkdown, validateReference, validateSource } from './api-reference.mjs';

const reference = JSON.parse(readFileSync(new URL('../docs/api-reference.json', import.meta.url), 'utf8'));
const source = JSON.parse(readFileSync(new URL('../docs/api-source.json', import.meta.url), 'utf8'));
const code = buildSync({ entryPoints: ['src/api-docs.jsx'], bundle: true, platform: 'node', format: 'cjs',
  external: ['react'], write: false }).outputFiles[0].text;
const componentModule = { exports: {} };
new Function('require', 'module', 'exports', code)(createRequire(import.meta.url), componentModule, componentModule.exports);
const Component = componentModule.exports.default;
const escape = text => String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#x27;' })[c]);

test('reference fingerprint is valid and detects edited API data', () => {
  validateReference(reference);
  const changed = structuredClone(reference);
  changed.cli[0].arguments[0].help = 'Changed behavior';
  assert.throws(() => validateReference(changed), /hash/);
  assert.throws(() => assertMatches(reference, { ...reference, package_version: '999.0.0' }), /stale/);
});

test('rendered page includes every command, argument, default, choice and public signature', () => {
  const html = renderToStaticMarkup(React.createElement(Component));
  assert(html.includes(`data-api-sha256="${reference.api_sha256}"`));
  assert(html.includes(`data-source-commit="${source.source_commit}"`));
  assert(html.includes(`https://github.com/Skovorp/feral/commit/${source.source_commit}`));
  assert(html.includes(source.source_commit.slice(0, 7)));
  for (const command of reference.cli) {
    assert(html.includes(`data-api-command="${command.name}"`));
    for (const arg of command.arguments) {
      const row = html.match(new RegExp(`<tr[^>]*data-api-argument="${command.name}:${arg.dest}"[^>]*>(.*?)</tr>`, 's'))?.[1];
      assert(row, `${command.name}:${arg.dest} missing`);
      for (const text of [...arg.names, arg.help, ...(arg.choices || [])]) assert(row.includes(escape(text)), `Missing ${text}`);
      if (!arg.required && arg.default !== null) assert(row.includes(escape(arg.default)));
    }
  }
  for (const entry of reference.python) {
    assert(html.includes(`data-api-symbol="${entry.name}"`));
    assert(html.includes(escape(entry.signature)));
  }
});

test('new API entries render without changing the page component', () => {
  const data = structuredClone(reference);
  data.cli.push({ name: 'future-command', description: 'Future command', usage: 'feral future-command', arguments: [] });
  data.python.push({ name: 'future_function', signature: 'future_function(value=123)', description: 'Future function.' });
  const html = renderToStaticMarkup(React.createElement(Component, { data }));
  assert(html.includes('data-api-command="future-command"'));
  assert(html.includes('future_function(value=123)'));
  const markdown = renderMarkdown(data, source);
  assert(markdown.includes('feral future-command'));
  assert(markdown.includes('future_function(value=123)'));
});

test('agent entry points discover the generated reference and its release status', () => {
  for (const path of ['llms.txt', 'skills/feral-run/SKILL.md']) {
    const text = readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
    assert(text.includes('https://www.getferal.ai/docs/reference.md'), `${path} must link to the generated Markdown`);
    assert(text.includes('https://www.getferal.ai/docs/api-reference.json'), `${path} must link to the same structured API`);
    assert(text.includes('unreleased preview'), `${path} must explain version compatibility`);
  }
});

test('commit drift fails even when the API contents are identical', () => {
  validateSource(source, reference);
  assertSourceMatches(source, source);
  assert.throws(() => assertSourceMatches(source, { ...source, source_commit: 'f'.repeat(40) }), /commit is stale/);
  assert.throws(() => assertSourceMatches(source, { ...source, source_dirty: !source.source_dirty }), /commit is stale/);
  assert.throws(() => validateSource({ ...source, source_commit: '03eb892' }, reference), /Invalid/);
  assert.throws(() => validateSource({ ...source, channel: 'release', source_dirty: true }, reference), /uncommitted/);
  const markdown = renderMarkdown(reference, source);
  assert(markdown.includes(`https://github.com/Skovorp/feral/commit/${source.source_commit}`));
});

test('canonical source resolves the release commit and fetches the API by immutable SHA', async () => {
  const commit = 'a'.repeat(40);
  const urls = [];
  const canonical = await fetchCanonical({ channel: 'release', version: reference.package_version }, async url => {
    urls.push(url);
    return urls.length === 1 ? { sha: commit } : reference;
  });
  assert.deepEqual(urls, [
    `https://api.github.com/repos/Skovorp/feral/commits/v${reference.package_version}`,
    `https://raw.githubusercontent.com/Skovorp/feral/${commit}/docs/api-reference.json`,
  ]);
  assert.equal(canonical.source.source_commit, commit);
  assert.equal(canonical.source.source_dirty, false);
});
