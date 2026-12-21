import MagicString from 'magic-string';
import type { RawViolation } from '../src/collect.ts';
import { acceptsProps, attrInsertPoint, listJsx } from '../src/jsx.ts';
import type { Files } from '../src/match/elements.ts';

// Ground truth. Every JSX element of the original app gets an id. Mutations edit the source with the
// ids in it, so an id follows its element through any refactor. The ids are then taken out of the
// source and put back only in the built page, where the collector reads and removes them. The
// matchers never see them.

export const GT = 'data-gt';

/** Ids in source order, per file. */
export type Ids = Map<string, string[]>;

export function tag(files: Files): Files {
  let n = 0;
  return mapJsx(files, (code, file) => {
    const s = new MagicString(code);
    for (const el of listJsx(code, file)) s.appendLeft(el.nameEnd, ` ${GT}="g${n++}"`);
    return s.toString();
  });
}

export function strip(tagged: Files): { clean: Files; ids: Ids } {
  const ids: Ids = new Map();
  const clean = mapJsx(tagged, (code, file) => {
    ids.set(
      file,
      listJsx(code, file).map((el) => {
        const id = el.attrs.find((a) => a.name === GT);
        if (!id) throw new Error(`no id on ${el.loc}`);
        return id.value.slice(1, -1);
      }),
    );
    return code.replace(new RegExp(` ${GT}="[^"]*"`, 'g'), '');
  });
  return { clean, ids };
}

function mapJsx(files: Files, fn: (code: string, file: string) => string): Files {
  return new Map([...files].map(([file, code]) => [file, /\.[jt]sx$/.test(file) ? fn(code, file) : code]));
}

/** Adds the ids to the build. It runs after the source plugin, so recorded locations stay clean. */
export function truthPlugin(ids: Ids, relative: (id: string) => string) {
  return {
    name: 'ground-truth',
    enforce: 'pre' as const,
    transform(code: string, id: string) {
      const list = ids.get(relative(id));
      if (!list) return null;
      const s = new MagicString(code);
      const elements = listJsx(code, relative(id));
      if (elements.length !== list.length) throw new Error('ids out of step in ' + id);
      elements.forEach((el, i) => {
        if (acceptsProps(el.tag)) s.appendLeft(attrInsertPoint(el), ` ${GT}="${list[i]}"`);
      });
      return { code: s.toString(), map: null };
    },
  };
}

/** One defect: a rule broken by one written element in one place, however many times it renders. */
export function truthKey(v: RawViolation): string {
  // `ref-` ids are components that a refactor extracted: they do not make a violation new.
  const chain = v.extra!.chain.filter((id) => !id.startsWith('ref-'));
  return [v.state, v.rule, v.extra!.own ?? 'none:' + v.dom.tag, ...chain].join(' ');
}
