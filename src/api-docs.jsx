import React from 'react';
import reference from '../docs/api-reference.json';
import source from '../docs/api-source.json';

const codeClass = 'bg-ink-950 text-accent-300 font-mono text-[13px] leading-relaxed rounded-xl p-4 overflow-x-auto mb-5';

export default function ApiDocsSection({ data = reference, provenance = source }) {
  const jumpTo = id => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return (
    <section id="api-docs" className="surface p-6 md:p-10" data-api-version={data.package_version} data-api-sha256={data.api_sha256} data-source-commit={provenance.source_commit} data-source-dirty={provenance.source_dirty}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-3xl md:text-[2.5rem] font-semibold tracking-[-0.03em] text-ink-900">API documentation</h2>
        <span className="text-sm font-medium text-ink-600 bg-ink-100 px-3 py-1 rounded-full">
          {provenance.channel === 'release' ? `FERAL ${data.package_version}` : 'Unreleased preview'}
        </span>
      </div>
      <p className="text-ink-700 leading-relaxed mt-4 max-w-prose">
        Commands, options and Python entry points. This reference is generated from FERAL’s command help and public API.
      </p>
      {provenance.channel !== 'release' && <p className="text-sm text-ink-600 mt-2">Development code based on {data.package_version}; changes shown here are not yet published.</p>}
      <p className="text-sm text-ink-600 mt-2">
        Source commit{' '}<a className="link font-mono" href={`https://github.com/Skovorp/feral/commit/${provenance.source_commit}`} title={provenance.source_commit}>{provenance.source_commit.slice(0, 7)}</a>
        {provenance.source_dirty && ' + uncommitted source changes'}
      </p>
      <nav aria-label="API reference sections" className="flex flex-wrap gap-x-5 gap-y-2 mt-6 mb-9 text-sm">
        {data.cli.map(command => <button key={command.name} className="link font-mono" onClick={() => jumpTo(`api-${command.name}`)}>{command.name}</button>)}
        <button className="link" onClick={() => jumpTo('api-python')}>Python API</button>
      </nav>

      <h3 className="text-2xl font-semibold text-ink-900 mb-6">Command-line interface</h3>
      {data.cli.map(command => (
        <div key={command.name} id={`api-${command.name}`} className="scroll-mt-24 mb-10" data-api-command={command.name}>
          <h4 className="text-xl font-semibold text-ink-900 mb-2"><code>feral {command.name}</code></h4>
          <p className="text-ink-700 leading-relaxed text-sm mb-4">{command.description}</p>
          <pre className={codeClass}><code>{command.usage}</code></pre>
          <div className="overflow-x-auto rounded-xl border border-gray-200">
            <table className="w-full text-left text-sm min-w-[560px]">
              <caption className="sr-only">Arguments for feral {command.name}</caption>
              <thead className="text-xs uppercase bg-gray-50 text-ink-600">
                <tr><th scope="col" className="px-4 py-3 font-medium">Argument</th><th scope="col" className="px-4 py-3 font-medium">Default</th><th scope="col" className="px-4 py-3 font-medium">Description</th></tr>
              </thead>
              <tbody className="text-ink-700">
                {command.arguments.map(arg => <tr key={arg.dest} className="border-t border-gray-100 align-top" data-api-argument={`${command.name}:${arg.dest}`}>
                  <td className="px-4 py-3 font-mono text-[12.5px] whitespace-nowrap">{arg.names.join(', ')}</td>
                  <td className="px-4 py-3 font-mono text-[12.5px]">{arg.required ? 'required' : arg.default ?? '—'}</td>
                  <td className="px-4 py-3 leading-relaxed">{arg.help}{arg.choices && <div className="mt-1 text-xs text-ink-600">Choices: {arg.choices.join(', ')}</div>}</td>
                </tr>)}
              </tbody>
            </table>
          </div>
        </div>
      ))}

      <div id="api-python" className="scroll-mt-24">
        <h3 className="text-2xl font-semibold text-ink-900 mb-3">Python API</h3>
        <p className="text-sm text-ink-700 leading-relaxed mb-7">Import these symbols from <code>feral</code>. Their signatures and descriptions come directly from the public Python source.</p>
        {data.python.map(entry => <div key={entry.name} className="mb-8" data-api-symbol={entry.name}>
          <h4 className="text-lg font-semibold text-ink-900 mb-3"><code>{entry.name}</code></h4>
          <pre className={codeClass}><code>{entry.signature}</code></pre>
          {entry.description.split(/\n\s*\n/).map((paragraph, index) => <p key={index} className="text-sm text-ink-700 leading-relaxed mb-3">{paragraph.replace(/\s*\n\s*/g, ' ')}</p>)}
        </div>)}
      </div>
      <div className="border-t border-gray-200 pt-5 mt-8 text-sm text-ink-600 flex flex-wrap gap-x-5 gap-y-2">
        <a href="/docs/reference.md" className="link">Markdown reference</a>
        <a href="/docs/api-reference.json" className="link">API data</a>
      </div>
    </section>
  );
}
