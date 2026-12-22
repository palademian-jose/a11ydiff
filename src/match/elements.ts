import { diffArrays } from 'diff';
import { listJsx, type JsxElement } from '../jsx.ts';

/** Source files of one revision, by path. */
export type Files = Map<string, string>;

export interface ElementMap {
  /** Head location for each base element that still exists. */
  toHead: Map<string, string>;
  /** Components defined in each revision. */
  baseComponents: Set<string>;
  headComponents: Set<string>;
}

/** Confident pairs are linked first, because they are evidence for the pairs around them. */
const ROUNDS = [0.8, 0.65, 0.55];

/**
 * Finds which JSX element in the head revision is which element of the base revision.
 *
 * 1. Subtrees that are unique and identical apart from whitespace, largest first. This follows code
 *    that was moved, wrapped or extracted to another file.
 * 2. Elements that start on lines the line diff keeps.
 * 3. Calls of a component that each revision calls once.
 * 4. The rest by similarity of attributes, text, neighbours and place, most similar first.
 */
export function mapElements(base: Files, head: Files): ElementMap {
  const b = parseAll(base);
  const h = parseAll(head);
  const toHead = new Map<Item, Item>();
  const toBase = new Map<Item, Item>();
  const link = (x: Item, y: Item) => {
    if (toHead.has(x) || toBase.has(y)) return;
    toHead.set(x, y);
    toBase.set(y, x);
  };

  matchSubtrees(b, h, link, toHead, toBase);
  matchLines(base, head, b, h, link, toHead, toBase);
  matchSingleCalls(b, h, link);
  matchSimilar(b, h, link, toHead, toBase);

  return {
    toHead: new Map([...toHead].map(([x, y]) => [x.el.loc, y.el.loc])),
    baseComponents: components(base, b),
    headComponents: components(head, h),
  };
}

interface Item {
  el: JsxElement;
  parent: Item | null;
  children: Item[];
  size: number;
}

function parseAll(files: Files): Item[] {
  const all: Item[] = [];
  for (const [file, code] of files) {
    if (!/\.[jt]sx$/.test(file)) continue;
    const items: Item[] = listJsx(code, file).map((el) => ({ el, parent: null, children: [], size: 1 }));
    for (const it of items) {
      it.parent = items[it.el.parent] ?? null;
      it.children = it.el.children.map((i) => items[i]!);
    }
    for (const it of items.toReversed()) it.size = 1 + it.children.reduce((n, c) => n + c.size, 0);
    all.push(...items);
  }
  return all;
}

function components(files: Files, items: Item[]): Set<string> {
  const names = new Set(items.map((i) => i.el.component));
  // A component that renders no JSX of its own still counts as defined.
  for (const code of files.values()) {
    for (const m of code.matchAll(/\b(?:function|class|const|let)\s+([A-Z]\w*)/g)) names.add(m[1]!);
  }
  return names;
}

type Link = (x: Item, y: Item) => void;

function matchSubtrees(b: Item[], h: Item[], link: Link, toHead: Map<Item, Item>, toBase: Map<Item, Item>) {
  const count = (items: Item[]) => {
    const m = new Map<string, Item[]>();
    for (const i of items) {
      const list = m.get(i.el.norm);
      if (list) list.push(i);
      else m.set(i.el.norm, [i]);
    }
    return m;
  };
  const inHead = count(h);
  const unique = [...count(b)]
    .filter(([norm, list]) => list.length === 1 && inHead.get(norm)?.length === 1)
    .map(([norm, list]) => [list[0]!, inHead.get(norm)![0]!] as const)
    .sort((x, y) => y[0].size - x[0].size);
  const both = (x: Item, y: Item): void => {
    link(x, y);
    x.children.forEach((c, i) => y.children[i] && both(c, y.children[i]!));
  };
  for (const [x, y] of unique) if (!toHead.has(x) && !toBase.has(y)) both(x, y);
}

function matchLines(
  base: Files,
  head: Files,
  b: Item[],
  h: Item[],
  link: Link,
  toHead: Map<Item, Item>,
  toBase: Map<Item, Item>,
) {
  for (const [file, before] of base) {
    const after = head.get(file);
    if (after === undefined || !/\.[jt]sx$/.test(file)) continue;
    const lines = (s: string) => s.split('\n').map((l) => l.trim());
    const kept = new Map<number, number>();
    let i = 1;
    let j = 1;
    for (const part of diffArrays(lines(before), lines(after))) {
      const n = part.value.length;
      if (part.added) j += n;
      else if (part.removed) i += n;
      else for (let k = 0; k < n; k++) kept.set(i++, j++);
    }
    const at = new Map<string, Item[]>();
    for (const y of h) {
      if (y.el.file !== file) continue;
      const key = y.el.line + ' ' + y.el.tag;
      at.set(key, [...(at.get(key) ?? []), y]);
    }
    const seen = new Map<string, number>();
    for (const x of b) {
      if (x.el.file !== file) continue;
      const key = x.el.line + ' ' + x.el.tag;
      const nth = seen.get(key) ?? 0;
      seen.set(key, nth + 1);
      const line = kept.get(x.el.line);
      const y = line === undefined ? undefined : at.get(line + ' ' + x.el.tag)?.[nth];
      if (y && !toHead.has(x) && !toBase.has(y)) link(x, y);
    }
  }
}

function matchSingleCalls(b: Item[], h: Item[], link: Link) {
  const calls = (items: Item[]) =>
    Map.groupBy(
      items.filter((i) => !i.el.host),
      (i) => i.el.tag,
    );
  const inHead = calls(h);
  for (const [tag, list] of calls(b)) {
    const other = inHead.get(tag);
    if (list.length === 1 && other?.length === 1) link(list[0]!, other[0]!);
  }
}

function matchSimilar(b: Item[], h: Item[], link: Link, toHead: Map<Item, Item>, toBase: Map<Item, Item>) {
  const baseUp = outerFinder(b, toHead);
  const headUp = outerFinder(h, toBase);
  for (const min of ROUNDS) {
    const left = b.filter((x) => !toHead.has(x)).map((x) => [x, baseUp(x)] as const);
    const right = h.filter((y) => !toBase.has(y)).map((y) => [y, headUp(y)] as const);
    const pairs: [number, Item, Item][] = [];
    for (const [x, xUp] of left) {
      for (const [y, yUp] of right) {
        const s = similarity(x, y, toHead, xUp ? toHead.get(xUp) === yUp : !yUp);
        if (s >= min) pairs.push([s, x, y]);
      }
    }
    pairs.sort((p, q) => q[0] - p[0]);
    for (const [, x, y] of pairs) link(x, y);
  }
}

/**
 * Returns a function that finds the nearest matched element around an element. It looks through new
 * wrappers, and from the root of a component that is used once to the place where it is used.
 */
function outerFinder(items: Item[], matched: Map<Item, Item>): (item: Item) => Item | null {
  const calls = Map.groupBy(
    items.filter((i) => !i.el.host),
    (i) => i.el.tag,
  );
  const up = (i: Item): Item | null => {
    if (i.parent) return i.parent;
    const sites = calls.get(i.el.component);
    return sites?.length === 1 ? sites[0]! : null;
  };
  return (item) => {
    const seen = new Set<Item>([item]);
    let at = up(item);
    while (at && !matched.has(at) && !seen.has(at)) {
      seen.add(at);
      at = up(at);
    }
    return at && matched.has(at) ? at : null;
  };
}

function similarity(x: Item, y: Item, toHead: Map<Item, Item>, samePlace: boolean): number {
  if (x.el.host !== y.el.host) return 0;
  // The import may be renamed, or its path may change when a file moves, but not both at once.
  const sameTag = x.el.tag === y.el.tag || x.el.ref === y.el.ref;
  // A component call never turns into a call of another component.
  if (!x.el.host && !sameTag) return 0;
  const kids = x.children.length + y.children.length;
  const sharedKids = x.children.filter((c) => toHead.get(c)?.parent === y).length;
  const parts: [weight: number, score: number][] = [
    [2, sameTag ? 1 : 0],
    [3, jaccard(attrSet(x.el), attrSet(y.el))],
    [1, x.el.component === y.el.component ? 1 : 0],
    [1, x.el.file === y.el.file ? 1 : 0],
    [3, samePlace ? 1 : 0],
  ];
  if (x.el.text || y.el.text)
    parts.push([2, x.el.text === y.el.text ? 1 : jaccard(words(x.el), words(y.el))]);
  if (kids) parts.push([3, (2 * sharedKids) / kids]);
  const total = parts.reduce((n, [w]) => n + w, 0);
  const score = parts.reduce((n, [w, s]) => n + w * s, 0) / total;
  return x.el.norm === y.el.norm ? (1 + score) / 2 : score;
}

/** Each element is compared with many others, so its sets are built once. */
function once<K extends WeakKey, V>(make: (key: K) => V): (key: K) => V {
  const made = new WeakMap<K, V>();
  return (key) => {
    let value = made.get(key);
    if (value === undefined) made.set(key, (value = make(key)));
    return value;
  };
}

const words = once((el: JsxElement) => new Set(el.text.toLowerCase().split(/\W+/).filter(Boolean)));

const attrSet = once((el: JsxElement) => {
  const out = new Set<string>();
  for (const a of el.attrs) {
    out.add(a.name);
    out.add(a.name + '=' + a.value.replace(/\s+/g, ''));
  }
  return out;
});

export function jaccard<T>(a: Set<T>, b: Set<T>): number {
  if (!a.size && !b.size) return 1;
  let both = 0;
  for (const x of a) if (b.has(x)) both++;
  return both / (a.size + b.size - both);
}
