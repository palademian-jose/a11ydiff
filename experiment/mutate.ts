import _traverse from '@babel/traverse';
import { parse } from '@babel/parser';
import { listJsx, type JsxElement } from '../src/jsx.ts';
import type { Files } from '../src/match/elements.ts';
import { GT } from './truth.ts';

const traverse = ((_traverse as any).default ?? _traverse) as typeof _traverse;

export type Rng = () => number;

export function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)]!;
export const range = (rng: Rng, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));

/** Edits the files in place. Returns false when it found nothing to change. */
type Mutation = (files: Files, rng: Rng, id: () => string) => boolean;

interface Spot extends JsxElement {
  code: string;
  all: JsxElement[];
}

function spots(files: Files, want: (el: Spot) => boolean): Spot[] {
  const out: Spot[] = [];
  for (const [file, code] of files) {
    if (!file.endsWith('.tsx')) continue;
    const all = listJsx(code, file);
    for (const el of all) {
      const spot = { ...el, code, all };
      if (want(spot)) out.push(spot);
    }
  }
  return out;
}

const splice = (files: Files, s: Spot, start: number, end: number, text: string) =>
  files.set(s.file, s.code.slice(0, start) + text + s.code.slice(end));

const BLOCKS = new Set(['div', 'section', 'main', 'header', 'footer', 'aside', 'article', 'form']);
const parentOf = (s: Spot) => s.all[s.parent];
/** A direct child of a block element, where another block may stand. */
const inBlock = (s: Spot) => s.direct && BLOCKS.has(parentOf(s)?.tag ?? '');
const attr = (s: JsxElement, name: string) => s.attrs.find((a) => a.name === name);
const indent = (s: Spot) => /[ \t]*$/.exec(s.code.slice(0, s.start))![0];

function insertBefore(files: Files, s: Spot, jsx: string) {
  splice(files, s, s.start, s.start, jsx + '\n' + indent(s));
}

function staticClasses(files: Files): string[] {
  const names = spots(files, (s) => /^"[^"]+"$/.test(attr(s, 'className')?.value ?? '')).flatMap((s) =>
    attr(s, 'className')!.value.slice(1, -1).split(/\s+/),
  );
  return [...new Set(names)].filter(Boolean);
}

const WORDS = ['summary', 'details', 'extra', 'main', 'side', 'info', 'quick', 'large', 'inner', 'meta'];

// ---------------------------------------------------------------- harmless changes

const wrap: Mutation = (files, rng, id) => {
  const list = spots(files, inBlock);
  if (!list.length) return false;
  const s = pick(rng, list);
  const cls = rng() < 0.6 ? ` className="${pick(rng, WORDS)}-wrap"` : '';
  const pad = indent(s);
  const inner = s.code.slice(s.start, s.end).replace(/\n/g, '\n  ');
  splice(files, s, s.start, s.end, `<div ${GT}="${id()}"${cls}>\n${pad}  ${inner}\n${pad}</div>`);
  return true;
};

const renameClass: Mutation = (files, rng) => {
  const names = staticClasses(files);
  if (!names.length) return false;
  const old = pick(rng, names);
  const next = rng() < 0.5 ? `${old}-${pick(rng, WORDS)}` : `${pick(rng, WORDS)}-${pick(rng, WORDS)}`;
  if (names.includes(next)) return false;
  const word = new RegExp(`(?<![\\w-])${old}(?![\\w-])`, 'g');
  for (const [file, code] of files) {
    if (file.endsWith('.css'))
      files.set(file, code.replace(new RegExp(`\\.${old}(?![\\w-])`, 'g'), '.' + next));
    if (!file.endsWith('.tsx')) continue;
    let out = code;
    for (const el of listJsx(code, file).toReversed()) {
      const a = attr(el, 'className');
      if (!a) continue;
      const text = out.slice(a.start, a.end).replace(/(['"`])(.*?)\1/g, (m) => m.replace(word, next));
      out = out.slice(0, a.start) + text + out.slice(a.end);
    }
    files.set(file, out);
  }
  return true;
};

const addContent: Mutation = (files, rng, id) => {
  const list = spots(files, inBlock);
  if (!list.length) return false;
  const s = pick(rng, list);
  const word = pick(rng, WORDS);
  insertBefore(
    files,
    s,
    pick(rng, [
      `<p ${GT}="${id()}">New ${word} for this page.</p>`,
      `<div ${GT}="${id()}" className="${word}-row"><span ${GT}="${id()}">Updated ${word}</span></div>`,
      `<button ${GT}="${id()}" type="button">Show ${word}</button>`,
    ]),
  );
  return true;
};

const reorder: Mutation = (files, rng) => {
  const list = spots(files, (s) => inBlock(s) && !!nextSibling(s));
  if (!list.length) return false;
  const a = pick(rng, list);
  const b = nextSibling(a)!;
  const { code } = a;
  splice(
    files,
    a,
    a.start,
    b.end,
    code.slice(b.start, b.end) + code.slice(a.end, b.start) + code.slice(a.start, a.end),
  );
  return true;
};

const nextSibling = (s: Spot) => {
  const next = parentOf(s)
    ?.children.map((i) => s.all[i]!)
    .find((c) => c.start >= s.end);
  return next?.direct ? next : undefined;
};

const retag: Mutation = (files, rng) => {
  const swap: Record<string, string> = { div: 'section', section: 'div', p: 'div', span: 'b' };
  const list = spots(files, (s) => s.tag in swap && !s.selfClosing && !attr(s, 'role') && !attr(s, 'ref'));
  if (!list.length) return false;
  const s = pick(rng, list);
  const to = swap[s.tag]!;
  const body = s.code.slice(s.start, s.end);
  const n = s.tag.length;
  splice(files, s, s.start, s.end, `<${to}${body.slice(n + 1, body.lastIndexOf('</'))}</${to}>`);
  return true;
};

const reword: Mutation = (files, rng) => {
  const list = spots(
    files,
    (s) =>
      s.host && /\w{3}/.test(s.text) && !s.code.slice(s.openEnd, s.end).includes('{') && !s.children.length,
  );
  if (!list.length) return false;
  const s = pick(rng, list);
  const body = s.code.slice(s.openEnd, s.end);
  const next = body.replace(/\w{3,}/, (w) => pick(rng, ['Every', 'Your', 'Latest']) + ' ' + w.toLowerCase());
  splice(files, s, s.openEnd, s.end, next);
  return true;
};

const remove: Mutation = (files, rng) => {
  const list = spots(files, (s) => inBlock(s) && s.host && s.end - s.start < 300);
  if (!list.length) return false;
  const s = pick(rng, list);
  splice(files, s, s.start, s.end, '');
  return true;
};

/** Moves an element into a new component, in the same file or a new one. */
const extract: Mutation = (files, rng, id) => {
  const list = spots(
    files,
    (s) =>
      s.host &&
      s.children.length > 0 &&
      !attr(s, 'key') &&
      s.component !== '(module)' &&
      s.end - s.start < 2500,
  );
  for (let tries = 0; tries < 8 && list.length; tries++) {
    const s = pick(rng, list);
    const free = freeNames(s);
    if (!free) continue;
    const name = `${pick(rng, ['Part', 'Block', 'Area', 'View'])}${pick(rng, ['Left', 'Top', 'Inner', 'Body'])}${range(rng, 100, 999)}`;
    const props = free.local.join(', ');
    const call = `<${name} ${GT}="ref-${id()}"${free.local.map((n) => ` ${n}={${n}}`).join('')} />`;
    const pad = indent(s);
    const jsx = s.code.slice(s.start, s.end).replaceAll('\n' + pad, '\n    ');
    const fn = `function ${name}({ ${props} }: any) {\n  return (\n    ${jsx}\n  );\n}\n`;
    const rest = s.code.slice(0, s.start) + call + s.code.slice(s.end);
    if (rng() < 0.5 && free.moduleLocal.length === 0) {
      const dir = s.file.slice(0, s.file.lastIndexOf('/') + 1);
      files.set(`${dir}${name}.tsx`, `${free.imports.join('\n')}\n\nexport ${fn}`);
      files.set(s.file, `import { ${name} } from './${name}';\n${rest}`);
    } else {
      files.set(s.file, `${rest}\n${fn}`);
    }
    return true;
  }
  return false;
};

function freeNames(s: Spot) {
  const ast = parse(s.code, { sourceType: 'module', plugins: ['jsx', 'typescript'] });
  const local = new Set<string>();
  const moduleLocal = new Set<string>();
  const imports = new Set<string>();
  let ok = true;
  traverse(
    ast as never,
    {
      'Identifier|JSXIdentifier'(path: any) {
        const { node } = path;
        if (node.start < s.start || node.end > s.end) return;
        if (
          path.isJSXIdentifier()
            ? path.parentPath.isJSXAttribute() || path.parentPath.isJSXClosingElement()
            : !path.isReferencedIdentifier()
        )
          return;
        const binding = path.scope.getBinding(node.name);
        if (!binding || (binding.identifier.start >= s.start && binding.identifier.end <= s.end)) return;
        if (binding.kind === 'module') {
          const spec = binding.path.node;
          const from = binding.path.parent.source.value;
          const what =
            spec.type === 'ImportDefaultSpecifier'
              ? node.name
              : spec.type === 'ImportNamespaceSpecifier'
                ? `* as ${node.name}`
                : `{ ${spec.imported.name === node.name ? node.name : `${spec.imported.name} as ${node.name}`} }`;
          imports.add(`import ${what} from '${from}';`);
        } else if (binding.scope.path.isProgram()) moduleLocal.add(node.name);
        else if (path.isJSXIdentifier() || ['key', 'ref', 'children'].includes(node.name)) ok = false;
        else local.add(node.name);
      },
    } as never,
  );
  return ok ? { local: [...local], moduleLocal: [...moduleLocal], imports: [...imports] } : null;
}

export const HARMLESS: Record<string, Mutation> = {
  wrap,
  renameClass,
  addContent,
  reorder,
  retag,
  reword,
  remove,
  extract,
};

// ---------------------------------------------------------------- accessibility defects

const dropLabel: Mutation = (files, rng) => {
  const names = ['aria-label', 'alt', 'htmlFor', 'label'];
  const list = spots(files, (s) => names.some((n) => attr(s, n)));
  if (!list.length) return false;
  const s = pick(rng, list);
  const a = attr(
    s,
    names.find((n) => attr(s, n))!,
  )!;
  splice(files, s, a.start, a.end, '');
  return true;
};

const badElement: Mutation = (files, rng, id) => {
  const list = spots(files, inBlock);
  if (!list.length) return false;
  const classes = staticClasses(files);
  const cls = () => (classes.length && rng() < 0.7 ? ` className="${pick(rng, classes)}"` : '');
  const size = pick(rng, [16, 24, 40]);
  insertBefore(
    files,
    pick(rng, list),
    pick(rng, [
      `<img ${GT}="${id()}"${cls()} src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" width="${size}" height="${size}" />`,
      `<button ${GT}="${id()}" type="button"${cls()}><svg ${GT}="${id()}" width="16" height="16" aria-hidden="true" /></button>`,
      `<input ${GT}="${id()}" type="text"${cls()} />`,
      `<a ${GT}="${id()}" href="#${pick(rng, WORDS)}"${cls()}><svg ${GT}="${id()}" width="16" height="16" aria-hidden="true" /></a>`,
      `<select ${GT}="${id()}"${cls()}><option ${GT}="${id()}">${pick(rng, WORDS)}</option></select>`,
    ]),
  );
  return true;
};

const lowContrast: Mutation = (files, rng) => {
  const list = spots(
    files,
    (s) =>
      s.host &&
      ['p', 'span', 'h1', 'h2', 'h3', 'strong', 'label', 'summary'].includes(s.tag) &&
      !attr(s, 'style'),
  );
  if (!list.length) return false;
  const s = pick(rng, list);
  splice(
    files,
    s,
    s.nameEnd,
    s.nameEnd,
    ` style={{ color: '#${pick(rng, ['b5b5b5', 'c2c2c2', 'aebbb0'])}', background: '#fff' }}`,
  );
  return true;
};

const badRole: Mutation = (files, rng) => {
  const list = spots(files, (s) => ['div', 'section', 'p'].includes(s.tag) && !attr(s, 'role'));
  if (!list.length) return false;
  const s = pick(rng, list);
  splice(files, s, s.nameEnd, s.nameEnd, ` role="${pick(rng, ['card', 'panel', 'box'])}"`);
  return true;
};

export const DEFECTS: Record<string, Mutation> = { dropLabel, badElement, lowContrast, badRole };

/** Deletes an element that a seeded old defect added, as a developer who fixes one would. */
export const FIXES: Record<string, Mutation> = {
  removeOld: (files, rng) => {
    const list = spots(files, (s) => s.direct && !!attr(s, GT)?.value.startsWith('"old'));
    if (!list.length) return false;
    const s = pick(rng, list);
    splice(files, s, s.start, s.end, '');
    return true;
  },
};

/** Applies `count` random mutations of the given set and returns their names. */
export function apply(
  files: Files,
  set: Record<string, Mutation>,
  count: number,
  rng: Rng,
  prefix: string,
): string[] {
  const done: string[] = [];
  let n = 0;
  for (let tries = 0; done.length < count && tries < count * 5; tries++) {
    const name = pick(rng, Object.keys(set));
    if (set[name]!(files, rng, () => `${prefix}${n++}`)) done.push(name);
  }
  return done;
}
