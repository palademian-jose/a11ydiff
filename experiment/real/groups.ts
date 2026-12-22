// Usage: node experiment/real/groups.ts [case id]
// Per case, state and rule: violations in base and head, and how many each matcher reports as new.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { readResults } from './review.ts';

const WORK = process.env.A11YDIFF_WORK ?? path.join(import.meta.dirname, '../../.work/real');
const only = process.argv[2];
for (const r of readResults()) {
  if (only && r.id !== only) continue;
  const snap = (side: string) =>
    JSON.parse(readFileSync(path.join(WORK, 'snapshots', `${r.id}.${side}.json`), 'utf8')) as {
      violations: { state: string; rule: string }[];
    };
  const count = (side: string) => {
    const m = new Map<string, number>();
    for (const v of snap(side).violations)
      m.set(`${v.state} | ${v.rule}`, (m.get(`${v.state} | ${v.rule}`) ?? 0) + 1);
    return m;
  };
  const [b, h] = [count('base'), count('head')];
  const groups = new Set([...b.keys(), ...h.keys()]);
  const lines: string[] = [];
  for (const g of groups) {
    const per = Object.entries(r.matchers)
      .map(([n, m]) => [n, m.added.filter((a) => `${a.state} | ${a.rule}` === g).length] as const)
      .filter(([, k]) => k);
    if (!per.length && b.get(g) === h.get(g)) continue;
    lines.push(
      `  ${g}: ${b.get(g) ?? 0} -> ${h.get(g) ?? 0}; ${per.map(([n, k]) => `${n} ${k}`).join(', ')}`,
    );
  }
  if (lines.length) console.log(`${r.id}\n${lines.join('\n')}`);
}
