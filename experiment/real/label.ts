// Usage: node experiment/real/label.ts
// Labels every violation that some matcher reported as new. It is "new" when the base has no violation
// of its rule in its state: then it cannot be an old one. The others are labelled by reading the code, in
// manual.json: { "<case id>": [{ "state", "rule", "label": "new" | "old", "match"?: "<text>", "why" }] }.
// The first entry that fits wins. What has no label yet goes to .open.md, without the names of the
// matchers that reported it, so that the labels are blind.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { keyOf, readResults } from './results.ts';

interface Entry {
  state: string;
  rule: string;
  label: 'new' | 'old';
  match?: string;
  why: string;
}

const HERE = import.meta.dirname;
const WORK = process.env.A11YDIFF_WORK ?? path.join(HERE, '../../.work/real');
const manual: Record<string, Entry[]> = JSON.parse(readFileSync(path.join(HERE, 'manual.json'), 'utf8'));
const labels: Record<string, Record<string, 'new' | 'old'>> = {};
const open = new Map<string, Set<string>>();

for (const r of readResults()) {
  const base = JSON.parse(readFileSync(path.join(WORK, 'snapshots', `${r.id}.base.json`), 'utf8')) as {
    violations: { state: string; rule: string; selector: string; html: string; src: string | null }[];
  };
  const own = (labels[r.id] = {} as Record<string, 'new' | 'old'>);
  for (const a of Object.values(r.matchers).flatMap((m) => m.added)) {
    const key = keyOf(a);
    const line = `${key} | src ${a.src}`;
    const old = base.violations.filter((v) => v.state === a.state && v.rule === a.rule);
    const entry = manual[r.id]?.find(
      (x) => x.state === a.state && x.rule === a.rule && (!x.match || line.includes(x.match)),
    );
    if (entry) own[key] = entry.label;
    else if (!old.length) own[key] = 'new';
    else {
      const heading =
        `## ${r.id} | ${a.state} | ${a.rule}\nrepo ${r.repo}, base ${r.base}, head ${r.head}\n` +
        `Base violations of this rule in this state (${old.length}):\n` +
        old.map((v) => `- ${v.selector} | ${v.src} | ${v.html.slice(0, 200)}\n`).join('') +
        'Head violations to label:\n';
      open.set(heading, (open.get(heading) ?? new Set()).add(`- ${line}\n`));
    }
  }
}

writeFileSync(path.join(HERE, 'labels.json'), JSON.stringify(labels, null, 1) + '\n');
writeFileSync(path.join(HERE, '.open.md'), [...open].map(([h, l]) => h + [...l].join('')).join('\n'));
console.log(`groups without a label: ${open.size}`);
