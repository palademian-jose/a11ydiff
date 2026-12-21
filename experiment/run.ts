// Usage: node experiment/run.ts <app> [pull requests] [seed] [normal|hard]
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { format } from 'prettier';
import type { RawViolation } from '../src/collect.ts';
import type { Files } from '../src/match/elements.ts';
import { MATCHERS } from '../src/match/matchers.ts';
import { APPS } from './apps.ts';
import { bundle, readSources, scan } from './build.ts';
import { apply, DEFECTS, FIXES, HARMLESS, range, seeded, type Rng } from './mutate.ts';
import { summarise, type Trial } from './summary.ts';
import { strip, tag, truthKey, type Ids } from './truth.ts';

const [name = 'shop', prs = '60', seedArg = '1', mode = 'normal'] = process.argv.slice(2);
const app = APPS[name]!;
const seed = Number(seedArg);
const WORKERS = 6;
const PER_BASE = 10;
// Hard mode: more old defects, larger refactors, and pull requests that fix old defects as they add new ones.
const SIZE =
  mode === 'hard'
    ? { old: [15, 30], changes: [4, 10], fixes: [1, 3] }
    : { old: [4, 10], changes: [1, 4], fixes: [0, 0] };

interface Revision {
  clean: Files;
  violations: RawViolation[];
}

const browser = await chromium.launch();
const work = path.join(import.meta.dirname, '../.work', `${name}-${process.pid}`);
const original = tag(readSources(app));
const trials: Trial[] = [];
const failures: string[] = [];
const started = Date.now();

async function reformat(files: Files, rng: Rng): Promise<void> {
  const width = [70, 90, 120][range(rng, 0, 2)]!;
  for (const [file, code] of files) {
    if (file.endsWith('.tsx') && rng() < 0.7)
      files.set(file, await format(code, { parser: 'typescript', printWidth: width, singleQuote: true }));
  }
}

async function evaluate(files: Files, ids: Ids, worker: number): Promise<Revision> {
  return {
    clean: files,
    violations: await scan(app, browser, await bundle(app, files, ids, path.join(work, String(worker)))),
  };
}

// A group is one starting revision, with old defects in it, and several pull requests against it.
async function group(g: number, worker: number): Promise<void> {
  const rng = seeded(seed * 1000 + g);
  const start = new Map(original);
  apply(start, DEFECTS, range(rng, SIZE.old[0]!, SIZE.old[1]!), rng, `old${g}-`);
  const b = strip(start);
  let base: Revision;
  try {
    base = await evaluate(b.clean, b.ids, worker);
  } catch (e) {
    failures.push(`base ${g}: ${(e as Error).message.split('\n')[0]}`);
    return;
  }
  const known = new Set(base.violations.map(truthKey));

  for (let i = 0; i < PER_BASE && g * PER_BASE + i < Number(prs); i++) {
    const files = new Map(start);
    const changes = apply(files, HARMLESS, range(rng, SIZE.changes[0]!, SIZE.changes[1]!), rng, 'r');
    if (mode === 'hard')
      changes.push(...apply(files, FIXES, range(rng, SIZE.fixes[0]!, SIZE.fixes[1]!), rng, 'fix'));
    const defects = i % 2 ? apply(files, DEFECTS, range(rng, 1, 2), rng, 'inj') : [];
    const h = strip(files);
    if (rng() < 0.25) {
      await reformat(h.clean, rng);
      changes.push('reformat');
    }
    try {
      const head = await evaluate(h.clean, h.ids, worker);
      const truth = new Set(head.violations.map(truthKey).filter((k) => !known.has(k)));
      trials.push({
        id: `${g}.${i}`,
        changes,
        defects,
        truth: [...truth],
        old: new Set(head.violations.map(truthKey).filter((k) => known.has(k))).size,
        flagged: Object.fromEntries(
          MATCHERS.map((m) => [
            m.name,
            [
              ...new Set(
                m
                  .findNew(base.violations, head.violations, { base: base.clean, head: head.clean })
                  .map((v) => truthKey(v as RawViolation)),
              ),
            ],
          ]),
        ),
      });
    } catch (e) {
      failures.push(`${g}.${i} [${changes}]: ${(e as Error).message.split('\n')[0]}`);
    }
  }
}

const groups = Array.from({ length: Math.ceil(Number(prs) / PER_BASE) }, (_, i) => i);
await Promise.all(
  Array.from({ length: WORKERS }, async (_, w) => {
    for (let g = groups.shift(); g !== undefined; g = groups.shift()) await group(g, w);
  }),
);
await browser.close();
rmSync(work, { recursive: true, force: true });

trials.sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
const report = summarise(`${name}, ${mode}`, seed, trials, failures);
mkdirSync(path.join(import.meta.dirname, 'results'), { recursive: true });
const out = path.join(import.meta.dirname, 'results', `${name}-${mode}-seed${seed}`);
writeFileSync(out + '.json', JSON.stringify({ app: name, mode, seed, trials, failures }, null, 1) + '\n');
writeFileSync(out + '.md', report);
console.log(report);
console.log(`${Math.round((Date.now() - started) / 1000)} s`);
