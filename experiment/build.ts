import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import type { Browser } from 'playwright';
import { build } from 'vite';
import { collect, type RawViolation } from '../src/collect.ts';
import type { Files } from '../src/match/elements.ts';
import { a11yDiffSource } from '../src/plugin.ts';
import { ORIGIN, type App } from './apps.ts';
import { GT, truthPlugin, type Ids } from './truth.ts';

export function readSources(app: App): Files {
  const files: Files = new Map();
  const walk = (dir: string) => {
    for (const name of readdirSync(path.join(app.dir, dir)).sort()) {
      const file = dir + '/' + name;
      if (statSync(path.join(app.dir, file)).isDirectory()) walk(file);
      else files.set(file, readFileSync(path.join(app.dir, file), 'utf8').replaceAll('\r\n', '\n'));
    }
  };
  walk('src');
  return files;
}

/** Builds one revision in memory and returns its files by URL path. */
export async function bundle(
  app: App,
  files: Files,
  ids: Ids,
  workdir: string,
): Promise<Map<string, Uint8Array | string>> {
  rmSync(path.join(workdir, 'src'), { recursive: true, force: true });
  if (!existsSync(path.join(workdir, 'index.html'))) {
    mkdirSync(workdir, { recursive: true });
    cpSync(path.join(app.dir, 'index.html'), path.join(workdir, 'index.html'));
    const modules = path.join(app.dir, 'node_modules');
    symlinkSync(
      existsSync(modules) ? modules : path.join(import.meta.dirname, '../node_modules'),
      path.join(workdir, 'node_modules'),
      'junction',
    );
  }
  for (const [file, code] of files) {
    mkdirSync(path.dirname(path.join(workdir, file)), { recursive: true });
    writeFileSync(path.join(workdir, file), code);
  }
  const root = workdir.replaceAll('\\', '/');
  const relative = (id: string) => path.posix.relative(root, id.split('?')[0]!.replaceAll('\\', '/'));
  const result = await build({
    root: workdir,
    configFile: false,
    logLevel: 'silent',
    publicDir: false,
    plugins: [a11yDiffSource({ root: workdir }), truthPlugin(ids, relative), react()],
    build: { write: false, minify: false, reportCompressedSize: false },
  });
  const out = new Map<string, Uint8Array | string>();
  for (const f of (
    result as { output: { fileName: string; type: string; code?: string; source?: string | Uint8Array }[] }
  ).output) {
    out.set(f.fileName, f.type === 'chunk' ? f.code! : f.source!);
  }
  return out;
}

const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

/** Opens the build and scans every state. Throws when a state cannot be reached. */
export async function scan(
  app: App,
  browser: Browser,
  files: Map<string, Uint8Array | string>,
): Promise<RawViolation[]> {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    reducedMotion: 'reduce',
  });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(4000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route(ORIGIN + '**', (route) => {
      const name = new URL(route.request().url()).pathname.slice(1) || 'index.html';
      const body = files.get(name);
      if (body !== undefined)
        return route.fulfill({
          body: typeof body === 'string' ? body : Buffer.from(body),
          contentType: TYPES[path.extname(name)] ?? 'application/octet-stream',
        });
      const asset = path.join(app.dir, 'public', name);
      return existsSync(asset) ? route.fulfill({ path: asset }) : route.fulfill({ status: 404 });
    });
    await page.goto(ORIGIN);
    await page.waitForFunction(() => (document.getElementById('root')?.childElementCount ?? 0) > 0);
    const out: RawViolation[] = [];
    for (const [name, go] of app.states) {
      await go(page);
      await page.waitForTimeout(30);
      out.push(...(await collect(page, name, { extraAttr: GT })));
    }
    if (errors.length) throw new Error('page error: ' + errors[0]);
    return out;
  } finally {
    await context.close();
  }
}
