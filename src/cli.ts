#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { compare } from './compare.ts';
import { canParse } from './jsx.ts';
import { toMarkdown } from './report.ts';
import { loadConfig, parseSnapshot, takeSnapshot } from './snapshot.ts';

const HELP = `a11ydiff: find the accessibility defects that a change adds

  a11ydiff scan [--config a11ydiff.config.ts] [--url <address>] [--out snapshot.json]
  a11ydiff compare <base.json> <head.json> [--out report.md] [--json report.json] [--repo <address>]

compare exits with 1 when there are new defects, and 2 when something went wrong.
`;

async function main(argv: string[]): Promise<number> {
  const { positionals, values } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      config: { type: 'string', default: 'a11ydiff.config.ts' },
      url: { type: 'string' },
      out: { type: 'string' },
      json: { type: 'string' },
      repo: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  const [command, ...rest] = positionals;
  if (values.help || !command) {
    process.stdout.write(HELP);
    return values.help ? 0 : 2;
  }

  if (command === 'scan') {
    const config = await loadConfig(values.config);
    const snapshot = await takeSnapshot({ ...config, url: values.url ?? config.url });
    const out = values.out ?? 'snapshot.json';
    writeFileSync(out, JSON.stringify(snapshot) + '\n');
    const located = snapshot.violations.filter((v) => v.src || v.chain.length).length;
    const all = snapshot.violations.length;
    console.error(
      `${all} violations in ${config.states.length} states, ${located} with a source location. Saved to ${out}.`,
    );
    for (const [file, code] of Object.entries(snapshot.files))
      if (!canParse(code, file))
        console.error(`Skipped ${file}: it cannot be parsed, so its elements have no location.`);
    return 0;
  }

  if (command === 'compare') {
    if (rest.length !== 2) throw new Error('compare needs two snapshots: the base and the head');
    const [base, head] = rest.map((f) => parseSnapshot(readFileSync(f, 'utf8'), f)) as [
      ReturnType<typeof parseSnapshot>,
      ReturnType<typeof parseSnapshot>,
    ];
    const result = compare(base, head);
    const report = toMarkdown(result, values.repo);
    if (values.out) writeFileSync(values.out, report);
    else process.stdout.write(report);
    if (values.json) writeFileSync(values.json, JSON.stringify(result, null, 2) + '\n');
    return result.added.length ? 1 : 0;
  }
  throw new Error(`Unknown command "${command}"`);
}

main(process.argv.slice(2)).then(
  (code) => (process.exitCode = code),
  (e: Error) => {
    console.error('a11ydiff: ' + e.message);
    process.exitCode = 2;
  },
);
