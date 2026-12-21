import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, type Page } from 'playwright';
import { collect, type Violation } from './collect.ts';
import type { Files } from './match/elements.ts';

export interface Config {
  /** Address of the running app. `--url` replaces it. */
  url?: string;
  /** The Vite root. Locations are relative to it. Default: the folder of the config file. */
  root?: string;
  /** Folders with JSX, relative to the root. Default: `src`. */
  sources?: string[];
  /** axe tags. Default: WCAG 2.0 to 2.2, levels A and AA. */
  tags?: string[];
  states: State[];
}

export interface State {
  name: string;
  /** Opens this path first. Without it, the state continues from the one before. */
  path?: string;
  /** Brings the page into the state, for example by opening a dialog. */
  run?: (page: Page) => Promise<unknown>;
}

/** The result of a scan. It carries the source, so two scans can be compared anywhere. */
export interface Snapshot {
  version: 1;
  violations: Violation[];
  files: Record<string, string>;
}

export const defineConfig = (config: Config): Config => config;

export async function loadConfig(file: string): Promise<Config> {
  const full = path.resolve(file);
  const config = ((await import(pathToFileURL(full).href)) as { default?: Config }).default;
  if (!config?.states?.length) throw new Error(`${file} must have a default export with at least one state`);
  const names = config.states.map((s) => s.name);
  if (new Set(names).size !== names.length) throw new Error(`${file} has two states with the same name`);
  return { ...config, root: path.resolve(path.dirname(full), config.root ?? '.') };
}

export async function takeSnapshot(config: Config): Promise<Snapshot> {
  if (!config.url) throw new Error('No address to scan. Set `url` in the config or pass --url.');
  const browser = await chromium.launch();
  try {
    // Without animations a scan does not depend on when it starts.
    const context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    const violations: Violation[] = [];
    for (const [i, state] of config.states.entries()) {
      try {
        if (state.path !== undefined || i === 0) {
          const url = new URL(state.path ?? '', config.url).href;
          // A change of only the hash does not load the page again.
          await page.goto('about:blank');
          await page.goto(url, { waitUntil: 'networkidle' });
        }
        await state.run?.(page);
      } catch (e) {
        throw new Error(`Could not reach state "${state.name}": ${(e as Error).message}`);
      }
      violations.push(...(await collect(page, state.name, { tags: config.tags })));
    }
    return { version: 1, violations, files: Object.fromEntries(readSources(config)) };
  } finally {
    await browser.close();
  }
}

function readSources(config: Config): Files {
  const root = config.root ?? process.cwd();
  const files: Files = new Map();
  const walk = (dir: string): void => {
    for (const name of readdirSync(path.join(root, dir)).sort()) {
      const file = path.posix.join(dir, name);
      if (name === 'node_modules') continue;
      if (statSync(path.join(root, file)).isDirectory()) walk(file);
      else if (/\.[jt]sx$/.test(name)) files.set(file, readFileSync(path.join(root, file), 'utf8'));
    }
  };
  for (const dir of config.sources ?? ['src']) walk(dir);
  return files;
}

export function parseSnapshot(text: string, name: string): Snapshot {
  const s = JSON.parse(text) as Snapshot;
  if (s.version !== 1 || !Array.isArray(s.violations)) throw new Error(`${name} is not an a11ydiff snapshot`);
  return s;
}
