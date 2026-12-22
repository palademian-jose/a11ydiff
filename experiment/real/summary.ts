// Usage: node experiment/real/summary.ts
// Scores each matcher against the labels in labels.json and writes results/summary.md.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { wilson } from '../summary.ts';
import { keyOf, readResults } from './review.ts';

const HERE = import.meta.dirname;
const labels: Record<string, Record<string, 'new' | 'old'>> = JSON.parse(
  readFileSync(path.join(HERE, 'labels.json'), 'utf8'),
);
const results = readResults().sort((a, b) => a.id.localeCompare(b.id));
const missing = results.flatMap((r) =>
  Object.values(r.matchers).flatMap((m) => m.added.filter((a) => !labels[r.id]?.[keyOf(a)]).map(() => r.id)),
);
if (missing.length) throw new Error(`unlabelled violations in ${[...new Set(missing)].join(', ')}`);

const pct = (k: number, n: number) => {
  if (!n) return 'n/a';
  const [lo, hi] = wilson(k, n);
  return `${Math.round((100 * k) / n)}% (${k}/${n}, ${Math.round(100 * lo)}-${Math.round(100 * hi)})`;
};

const matchers = Object.keys(results[0]!.matchers);
const regressions = results.filter((r) => r.kind === 'regression');
const controls = results.filter((r) => r.kind === 'control');
// The new violations of a case are those labelled new. A matcher can only find what some matcher reported,
// so a defect that every matcher missed is not counted. The report says so.
const truth = (id: string) =>
  new Set(
    Object.entries(labels[id] ?? {})
      .filter(([, v]) => v === 'new')
      .map(([k]) => k),
  );

let md = `| Method | Reversed fixes caught | Harmless commits that fail | New violations missed | Reported violations that are really new |\n`;
md += `| --- | --- | --- | --- | --- |\n`;
for (const name of matchers) {
  let caught = 0;
  let found = 0;
  let total = 0;
  let reported = 0;
  let correct = 0;
  let failing = 0;
  const withTruth = regressions.filter((r) => truth(r.id).size);
  for (const r of withTruth) {
    const t = truth(r.id);
    const added = new Set(r.matchers[name]!.added.map(keyOf));
    const hit = [...t].filter((k) => added.has(k)).length;
    if (hit) caught++;
    found += hit;
    total += t.size;
  }
  for (const r of results) {
    const t = truth(r.id);
    const added = r.matchers[name]!.added.map(keyOf);
    reported += added.length;
    correct += added.filter((k) => t.has(k)).length;
  }
  for (const r of controls) if (r.matchers[name]!.added.some((a) => !truth(r.id).has(keyOf(a)))) failing++;
  md += `| ${name} | ${pct(caught, withTruth.length)} | ${pct(failing, controls.length)} | ${pct(total - found, total)} | ${pct(correct, reported)} |\n`;
}

let cases = `| Case | Kind | Violations base -> head | Labelled new | source reports | of them new | on a changed line |\n`;
cases += `| --- | --- | --- | --- | --- | --- | --- |\n`;
for (const r of results) {
  const t = truth(r.id);
  const src = r.matchers['source']!.added;
  const right = src.filter((a) => t.has(keyOf(a)));
  cases += `| ${r.id} | ${r.kind} | ${r.counts.base} -> ${r.counts.head} | ${t.size} | ${src.length} | ${right.length} | ${right.filter((a) => a.onChangedLine).length} |\n`;
}
const unseen = regressions.filter((r) => !truth(r.id).size).map((r) => r.id);
const flaky = results.filter((r) => r.matchers['source']!.flaky.length).map((r) => r.id);

// Does the report point at a line the pull request changed? Colour comes from style sheets, and rules about
// the whole page from index.html, so for those a JSX line cannot be the cause.
const KINDS: [string, (rule: string) => boolean][] = [
  ['color-contrast', (rule) => rule === 'color-contrast'],
  [
    'whole page (html-has-lang, meta-viewport, document-title)',
    (rule) => ['html-has-lang', 'meta-viewport', 'document-title'].includes(rule),
  ],
  ['all other rules', () => true],
];
let blame = `| Rule | Correct reports by source | of them at a changed JSX line |\n| --- | --- | --- |\n`;
const right = results.flatMap((r) => r.matchers['source']!.added.filter((a) => truth(r.id).has(keyOf(a))));
const done = new Set<object>();
for (const [label, test] of KINDS) {
  const group = right.filter((a) => !done.has(a) && test(a.rule));
  group.forEach((a) => done.add(a));
  blame += `| ${label} | ${group.length} | ${pct(group.filter((a) => a.onChangedLine).length, group.length)} |\n`;
}

const out = `${md}\nReversed fixes left out of the first column because no scanned state showed a new violation: ${unseen.join(', ') || 'none'}.\n\n${blame}\n${cases}\nCases where two scans of the same commit differed for \`source\`: ${flaky.length ? flaky.join(', ') : 'none'}.\n`;
writeFileSync(path.join(HERE, 'results', 'summary.md'), out);
console.log(out);
