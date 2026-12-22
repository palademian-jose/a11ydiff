import { realpathSync } from 'node:fs';
import path from 'node:path';
import MagicString from 'magic-string';
import { acceptsProps, listJsx } from './jsx.ts';

export const SRC_ATTR = 'data-a11y-src';

export interface PluginOptions {
  /** Paths in the attribute are relative to this folder. Default: the Vite root. */
  root?: string;
}

/**
 * Adds `data-a11y-src="file:line:col|Component|tag"` to every JSX element. It is the last attribute, so
 * a spread of the caller's props cannot replace it. Use it only in the build that is scanned.
 */
export function annotate(code: string, file: string) {
  const s = new MagicString(code);
  for (const el of listJsx(code, file)) {
    if (!acceptsProps(el.tag)) continue;
    s.appendLeft(el.insertAt, ` ${SRC_ATTR}="${el.loc}|${el.component}|${el.tag}"`);
  }
  return { code: s.toString(), map: s.generateMap({ hires: true }) };
}

/**
 * The name of a file as the disk spells it. On Windows and macOS an import with other capitals finds the
 * file, and Vite names the module as the import spelled it. Locations must use the name that a scan reads
 * from the disk, or they would point at no file.
 */
export function onDisk(file: string): string {
  try {
    return realpathSync.native(file);
  } catch {
    return file;
  }
}

/** Vite plugin. Put it before the React plugin. */
export function a11yDiffSource(options: PluginOptions = {}) {
  let root = options.root;
  return {
    name: 'a11ydiff-source',
    enforce: 'pre' as const,
    configResolved(config: { root: string }) {
      root ??= config.root;
    },
    transform(code: string, id: string) {
      const file = id.split('?')[0]!;
      if (!/\.[jt]sx$/.test(file) || file.includes('/node_modules/')) return null;
      return annotate(code, path.relative(onDisk(root!), onDisk(file)).replaceAll('\\', '/'));
    },
  };
}
