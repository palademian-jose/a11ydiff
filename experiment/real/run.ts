// Usage: node experiment/real/run.ts [case id ...]
// Scans real commits of open-source apps. A regression case reverses an accessibility fix: the base is
// the fix and the head is its parent. A control case is an ordinary commit that should add nothing.
// The cases are in cases.json. The repositories are cloned into A11YDIFF_WORK (default .work/real), and
// their Vite configs run, so use a machine or container where that is safe. Saved snapshots are reused;
// set RESCAN=1 to scan again. Then:
//   node experiment/real/label.ts      labels what it can, and lists groups that need manual.json
//   node experiment/real/summary.ts    scores the matchers and writes results/summary.md
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Violation } from '../../src/collect.ts';
import type { Files } from '../../src/match/elements.ts';
import { listJsx } from '../../src/jsx.ts';
import { MATCHERS } from '../../src/match/matchers.ts';
import { takeSnapshot, type Config, type Snapshot } from '../../src/snapshot.ts';

export interface StateSpec {
  name: string;
  path?: string;
  /** Clicks the first element with this exact text. */
  click?: string;
  /** Clicks the first element with this role and name. */
  role?: [string, string];
}

export interface Case {
  id: string;
  kind: 'regression' | 'control';
  /**
   * Controls only. `small`: one ordinary commit per project, chosen by hand. `tuned` and `held`: from the
   * 60 commits before the fix, the first and the next two that change the most lines of existing JSX.
   * Errors on `tuned` led to changes in the matcher. `held` was scanned after the last change.
   */
  set?: 'small' | 'tuned' | 'held';
  repo: string;
  dir: string;
  pm: 'npm' | 'pnpm' | 'yarn';
  base: string;
  head: string;
  states: StateSpec[];
  /** Folders with JSX, relative to dir. Default: src. */
  sources?: string[];
  note?: string;
}

const HERE = import.meta.dirname;
const ROOT = path.resolve(HERE, '../..');
const WORK = process.env.A11YDIFF_WORK ?? path.join(ROOT, '.work', 'real');
const OUT = path.join(HERE, 'results');
const CASES: Case[] = JSON.parse(readFileSync(path.join(HERE, 'cases.json'), 'utf8'));

function run(cmd: string, args: string[], cwd: string, allowFail = false): string {
  // npm and npx are .cmd files on Windows and need a shell. Git must not get one: cmd.exe drops the
  // caret of `sha^`, and the case would compare a commit with itself.
  const r = spawnSync(cmd, args, {
    cwd,
    encoding: 'utf8',
    shell: process.platform === 'win32' && cmd !== 'git',
    maxBuffer: 1 << 28,
  });
  if (r.status !== 0 && !allowFail)
    throw new Error(`${cmd} ${args.join(' ')} failed in ${cwd}:\n${(r.stderr || r.stdout).slice(-2000)}`);
  return r.status === 0 ? r.stdout : '';
}

const repoOf = (c: Case) => path.join(WORK, c.repo.replace('/', '__'));

function checkout(c: Case, ref: string): string {
  const repo = repoOf(c);
  if (!existsSync(repo)) {
    mkdirSync(WORK, { recursive: true });
    run(
      'git',
      [
        '-c',
        'core.longpaths=true',
        'clone',
        '--quiet',
        '--filter=blob:none',
        `https://github.com/${c.repo}.git`,
        repo,
      ],
      WORK,
    );
  }
  run('git', ['-c', 'core.longpaths=true', 'checkout', '--quiet', '--force', ref], repo);
  const at = resolve(c, 'HEAD');
  if (at !== resolve(c, ref)) throw new Error(`${ref} was not checked out, but ${at}`);
  return repo;
}

const resolve = (c: Case, ref: string) =>
  run('git', ['rev-parse', '--verify', `${ref}^{commit}`], repoOf(c)).trim();

const LOCKS = ['package-lock.json', 'pnpm-lock.yaml', 'yarn.lock'];

/** Installs without lifecycle scripts, and only when the manifest or the lock file changed. */
function install(c: Case, app: string): void {
  const stamp = ['package.json', ...LOCKS]
    .map((f) => path.join(app, f))
    .filter(existsSync)
    .map((f) => readFileSync(f, 'utf8'))
    .join('\0');
  const marker = path.join(app, 'node_modules', '.a11ydiff-install');
  if (existsSync(marker) && readFileSync(marker, 'utf8') === stamp) return;
  const tries: [string, string[]][] =
    c.pm === 'pnpm'
      ? [
          ['pnpm', ['install', '--frozen-lockfile', '--ignore-scripts']],
          ['pnpm', ['install', '--no-frozen-lockfile', '--ignore-scripts']],
        ]
      : c.pm === 'yarn'
        ? [['npx', ['--yes', 'yarn@1', 'install', '--frozen-lockfile', '--ignore-scripts']]]
        : [
            ['npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund']],
            ['npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund', '--legacy-peer-deps']],
            ['npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund', '--legacy-peer-deps']],
          ];
  let last: unknown;
  for (const [cmd, args] of tries) {
    try {
      run(cmd, args, app);
      writeFileSync(marker, stamp);
      return;
    } catch (e) {
      last = e;
    }
  }
  throw last;
}

/** A Vite config that loads the project's own config and puts the a11ydiff plugin first. */
function wrapViteConfig(app: string): string {
  const own = ['vite.config.ts', 'vite.config.mts', 'vite.config.js', 'vite.config.mjs'].find((f) =>
    existsSync(path.join(app, f)),
  );
  if (!own) throw new Error(`no vite config in ${app}`);
  const plugin = pathToFileURL(path.join(ROOT, 'dist/index.js')).href;
  const file = path.join(app, 'a11ydiff.vite.config.mjs');
  writeFileSync(
    file,
    `import own from './${own}';
const plugin = ${JSON.stringify(plugin)};
export default async (env) => {
  const config = typeof own === 'function' ? await own(env) : await own;
  const { a11yDiffSource } = await import(plugin);
  return { ...config, plugins: [a11yDiffSource(), ...(config.plugins ?? [])] };
};
`,
  );
  return file;
}

/** A port that is free now. Windows reserves some ranges, so a fixed port can be refused. */
function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as { port: number };
      server.close(() => resolve(port));
    });
  });
}

async function serve(app: string, config: string, port: number): Promise<ChildProcess> {
  const vite = path.join(app, 'node_modules', 'vite', 'bin', 'vite.js');
  const child = spawn(
    process.execPath,
    [vite, '--config', config, '--port', String(port), '--strictPort', '--host', '127.0.0.1'],
    {
      cwd: app,
      env: { ...process.env, A11YDIFF: '1', BROWSER: 'none' },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  let log = '';
  child.stdout!.on('data', (d) => (log += d));
  child.stderr!.on('data', (d) => (log += d));
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null) throw new Error(`vite exited:\n${log.slice(-2000)}`);
    try {
      const r = await fetch(`http://127.0.0.1:${port}/`);
      if (r.ok) return child;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  stop(child);
  throw new Error(`vite did not answer:\n${log.slice(-2000)}`);
}

function stop(child: ChildProcess): void {
  if (child.exitCode !== null) return;
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F']);
  else child.kill('SIGTERM');
}

/** What a scan saw, so that a page that did not render cannot count as one without violations. */
export interface Render {
  state: string;
  /** Elements written in the app's own source. */
  elements: number;
  errors: string[];
}

function scanConfig(c: Case, app: string, port: number, side: string, renders: Render[]): Config {
  return {
    url: `http://127.0.0.1:${port}`,
    root: app,
    sources: c.sources,
    states: c.states.map((s) => ({
      name: s.name,
      path: s.path,
      run: async (page) => {
        if (s.click) await page.getByText(s.click, { exact: true }).first().click();
        if (s.role)
          await page
            .getByRole(s.role[0] as 'button', { name: s.role[1] })
            .first()
            .click();
        await page.waitForTimeout(800);
        const elements = await page.locator('[data-a11y-src]').count();
        const errors = (await page.pageErrors()).map((e) => redact(e.message.slice(0, 200)));
        renders.push({ state: s.name, elements, errors });
        const shot = `${c.id}.${side}.${renders.length}.jpg`;
        await page.screenshot({ path: path.join(WORK, 'screens', shot), type: 'jpeg', quality: 50 });
      },
    })),
  };
}

/** Scans one commit. The first scan warms Vite's dependency cache and is thrown away. */
type Shot = Snapshot & { renders: Render[] };

async function scanCommit(c: Case, sha: string, side: string, times: number): Promise<Shot[]> {
  const port = await freePort();
  const repo = checkout(c, sha);
  const app = path.join(repo, c.dir);
  install(c, app);
  const server = await serve(app, wrapViteConfig(app), port);
  try {
    const scan = async (): Promise<Shot> => {
      const renders: Render[] = [];
      return { ...(await takeSnapshot(scanConfig(c, app, port, side, renders))), renders };
    };
    // A cold start can be slow. If something is really wrong, the next scan says so.
    await scan().catch(() => {});
    const shots: Shot[] = [];
    for (let i = 0; i < times; i++) shots.push(await scan());
    return shots;
  } finally {
    stop(server);
  }
}

/** Lines of the head revision that the change added or altered, per file relative to the app. */
function changedLines(c: Case): Map<string, Set<number>> {
  const repo = path.join(WORK, c.repo.replace('/', '__'));
  const diff = run('git', ['diff', '--unified=0', '--no-color', c.base, c.head, '--', c.dir], repo);
  const out = new Map<string, Set<number>>();
  let file = '';
  for (const line of diff.split('\n')) {
    const f = /^\+\+\+ b\/(.*)$/.exec(line);
    if (f) {
      file = path.posix.relative(c.dir === '.' ? '' : c.dir.replaceAll('\\', '/'), f[1]!);
      continue;
    }
    const h = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/.exec(line);
    if (h && file) {
      const start = Number(h[1]);
      const n = h[2] === undefined ? 1 : Number(h[2]);
      const set = out.get(file) ?? new Set();
      // A pure deletion has no head lines. It sits between line `start` and the next one.
      if (n === 0) set.add(start).add(start + 1);
      else for (let i = 0; i < n; i++) set.add(start + i);
      out.set(file, set);
    }
  }
  return out;
}

/** The results are committed, so the projects' contact addresses are left out of them. */
const redact = (s: string) => s.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]');

const brief = (v: Violation) => ({
  state: v.state,
  rule: v.rule,
  selector: redact(v.selector),
  src: v.src,
  chain: v.chain.map((s) => `${s.src} (${s.name})`),
  html: redact(v.html.slice(0, 160)),
});

/** True when the change touched the opening tag of the element or of one of its call sites. */
function onChangedLine(v: Violation, lines: Map<string, Set<number>>, head: Files): boolean {
  return [v.src, ...v.chain.map((s) => s.src)].some((loc) => {
    if (!loc) return false;
    const file = loc.split(':')[0]!;
    const changed = lines.get(file);
    const code = head.get(file);
    if (!changed || !code) return false;
    const el = listJsx(code, file).find((e) => e.loc === loc);
    if (!el) return false;
    const last = el.line + (code.slice(el.openStart, el.openEnd).match(/\n/g)?.length ?? 0);
    for (let l = el.line; l <= last; l++) if (changed.has(l)) return true;
    return false;
  });
}

async function runCase(c: Case): Promise<void> {
  const started = Date.now();
  // Snapshots hold the projects' source, so they stay in the work folder and out of the repository.
  const shots = path.join(WORK, 'snapshots');
  const saved = (side: string) => path.join(shots, `${c.id}.${side}.json`);
  let base: Shot | undefined, base2: Shot | undefined, head: Shot | undefined;
  if (!process.env.RESCAN && ['base', 'base2', 'head'].every((s) => existsSync(saved(s)))) {
    [base, base2, head] = ['base', 'base2', 'head'].map((s) => JSON.parse(readFileSync(saved(s), 'utf8')));
  } else {
    [base, base2] = await scanCommit(c, c.base, 'base', 2);
    [head] = await scanCommit(c, c.head, 'head', 1);
    mkdirSync(shots, { recursive: true });
    for (const [side, s] of [
      ['base', base],
      ['base2', base2],
      ['head', head],
    ] as const)
      writeFileSync(saved(side), JSON.stringify(s) + '\n');
  }
  const files = (s: Snapshot): Files => new Map(Object.entries(s.files));
  const lines = changedLines(c);
  if (!lines.size) throw new Error('the base and the head are the same');
  const result = {
    id: c.id,
    kind: c.kind,
    set: c.set,
    repo: c.repo,
    base: resolve(c, c.base),
    head: resolve(c, c.head),
    seconds: Math.round((Date.now() - started) / 1000),
    counts: { base: base!.violations.length, base2: base2!.violations.length, head: head!.violations.length },
    located: {
      base: base!.violations.filter((v) => v.src || v.chain.length).length,
      head: head!.violations.filter((v) => v.src || v.chain.length).length,
    },
    renders: { base: base!.renders, head: head!.renders },
    changed: Object.fromEntries([...lines].map(([f, s]) => [f, [...s]])),
    matchers: Object.fromEntries(
      MATCHERS.map((m) => {
        const flaky = m.findNew(base!.violations, base2!.violations, {
          base: files(base!),
          head: files(base2!),
        });
        const added = m.findNew(base!.violations, head!.violations, {
          base: files(base!),
          head: files(head!),
        });
        return [
          m.name,
          {
            flaky: flaky.map(brief),
            added: added.map((v) => ({ ...brief(v), onChangedLine: onChangedLine(v, lines, files(head!)) })),
          },
        ];
      }),
    ),
  };
  mkdirSync(OUT, { recursive: true });
  writeFileSync(path.join(OUT, `${c.id}.json`), JSON.stringify(result, null, 2) + '\n');
  const src = result.matchers['source']!;
  console.log(
    `${c.id}: ${result.counts.base} -> ${result.counts.head} violations, source reports ${src.added.length} new ` +
      `(${src.added.filter((a) => a.onChangedLine).length} on changed lines), ${src.flaky.length} flaky, ${result.seconds}s`,
  );
}

const wanted = process.argv.slice(2);
const todo = wanted.length ? CASES.filter((c) => wanted.includes(c.id)) : CASES;
for (const c of todo) {
  // Nothing of an earlier run may stand in for a case that fails now.
  for (const end of ['json', 'error.txt']) rmSync(path.join(OUT, `${c.id}.${end}`), { force: true });
  try {
    await runCase(c);
  } catch (e) {
    console.log(`${c.id}: FAILED ${(e as Error).message.split('\n').slice(0, 12).join('\n')}`);
    mkdirSync(OUT, { recursive: true });
    writeFileSync(path.join(OUT, `${c.id}.error.txt`), String((e as Error).stack ?? e));
  }
}
