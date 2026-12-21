import { execFile } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { createServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { a11yDiffSource } from '../src/index.ts';

const repo = path.join(import.meta.dirname, '..');
let dir: string;

const cli = (...args: string[]) =>
  new Promise<{ code: number; stdout: string; stderr: string }>((done) =>
    execFile(process.execPath, [path.join(repo, 'src/cli.ts'), ...args], { cwd: dir }, (e, stdout, stderr) =>
      done({ code: e ? Number(e.code) : 0, stdout, stderr }),
    ),
  );

/** Serves a copy of the shop after some edits, scans it and returns the snapshot file. */
async function scanShop(
  name: string,
  edits: [file: string, from: string, to: string][] = [],
): Promise<string> {
  const root = path.join(dir, name);
  cpSync(path.join(repo, 'examples/shop'), root, { recursive: true });
  for (const [file, from, to] of edits) {
    const full = path.join(root, file);
    const code = readFileSync(full, 'utf8').replaceAll('\r\n', '\n');
    if (!code.includes(from)) throw new Error(`${file} does not contain ${from}`);
    writeFileSync(full, code.replace(from, to));
  }
  const config = path.join(root, 'a11ydiff.config.ts');
  writeFileSync(config, readFileSync(config, 'utf8').replace('../../src/index.ts', '../../../src/index.ts'));
  const server = await createServer({
    root,
    configFile: false,
    logLevel: 'silent',
    cacheDir: path.join(dir, 'cache-' + name),
    server: { port: 0, hmr: false, watch: null },
    plugins: [a11yDiffSource(), react()],
  });
  await server.listen();
  try {
    const out = path.join(dir, name + '.json');
    const run = await cli('scan', '--config', config, '--url', server.resolvedUrls!.local[0]!, '--out', out);
    expect(run.stderr).toMatch(/with a source location/);
    expect(run.code).toBe(0);
    return out;
  } finally {
    await server.close();
  }
}

beforeAll(() => {
  mkdirSync(path.join(repo, '.work'), { recursive: true });
  dir = mkdtempSync(path.join(repo, '.work/e2e-'));
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('scan and compare on the shop', () => {
  it('passes a refactor, and reports a real regression with its place', { timeout: 60_000 }, async () => {
    const refactor: [string, string, string][] = [
      ['src/components/IconButton.tsx', '"icon-button"', '"round-button"'],
      ['src/styles.css', '.icon-button', '.round-button'],
      [
        'src/pages/CartPage.tsx',
        '<div className="lines">',
        '<p>Prices include tax.</p>\n      <div className="lines">',
      ],
      [
        'src/components/ProductCard.tsx',
        '<img className="thumb" src={PIXEL} />',
        '<div className="frame">\n        <img className="photo" src={PIXEL} />\n      </div>',
      ],
    ];
    const regression: [string, string, string][] = [
      ...refactor,
      [
        'src/components/Header.tsx',
        '<IconButton icon="search" label="Search" />',
        '<IconButton icon="search" />',
      ],
      [
        'src/pages/CheckoutPage.tsx',
        '<Field label="City" />',
        '<Field label="City" />\n          <input className="zip" />',
      ],
    ];
    const [base, clean, bad] = await Promise.all([
      scanShop('base'),
      scanShop('refactor', refactor),
      scanShop('regression', regression),
    ]);

    const ok = await cli('compare', base, clean);
    expect(ok.stdout).toContain('no new defects');
    expect(ok.stdout).toContain('0 fixed');
    expect(ok.code).toBe(0);

    const fail = await cli(
      'compare',
      base,
      bad,
      '--json',
      'out.json',
      '--repo',
      'https://example.test/blob/abc',
    );
    expect(fail.code).toBe(1);
    const { added, fixed } = JSON.parse(readFileSync(path.join(dir, 'out.json'), 'utf8'));
    expect(fixed).toEqual([]);
    expect(added).toMatchObject([
      {
        rule: 'button-name',
        src: 'src/components/IconButton.tsx:16:5',
        chain: [
          { name: 'IconButton', src: 'src/components/Header.tsx:23:9' },
          { name: 'Header' },
          { name: 'App' },
        ],
        states: ['catalog', 'cart', 'checkout', 'checkout, gift'],
      },
      { rule: 'label', src: 'src/pages/CheckoutPage.tsx:21:11', states: ['checkout', 'checkout, gift'] },
    ]);
    expect(fail.stdout).toContain('(https://example.test/blob/abc/src/components/Header.tsx#L23)');
    writeFileSync(path.join(repo, '.work/sample-report.md'), fail.stdout);
  });

  it('explains wrong input and exits with 2', async () => {
    writeFileSync(path.join(dir, 'x.json'), '{}');
    expect(await cli('compare', 'x.json', 'x.json')).toMatchObject({
      code: 2,
      stderr: 'a11ydiff: x.json is not an a11ydiff snapshot\n',
    });
    expect(await cli('compare', 'x.json')).toMatchObject({ code: 2 });
    expect((await cli('scan', '--config', 'missing.ts')).code).toBe(2);
  });
});
