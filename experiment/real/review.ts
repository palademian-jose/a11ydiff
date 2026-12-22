// Usage: node experiment/real/review.ts
// Lists every violation that any matcher reported as new, once, so a person can label it.
// Labels go to labels.json: { "<case id>": { "<key>": "new" | "old" } }.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const HERE = import.meta.dirname;
const RESULTS = path.join(HERE, 'results');

export interface Added {
  state: string;
  rule: string;
  selector: string;
  src: string | null;
  chain: string[];
  html: string;
  onChangedLine: boolean;
}

export interface Result {
  id: string;
  kind: 'regression' | 'control';
  repo: string;
  base: string;
  head: string;
  counts: { base: number; base2: number; head: number };
  located: { base: number; head: number };
  changed: Record<string, number[]>;
  matchers: Record<string, { flaky: Omit<Added, 'onChangedLine'>[]; added: Added[] }>;
}

export const keyOf = (a: { state: string; rule: string; selector: string; html: string }) =>
  [a.state, a.rule, a.selector, a.html].join(' | ');

export function readResults(): Result[] {
  return readdirSync(RESULTS)
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(path.join(RESULTS, f), 'utf8')) as Result);
}

if (import.meta.main) {
  const labelsFile = path.join(HERE, 'labels.json');
  const labels: Record<string, Record<string, string>> = existsSync(labelsFile)
    ? JSON.parse(readFileSync(labelsFile, 'utf8'))
    : {};
  let out = '';
  for (const r of readResults()) {
    const union = new Map<string, { a: Added; by: string[] }>();
    for (const [name, m] of Object.entries(r.matchers))
      for (const a of m.added) {
        const k = keyOf(a);
        const e = union.get(k) ?? { a, by: [] };
        if (!e.by.includes(name)) e.by.push(name);
        union.set(k, e);
      }
    out += `\n## ${r.id} (${r.kind}) ${r.repo} ${r.base.slice(0, 8)} -> ${r.head.slice(0, 8)}\n`;
    out += `violations ${r.counts.base} -> ${r.counts.head}; changed: ${JSON.stringify(r.changed)}\n`;
    for (const [k, { a, by }] of union) {
      const label = labels[r.id]?.[k] ?? '?';
      out += `- [${label}] ${k}\n    src ${a.src} via ${a.chain.slice(0, 2).join(' < ')}; changed line: ${a.onChangedLine}; by ${by.join(', ')}\n`;
    }
  }
  writeFileSync(path.join(HERE, '.review.md'), out);
  console.log(`wrote ${path.join(HERE, '.review.md')}`);
}
