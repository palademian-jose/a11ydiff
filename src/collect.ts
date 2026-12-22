import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import type { Page } from 'playwright';
import { MODULE } from './jsx.ts';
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
  const result = await page.evaluate(collectInPage, {
    state,
    attr: SRC_ATTR,
    unnamed: MODULE,
    tags: options.tags ?? DEFAULT_TAGS,
    extraAttr: options.extraAttr ?? null,
  });
  if (typeof result === 'string') throw new Error(result);
  return result;
}

/** Runs in the browser. It must not use anything from this module's scope. */
async function collectInPage(arg: {
  state: string;
  attr: string;
  unnamed: string;
  tags: string[];
  extraAttr: string | null;
}) {
  type Fiber = { type: any; return: Fiber | null; memoizedProps: Record<string, unknown> | null };
  const { state, attr, unnamed, tags, extraAttr } = arg;

  const fiberOf = (el: Element): Fiber | null => {
    const key = Object.keys(el).find((k) => k.startsWith('__reactFiber$'));
    return key ? ((el as any)[key] as Fiber) : null;
  };
  /** Every name a component goes by at run time. Inline `memo` and `forwardRef` components have none. */
  const namesOf = (type: any): string[] => {
    const names: string[] = [];
    for (let t = type, i = 0; t && i < 5; t = t.type ?? t.render, i++) {
      for (const n of [t.displayName, t.name]) if (typeof n === 'string') names.push(n.replace(/\$\d+$/, ''));
    }
    return names;
  };
  const split = (value: string) => {
    const [src, component, tag] = value.split('|') as [string, string, string];
    return { src, component, name: tag.split('.').at(-1)! };
  };

  const fileOf = (src: string) => src.replace(/:\d+:\d+$/, '');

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

  /**
   * Follows owners, not parents: a component passed as `children` belongs to where it is written.
   * The owner is the nearest component with the wanted name, in the source or at run time. When the
   * name is lost, as with an anonymous default export, it is the nearest component of any name.
   *
   * JSX outside a named component is either in an anonymous one or in the code that starts the app. The
   * components around it that are written in the same place are its parents, not its owner, so the
   * search starts beyond them. At the start of the app nothing is left, and the chain ends. Otherwise a
   * new provider around the app would change the chain of every element.
   */
  const ownersOf = (el: Element) => {
    const own = read(el, attr);
    let want = own ? split(own).component : null;
    let file = own ? fileOf(split(own).src) : null;
    const chain: { src: string; name: string }[] = [];
    const extra: string[] = [];
    let from = fiberOf(el)?.return ?? null;
    while (from) {
      if (want === unnamed) {
        for (let f: Fiber | null = from; f; f = f.return) {
          const site = typeof f.type === 'string' ? null : f.memoizedProps?.[attr];
          if (typeof site !== 'string') continue;
          const at = split(site);
          if (at.component === unnamed && fileOf(at.src) === file) from = f.return;
        }
      }
      let nearest: Fiber | null = null;
      let owner: Fiber | null = null;
      let end = false;
      for (let f: Fiber | null = from; f && !owner && !end; f = f.return) {
        if (!f.type || typeof f.type === 'string') continue;
        const site = f.memoizedProps?.[attr];
        const named = want === null || namesOf(f.type).includes(want);
        if (typeof site === 'string') {
          nearest ??= f;
          if (named || split(site).name === want) owner = f;
        } else if (named && want !== null) {
          // The owner itself was created without JSX, so nothing further out is known.
          end = true;
        }
      }
      const found: Fiber | null = owner ?? (end ? null : nearest);
      if (!found) break;
      const site = split(found.memoizedProps![attr] as string);
      chain.push({ src: site.src, name: owner && want ? want : site.name });
      if (extraAttr) extra.push(String(found.memoizedProps![extraAttr] ?? ''));
      want = site.component;
      file = fileOf(site.src);
      from = found.return;
    }
    return { src: own ? split(own).src : null, chain, extra };
  };

  const info = new Map(
    elements.map((el) => [el, { ...ownersOf(el), own: extraAttr ? read(el, extraAttr) : null }]),
  );

  // An app that crashed has no violations either, and must not pass for an accessible one.
  if (![...info.values()].some((i) => i.src || i.chain.length)) {
    const overlay = document.querySelector('vite-error-overlay')?.shadowRoot?.querySelector('.message');
    return (
      `State "${state}" shows no element from your source. ` +
      (overlay
        ? `Vite reports: ${overlay.textContent?.trim().slice(0, 500)}`
        : 'Did the app fail to render, or is the a11ydiff plugin missing from this build?')
    );
  }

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
