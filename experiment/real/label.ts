// Usage: node experiment/real/label.ts [--show]
// Labels a reported violation "new" when the base has no violation of its rule in its state: then it
// cannot be an old one. Every other group needs a person, who adds labels by group in manual.json:
// { "<case id>": [{ "state": "...", "rule": "...", "label": "new" | "old", "match"?: "<text in key>" }] }.
// The first manual entry that fits a violation wins. --show prints the groups that still need one.
// --dump writes them to .open.md without saying which matcher reported what, for a blind labeller.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { keyOf, readResults } from './review.ts';

const HERE = import.meta.dirname;
const WORK = process.env.A11YDIFF_WORK ?? path.join(HERE, '../../.work/real');
interface Rule {
  state: string;
  rule: string;
  label: 'new' | 'old';
  match?: string;
  why: string;
}
const manualFile = path.join(HERE, 'manual.json');
const manual: Record<string, Rule[]> = existsSync(manualFile)
  ? JSON.parse(readFileSync(manualFile, 'utf8'))
  : {};
const labels: Record<string, Record<string, 'new' | 'old'>> = {};
const open: string[] = [];
let dump = '';
for (const r of readResults()) {
  const base = JSON.parse(readFileSync(path.join(WORK, 'snapshots', `${r.id}.base.json`), 'utf8')) as {
    violations: { state: string; rule: string; selector: string; html: string; src: string | null }[];
  };
  labels[r.id] = {};
  for (const m of Object.values(r.matchers))
    for (const a of m.added) {
      const k = keyOf(a);
      if (labels[r.id]![k]) continue;
      const same = base.violations.filter((v) => v.state === a.state && v.rule === a.rule);
      // The labeller saw the key followed by the source location, so a match may name either.
      const seen = `${k} | src ${a.src}`;
      const rule = manual[r.id]?.find(
        (x) => x.state === a.state && x.rule === a.rule && (!x.match || seen.includes(x.match)),
      );
      if (rule) labels[r.id]![k] = rule.label;
      else if (!same.length) labels[r.id]![k] = 'new';
      else {
        const g = `${r.id} | ${a.state} | ${a.rule}`;
        if (!open.includes(g)) {
          open.push(g);
          dump += `\n## ${g}\nrepo ${r.repo}, base ${r.base}, head ${r.head}\nBase violations of this rule in this state (${same.length}):\n`;
          for (const v of same) dump += `- ${v.selector} | ${v.src} | ${v.html.slice(0, 200)}\n`;
          dump += `Head violations to label:\n`;
        }
        dump += `- ${k.slice(0, 400)} | src ${a.src}\n`;
        if (process.argv.includes('--show') && !open.includes(g + '#shown')) {
          open.push(g + '#shown');
          console.log(`\n### ${g}  (base has ${same.length})`);
          for (const v of same.slice(0, 6))
            console.log(`  base: ${v.selector} | ${v.src} | ${v.html.slice(0, 110)}`);
        }
        if (process.argv.includes('--show'))
          console.log(
            `  head: ${a.selector} | ${a.src} | ${a.html.slice(0, 110)} | by ${Object.entries(r.matchers)
              .filter(([, m]) => m.added.some((x) => keyOf(x) === k))
              .map(([n]) => n)
              .join(',')}`,
          );
      }
    }
}
writeFileSync(path.join(HERE, 'labels.json'), JSON.stringify(labels, null, 1) + '\n');
if (process.argv.includes('--dump')) writeFileSync(path.join(HERE, '.open.md'), dump);
console.log(`open groups: ${open.filter((g) => !g.endsWith('#shown')).length}`);
