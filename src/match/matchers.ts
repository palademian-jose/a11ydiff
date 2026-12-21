import { createHash } from 'node:crypto';
import type { CallSite, Violation } from '../collect.ts';
import { jaccard, mapElements, type ElementMap, type Files } from './elements.ts';

export interface Revisions {
  base: Files;
  head: Files;
}

export interface Matcher {
  name: string;
  /** Returns the violations of `head` that `base` does not have. */
  findNew(base: Violation[], head: Violation[], sources: Revisions): Violation[];
}

/** Compares multisets of keys: a second violation with the same key as one old violation is new. */
function byKey(name: string, key: (v: Violation) => string): Matcher {
  return {
    name,
    findNew(base, head) {
      const left = new Map<string, number>();
      for (const v of base) left.set(key(v), (left.get(key(v)) ?? 0) + 1);
      return head.filter((v) => {
        const n = left.get(key(v)) ?? 0;
        if (n > 0) left.set(key(v), n - 1);
        return n <= 0;
      });
    },
  };
}

/** Only counts violations of each rule per state. It cannot say which one is new. */
export const ruleCount = byKey('rule-count', (v) => v.state + '\n' + v.rule);

/** Rule and CSS selector. */
export const selector = byKey('selector', (v) => [v.state, v.rule, v.selector].join('\n'));

/** Hash of rule, HTML snippet, selector and impact, with numbers and long text normalised. */
export const htmlHash = byKey('html-hash', (v) =>
  createHash('sha256')
    .update([v.state, v.rule, v.impact, normalise(v.html), normalise(v.selector)].join('\n'))
    .digest('hex'),
);

const normalise = (s: string) =>
  s
    .replace(/:nth-child\(\d+\)/g, '')
    .replace(/>[^<]+</g, '><')
    .replace(/\d+/g, '0')
    .replace(/\s+/g, ' ');

/**
 * Pairs old and new violations of a rule by similarity of the rendered elements. It uses everything
 * the DOM offers and no source, so it shows what source locations add.
 */
const byDom = (name: string, min: number): Matcher => ({
  name,
  findNew(base, head) {
    const groups = Map.groupBy(base, (v) => v.state + '\n' + v.rule);
    const taken = new Set<Violation>();
    const pairs: [number, Violation, Violation][] = [];
    for (const v of head) {
      for (const old of groups.get(v.state + '\n' + v.rule) ?? []) {
        const s = domScore(old, v);
        if (s >= min) pairs.push([s, old, v]);
      }
    }
    pairs.sort((p, q) => q[0] - p[0]);
    const known = new Set<Violation>();
    for (const [, old, v] of pairs) {
      if (taken.has(old) || known.has(v)) continue;
      taken.add(old);
      known.add(v);
    }
    return head.filter((v) => !known.has(v));
  },
});

/** The two ends of its trade-off on the tuning app: few false alarms, or few missed defects. */
export const domSimilarity = byDom('dom-similarity', 0.5);
export const domSimilarityStrict = byDom('dom-similarity-strict', 0.7);

function domScore(a: Violation, b: Violation): number {
  const x = a.dom;
  const y = b.dom;
  const attrs = (d: typeof x) =>
    new Set(
      Object.entries(d.attrs).flatMap(([k, v]) => (k === 'class' || k === 'id' ? [] : [k, k + '=' + v])),
    );
  const parts: [number, number][] = [
    [2, x.tag === y.tag ? 1 : 0],
    [2, jaccard(new Set(x.classes), new Set(y.classes))],
    [2, jaccard(attrs(x), attrs(y))],
    [2, x.text === y.text ? 1 : jaccard(wordSet(x.text), wordSet(y.text))],
    [2, pathScore(x.path, y.path)],
    [1, 1 - Math.abs(x.order - y.order)],
    [1, a.selector === b.selector ? 1 : 0],
  ];
  if (x.id || y.id) parts.push([3, x.id === y.id ? 1 : 0]);
  return parts.reduce((n, [w, s]) => n + w * s, 0) / parts.reduce((n, [w]) => n + w, 0);
}

const wordSet = (s: string) => new Set(s.toLowerCase().split(/\W+/).filter(Boolean));

/** Longest common subsequence of the ancestor tags, so one added wrapper costs little. */
function pathScore(a: string[], b: string[]): number {
  if (!a.length && !b.length) return 1;
  let row = new Array<number>(b.length + 1).fill(0);
  for (const x of a) {
    const next = [0];
    b.forEach((y, j) => next.push(x === y ? row[j]! + 1 : Math.max(row[j + 1]!, next[j]!)));
    row = next;
  }
  return (2 * row.at(-1)!) / (a.length + b.length);
}

/**
 * Identifies a violation by the JSX element that renders it and the call sites around it, after
 * mapping base locations to head locations. Elements without a source fall back to DOM similarity.
 */
export const source: Matcher = {
  name: 'source',
  findNew(base, head, sources) {
    const map = mapElements(sources.base, sources.head);
    const known = new Set(base.map((v) => sourceKey(v, map, 'base')).filter((k) => k !== null));
    const located: Violation[] = [];
    const rest: Violation[] = [];
    for (const v of head) (sourceKey(v, map, 'head') === null ? rest : located).push(v);
    const newLocated = located.filter((v) => !known.has(sourceKey(v, map, 'head')!));
    const newRest = domSimilarity.findNew(
      base.filter((v) => sourceKey(v, map, 'base') === null),
      rest,
      sources,
    );
    const isNew = new Set([...newLocated, ...newRest]);
    return head.filter((v) => isNew.has(v));
  },
};

/** The identity of a violation in head coordinates, or null when nothing ties it to the source. */
export function sourceKey(v: Violation, map: ElementMap, side: 'base' | 'head'): string | null {
  if (!v.src && !v.chain.length) return null;
  const here = (loc: string) => (side === 'head' ? loc : (map.toHead.get(loc) ?? 'gone:' + loc));
  const [own, other] =
    side === 'base' ? [map.baseComponents, map.headComponents] : [map.headComponents, map.baseComponents];
  // A component that exists in one revision only was extracted or inlined. Its call site says nothing
  // about the element, which is mapped on its own.
  const moved = (site: CallSite) => own.has(site.name) && !other.has(site.name);
  const chain = v.chain.filter((site, i) => !(moved(site) && (v.src || i > 0))).map((s) => here(s.src));
  return [v.state, v.rule, v.src ? here(v.src) : 'lib:' + v.dom.tag, ...chain].join('\n');
}

export const MATCHERS: Matcher[] = [
  ruleCount,
  selector,
  htmlHash,
  domSimilarity,
  domSimilarityStrict,
  source,
];
