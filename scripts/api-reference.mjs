import { createHash } from 'node:crypto';

export const sha256 = value => createHash('sha256').update(value).digest('hex');
const sorted = value => Array.isArray(value) ? value.map(sorted) :
  value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map(key => [key, sorted(value[key])])) : value;

export function validateReference(reference) {
  if (reference.schema_version !== 1 || !reference.package_version || !reference.cli?.length || !reference.python?.length) {
    throw new Error('Unsupported or incomplete API reference. Regenerate it from FERAL.');
  }
  const payload = { schema_version: reference.schema_version, cli: reference.cli, python: reference.python };
  if (sha256(JSON.stringify(sorted(payload))) !== reference.api_sha256) throw new Error('API reference hash does not match its contents.');
  return reference;
}

export function assertMatches(reference, canonical) {
  validateReference(reference);
  validateReference(canonical);
  if (reference.package_version !== canonical.package_version || reference.api_sha256 !== canonical.api_sha256) {
    throw new Error(`API docs are stale: page ${reference.package_version}/${reference.api_sha256}, source ${canonical.package_version}/${canonical.api_sha256}`);
  }
}

export function validateSource(source, reference) {
  if (source.schema_version !== 1 || !/^[a-f0-9]{40}$/.test(source.source_commit || '') ||
      typeof source.source_dirty !== 'boolean' || source.version !== reference.package_version ||
      source.api_sha256 !== reference.api_sha256) throw new Error('Invalid or stale API source metadata. Regenerate it from FERAL.');
  if (source.channel && !['development', 'release'].includes(source.channel)) throw new Error('Invalid API source channel');
  if (source.channel === 'release' && source.source_dirty) throw new Error('Release documentation cannot use uncommitted source changes');
  return source;
}

export function assertSourceMatches(source, canonical) {
  if (source.source_commit !== canonical.source_commit || source.source_dirty !== canonical.source_dirty) {
    throw new Error(`API source commit is stale: page ${source.source_commit}${source.source_dirty ? ' (uncommitted changes)' : ''}, expected ${canonical.source_commit}${canonical.source_dirty ? ' (uncommitted changes)' : ''}`);
  }
}

export function renderMarkdown(reference, source) {
  const cell = value => String(value).replaceAll('|', '\\|').replaceAll('\n', ' ');
  const lines = ['<!-- Generated from FERAL. Do not edit; run npm run docs:sync. -->', '# FERAL API reference', '',
    source.channel === 'release' ? `Released version **${reference.package_version}**.` : `**Unreleased development preview**, based on package version ${reference.package_version}.`, '',
    `Source commit: [\`${source.source_commit.slice(0, 7)}\`](https://github.com/Skovorp/feral/commit/${source.source_commit})${source.source_dirty ? ' + uncommitted source changes' : ''}.`, '',
    '[Read this reference on the website](https://www.getferal.ai/#api-docs).', '', '## Command-line interface', ''];
  for (const command of reference.cli) {
    lines.push(`### feral ${command.name}`, '', command.description, '', '```sh', command.usage, '```', '',
      '| Argument | Default | Description |', '| --- | --- | --- |');
    for (const arg of command.arguments) {
      const choices = arg.choices ? ` Choices: ${arg.choices.join(', ')}.` : '';
      lines.push(`| ${arg.names.map(n => '`' + cell(n) + '`').join(', ')} | ${arg.required ? 'required' : cell(arg.default ?? '—')} | ${cell(arg.help + choices)} |`);
    }
    lines.push('');
  }
  lines.push('## Python API', '');
  for (const entry of reference.python) {
    lines.push(`### ${entry.name}`, '', '```python', entry.signature, '```', '', entry.description, '');
  }
  lines.push(`API SHA-256: \`${reference.api_sha256}\``, '');
  return lines.join('\n');
}

export async function fetchJson(url) {
  const headers = url.startsWith('https://api.github.com/') && process.env.GITHUB_TOKEN
    ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {};
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`Could not load ${url}: HTTP ${response.status}`);
  return response.json();
}

export async function fetchCanonical(source, getJson = fetchJson) {
  const ref = source.channel === 'release' ? `v${source.version}` : 'main';
  if (!/^[a-zA-Z0-9._-]+$/.test(ref)) throw new Error('Invalid API source ref');
  // Resolve annotated tags too, then fetch by immutable SHA to avoid a moving-main race.
  const commit = (await getJson(`https://api.github.com/repos/Skovorp/feral/commits/${ref}`)).sha;
  if (!/^[a-f0-9]{40}$/.test(commit || '')) throw new Error('Could not resolve FERAL source commit');
  const reference = validateReference(await getJson(`https://raw.githubusercontent.com/Skovorp/feral/${commit}/docs/api-reference.json`));
  const provenance = { schema_version: 1, channel: source.channel, version: reference.package_version,
    api_sha256: reference.api_sha256, source_commit: commit, source_dirty: false };
  if (source.channel === 'release' && reference.package_version !== source.version) throw new Error('Release tag and API version disagree');
  return { reference, source: validateSource(provenance, reference) };
}
