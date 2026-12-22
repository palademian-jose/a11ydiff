// Usage: node experiment/real/summary.ts
// Scores each matcher against the labels in labels.json and writes results/summary.md.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { format } from 'prettier';
import { wilson } from '../summary.ts';
import type { Case } from './run.ts';
import { keyOf, readResults, RESULTS, type Added, type Result } from './results.ts';

const read = (file: string) => JSON.parse(readFileSync(path.join(import.meta.dirname, file), 'utf8'));
const cases: Case[] = read('cases.json');
const labels: Record<string, Record<string, 'new' | 'old'>> = read('labels.json');
const results = readResults().sort((a, b) => a.id.localeCompare(b.id));

const isNew = (r: Result, a: Added) => {
  const label = labels[r.id]?.[keyOf(a)];
  if (!label) throw new Error(`${r.id} has violations without a label. Run label.ts first.`);
  return label === 'new';
};
/** What some matcher reported and the labels call new. A defect that every matcher missed is not in it. */
const truth = (r: Result) =>
  new Set(Object.entries(labels[r.id]!).flatMap(([key, label]) => (label === 'new' ? [key] : [])));

const pct = (k: number, n: number) => {
  if (!n) return 'none';
  const [lo, hi] = wilson(k, n);
  return `${Math.round((100 * k) / n)}% (${k}/${n}, ${Math.round(100 * lo)}-${Math.round(100 * hi)})`;
};
const row = (cells: (string | number)[]) => `| ${cells.join(' | ')} |\n`;
const table = (head: string[], rows: (string | number)[][]) =>
  row(head) + row(head.map(() => '---')) + rows.map(row).join('') + '\n';
const sum = (list: number[]) => list.reduce((n, x) => n + x, 0);

function score(name: string, list: Result[]) {
  const per = list.map((r) => {
    const added = r.matchers[name]!.added;
    const right = added.filter((a) => isNew(r, a)).length;
    return { right, wrong: added.length - right, all: truth(r).size };
  });
  return {
    caught: per.filter((p) => p.right).length,
    falseAlarm: per.filter((p) => p.wrong).length,
    right: sum(per.map((p) => p.right)),
    wrong: sum(per.map((p) => p.wrong)),
    all: sum(per.map((p) => p.all)),
  };
}

const matchers = Object.keys(results[0]!.matchers);
const regressions = results.filter((r) => r.kind === 'regression' && truth(r).size);
let md = `# Real commits\n\n## Reversed fixes\n\n${regressions.length} cases.\n\n`;
md += table(
  ['Method', 'Cases caught', 'New violations missed', 'Old violations reported as new', 'Cases with one'],
  matchers.map((name) => {
    const s = score(name, regressions);
    return [
      name,
      pct(s.caught, regressions.length),
      pct(s.all - s.right, s.all),
      s.wrong,
      pct(s.falseAlarm, regressions.length),
    ];
  }),
);

md += '## Ordinary commits\n\n';
for (const [set, title] of [
  ['small', 'Small, chosen by hand'],
  ['tuned', 'Large, used to improve the matcher'],
  ['held', 'Large, held out'],
] as const) {
  const list = results.filter((r) => r.set === set);
  md += `### ${title}\n\n${list.length} commits.\n\n`;
  md += table(
    ['Method', 'Commits with a false alarm', 'Old violations reported as new', 'New violations missed'],
    matchers.map((name) => {
      const s = score(name, list);
      return [name, pct(s.falseAlarm, list.length), s.wrong, pct(s.all - s.right, s.all)];
    }),
  );
}

// Colour comes from style sheets, and rules about the whole page from index.html.
const PAGE = ['html-has-lang', 'meta-viewport', 'document-title'];
const right = regressions.flatMap((r) => r.matchers['source']!.added.filter((a) => isNew(r, a)));
const blame = (label: string, test: (rule: string) => boolean) => {
  const list = right.filter((a) => test(a.rule));
  return [label, list.length, pct(list.filter((a) => a.onChangedLine).length, list.length)];
};
md += '## Does the report of `source` name a JSX line that the change touched?\n\n';
md += table(
  ['Rule', 'Correct reports on reversed fixes', 'Of them at a changed line'],
  [
    blame('color-contrast', (rule) => rule === 'color-contrast'),
    blame('whole page', (rule) => PAGE.includes(rule)),
    blame('all other rules', (rule) => rule !== 'color-contrast' && !PAGE.includes(rule)),
  ],
);

md += '## Cases\n\n';
md += table(
  ['Case', 'Set', 'Violations', 'New', ...matchers.map((m) => m + ': right, wrong')],
  results.map((r) => [
    r.id,
    r.set ?? 'fix',
    `${r.counts.base} -> ${r.counts.head}`,
    truth(r).size,
    ...matchers.map((m) => {
      const s = score(m, [r]);
      return `${s.right}, ${s.wrong}`;
    }),
  ]),
);
const ids = (list: { id: string }[]) => list.map((r) => r.id).join(', ') || 'none';
md += `Left out, because the project could not be checked out, installed or rendered: ${ids(
  cases.filter((c) => !results.some((r) => r.id === c.id)),
)}.\n\n`;
md += `Reversed fixes left out, because no scanned state showed a new violation: ${ids(
  results.filter((r) => r.kind === 'regression' && !truth(r).size),
)}.\n\n`;
md += `Two scans of the same commit differed for \`source\`: ${ids(
  results.filter((r) => r.matchers['source']!.flaky.length),
)}.\n`;

const out = await format(md, { parser: 'markdown' });
writeFileSync(path.join(RESULTS, 'summary.md'), out);
console.log(out);
