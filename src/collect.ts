import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import type { Page } from 'playwright';
import { SRC_ATTR } from './plugin.ts';

/** One element that breaks one rule, in one page state. */
export interface Violation {
  state: string;
  rule: string;
  impact: string;
  help: string;
  helpUrl: string;
  summary: string;
  selector: string;
  html: string;
  /** Where the element is written, `file:line:col`, or null when its source is unknown. */
  src: string | null;
  /** Call sites of the components around it, innermost first. */
  chain: CallSite[];
  dom: DomFeatures;
}

export interface CallSite {
  src: string;
  /** Name of the component that is called there. */
  name: string;
}

export interface DomFeatures {
  tag: string;
  id: string;
  classes: string[];
  attrs: Record<string, string>;
  text: string;
  /** Tag names from the parent up to `body`. */
  path: string[];
  /** Position among same-tag elements of the document, from 0 to 1. */
  order: number;
}

export interface CollectOptions {
  /** axe tags to run. */
  tags?: string[];
  /** Extra attribute to read and remove, used by the experiment for its ground truth. */
  extraAttr?: string;
}

export const DEFAULT_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

export interface RawViolation extends Violation {
  extra?: { own: string | null; chain: string[] };
}

/** Runs axe on the current page and returns each violation with its source and DOM features. */
export async function collect(
  page: Page,
  state: string,
  options: CollectOptions = {},
): Promise<RawViolation[]> {
  await page.evaluate(axeSource);
  return page.evaluate(collectInPage, {
    state,
    attr: SRC_ATTR,
    tags: options.tags ?? DEFAULT_TAGS,
    extraAttr: options.extraAttr ?? null,
  });
}

/** Runs in the browser. It must not use anything from this module's scope. */
async function collectInPage(arg: { state: string; attr: string; tags: string[]; extraAttr: string | null }) {
  type Fiber = { type: any; return: Fiber | null; memoizedProps: Record<string, unknown> | null };
  const { state, attr, tags, extraAttr } = arg;

  const fiberOf = (el: Element): Fiber | null => {
    const key = Object.keys(el).find((k) => k.startsWith('__reactFiber$'));
    return key ? ((el as any)[key] as Fiber) : null;
  };
  const nameOf = (type: any): string =>
    (type?.displayName ?? type?.name ?? type?.type?.name ?? type?.render?.name ?? '').replace(/\$\d+$/, '');
  const split = (value: string) => {
    const bar = value.lastIndexOf('|');
    return { src: value.slice(0, bar), component: value.slice(bar + 1) };
  };

  // The attributes are removed below, so later states of the same page read them from here.
  const seen: WeakMap<Element, Record<string, string | null>> = ((window as any).__a11ydiff ??=
    new WeakMap());
  const read = (el: Element, name: string) => seen.get(el)?.[name] ?? null;
  const elements = [...document.querySelectorAll('*')];
  for (const el of elements) {
    for (const name of extraAttr ? [attr, extraAttr] : [attr]) {
      const value = el.getAttribute(name);
      if (value === null) continue;
      seen.set(el, { ...seen.get(el), [name]: value });
      // axe must see the page as users do: no selectors or HTML with our attributes in them.
      el.removeAttribute(name);
    }
  }

  /** Follows owners, not parents: a component passed as `children` belongs to where it is written. */
  const ownersOf = (el: Element) => {
    const own = read(el, attr);
    let want = own ? split(own).component : null;
    const chain: { src: string; name: string }[] = [];
    const extra: string[] = [];
    for (let f = fiberOf(el)?.return ?? null; f; f = f.return) {
      if (!f.type || typeof f.type === 'string') continue;
      const site = f.memoizedProps?.[attr];
      const name = nameOf(f.type);
      if (typeof site !== 'string' || (want !== null && name !== want)) continue;
      const at = split(site);
      chain.push({ src: at.src, name });
      if (extraAttr) extra.push(String(f.memoizedProps?.[extraAttr] ?? ''));
      want = at.component;
    }
    return { src: own ? split(own).src : null, chain, extra };
  };

  const info = new Map(
    elements.map((el) => [el, { ...ownersOf(el), own: extraAttr ? read(el, extraAttr) : null }]),
  );

  const results = await (window as any).axe.run(document, {
    elementRef: true,
    resultTypes: ['violations'],
    runOnly: { type: 'tag', values: tags },
  });

  const byTag = new Map<string, Element[]>();
  for (const el of elements) byTag.set(el.tagName, [...(byTag.get(el.tagName) ?? []), el]);

  const out: any[] = [];
  for (const v of results.violations) {
    for (const node of v.nodes) {
      const el = node.element as Element;
      const own = info.get(el) ?? { src: null, chain: [], extra: [], own: null };
      const path: string[] = [];
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement)
        path.push(p.tagName.toLowerCase());
      const peers = byTag.get(el.tagName) ?? [el];
      out.push({
        state,
        rule: v.id,
        impact: node.impact ?? v.impact ?? 'minor',
        help: v.help,
        helpUrl: v.helpUrl,
        summary: node.failureSummary ?? '',
        selector: node.target.flat().join(' '),
        html: node.html,
        src: own.src,
        chain: own.chain,
        dom: {
          tag: el.tagName.toLowerCase(),
          id: el.id,
          classes: [...el.classList],
          attrs: Object.fromEntries([...el.attributes].map((a) => [a.name, a.value.slice(0, 200)])),
          text: (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 200),
          path,
          order: peers.length > 1 ? peers.indexOf(el) / (peers.length - 1) : 0,
        },
        ...(extraAttr ? { extra: { own: own.own, chain: own.extra } } : {}),
      });
    }
  }
  return out;
}
