import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Violation } from '../src/collect.ts';
import { listJsx } from '../src/jsx.ts';
import { mapElements } from '../src/match/elements.ts';
import { source } from '../src/match/matchers.ts';
import { a11yDiffSource, annotate } from '../src/plugin.ts';
import { toMarkdown } from '../src/report.ts';

const files = (o: Record<string, string>) => new Map(Object.entries(o));
const locOf = (code: string, file: string, tag: string, nth = 0) =>
  listJsx(code, file).filter((e) => e.tag === tag)[nth]!.loc;

const BASE = `import { Icon } from './Icon';
export function Card({ name }) {
  return (
    <div className="card">
      <img className="thumb" src="a.png" />
      <h3>{name}</h3>
      <Icon kind="heart" />
    </div>
  );
}
`;

function violation(
  src: string | null,
  chain: Violation['chain'] = [],
  rule = 'image-alt',
  tag = 'img',
): Violation {
  return {
    state: 's',
    rule,
    impact: 'critical',
    help: '',
    helpUrl: '',
    summary: '',
    selector: tag,
    html: `<${tag}>`,
    src,
    chain,
    dom: { tag, id: '', classes: [], attrs: {}, text: '', path: [], order: 0 },
  };
}

describe('listJsx', () => {
  it('returns nothing for a file that cannot be parsed', () => {
    expect(listJsx('const A = () => (\n  <div>\n);\n};\n', 'Broken.tsx')).toEqual([]);
  });

  it('reads classes with decorators', () => {
    const code =
      '@observer\nexport class A extends C {\n  @observable accessor x = 1;\n  render() {\n    return <a />;\n  }\n}\n';
    expect(listJsx(code, 'A.tsx')).toMatchObject([{ tag: 'a', component: 'A' }]);
  });
});

describe('annotate', () => {
  it('adds the location last, so spread props cannot replace it', () => {
    const { code } = annotate('const A = (p) => <button {...p}>x</button>;', 'a.tsx');
    expect(code).toContain('<button {...p} data-a11y-src="a.tsx:1:18|A|button">');
  });

  it('handles self-closing tags, type arguments and member names, and skips fragments', () => {
    const { code } = annotate(
      'const A = () => <><Fragment key="1"><List<string> a="b"/><UI.Box /></Fragment></>;',
      'a.tsx',
    );
    expect(code).toContain('<List<string> a="b" data-a11y-src="a.tsx:1:37|A|List"/>');
    expect(code).toContain('<UI.Box  data-a11y-src=');
    expect(code).toContain('<Fragment key="1">');
  });

  it('accepts a space inside the closing bracket', () => {
    expect(annotate('const A = () => <img / >;', 'a.tsx').code).toContain(
      '<img  data-a11y-src="a.tsx:1:17|A|img"/ >',
    );
  });

  // Only a file system that ignores case finds the file under the other spelling.
  it.skipIf(process.platform === 'linux')('spells the file as the disk does, not as the import did', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'a11ydiff-'));
    writeFileSync(path.join(root, 'Herosection.tsx'), '');
    const plugin = a11yDiffSource();
    plugin.configResolved({ root });
    const out = plugin.transform(
      'export const A = () => <a href="#" />;',
      path.join(root, 'HeroSection.tsx'),
    );
    expect(out?.code).toContain('data-a11y-src="Herosection.tsx:1:24|A|a"');
  });

  it('names the component through memo and forwardRef', () => {
    const els = listJsx(
      'const Row = memo(forwardRef((p, ref) => <li ref={ref}>{p.items.map((i) => <b>{i}</b>)}</li>));',
      'a.tsx',
    );
    expect(els.map((e) => e.component)).toEqual(['Row', 'Row']);
  });
});

describe('mapElements', () => {
  const map = (head: Record<string, string>) => mapElements(files({ 'Card.tsx': BASE }), files(head)).toHead;
  const img = locOf(BASE, 'Card.tsx', 'img');

  it('follows an element through added lines, a wrapper and new formatting', () => {
    const head = BASE.replace('import', '// note\n\nimport').replace(
      '<img className="thumb" src="a.png" />',
      '<div className="frame">\n        <img\n          className="thumb"\n          src="a.png"\n        />\n      </div>',
    );
    expect(map({ 'Card.tsx': head }).get(img)).toBe(locOf(head, 'Card.tsx', 'img'));
  });

  it('follows an element into another file', () => {
    const thumb = 'export function Thumb() {\n  return <img className="thumb" src="a.png" />;\n}\n';
    const head = BASE.replace('<img className="thumb" src="a.png" />', '<Thumb />');
    expect(map({ 'Card.tsx': head, 'Thumb.tsx': thumb }).get(img)).toBe(locOf(thumb, 'Thumb.tsx', 'img'));
  });

  it('follows an element whose class and tag neighbours changed', () => {
    const head = BASE.replace('className="thumb"', 'className="photo"').replace(
      'className="card"',
      'className="tile"',
    );
    expect(map({ 'Card.tsx': head }).get(img)).toBe(locOf(head, 'Card.tsx', 'img'));
  });

  it('follows a component call whose import was renamed in a reformatted file', () => {
    const app = (name: string, from: string, indent: string) =>
      `import ${name} from "${from}";\nexport default function App() {\n${indent}return (\n${indent}${indent}<main>\n${indent}${indent}${indent}<Nav />\n${indent}${indent}${indent}<${name} />\n${indent}${indent}</main>\n${indent});\n}\n`;
    const base = app('HeroSection', './HeroSection/HeroSection', '  ');
    const head = app('Herosection', './HeroSection/Herosection.jsx', '\t');
    const toHead = mapElements(files({ 'App.jsx': base }), files({ 'App.jsx': head })).toHead;
    expect(toHead.get(locOf(base, 'App.jsx', 'HeroSection'))).toBe(locOf(head, 'App.jsx', 'Herosection'));
  });

  it('follows a component call when the component or the caller moved to another folder', () => {
    const app = (from: string, prop = '') =>
      `import { Card } from '${from}';\nexport function App() {\n  return (\n    <main>\n      <h1>Shop</h1>\n      <Card title="a"${prop} />\n    </main>\n  );\n}\n`;
    const base = app('./Card');
    const card = locOf(base, 'App.tsx', 'Card');
    const component = files({ 'App.tsx': app('./components/Card', ' wide') });
    const caller = files({ 'pages/App.tsx': app('../Card', ' wide') });
    expect(mapElements(files({ 'App.tsx': base }), component).toHead.get(card)).toBe('App.tsx:6:7');
    expect(mapElements(files({ 'App.tsx': base }), caller).toHead.get(card)).toBe('pages/App.tsx:6:7');
  });

  it('follows the only call of a component when its place and props change', () => {
    const base = `function App() {\n  return <Page user={a} onSave={b} />;\n}\n`;
    const head = `function Shell() {\n  return (\n    <main>\n      <Page theme="dark" items={list} wide />\n    </main>\n  );\n}\n`;
    const toHead = mapElements(files({ 'App.tsx': base }), files({ 'App.tsx': head })).toHead;
    expect(toHead.get('App.tsx:2:10')).toBe('App.tsx:4:7');
  });

  it('does not map a removed element to an unrelated one', () => {
    const head = BASE.replace('<img className="thumb" src="a.png" />', '<p>Sale</p>');
    expect(map({ 'Card.tsx': head }).has(img)).toBe(false);
  });
});

describe('source matcher', () => {
  const run = (head: string, baseV: Violation[], headV: Violation[]) =>
    source.findNew(baseV, headV, { base: files({ 'Card.tsx': BASE }), head: files({ 'Card.tsx': head }) });

  it('keeps an old violation old when the list grows', () => {
    const v = violation(locOf(BASE, 'Card.tsx', 'img'));
    expect(run(BASE, [v], [v, v, v])).toEqual([]);
  });

  it('reports a new rule on an old element', () => {
    const src = locOf(BASE, 'Card.tsx', 'h3');
    expect(
      run(BASE, [violation(src, [], 'other', 'h3')], [violation(src, [], 'color-contrast', 'h3')]),
    ).toHaveLength(1);
  });

  it('reports a second use of a component that already had the violation elsewhere', () => {
    const head = BASE.replace('<Icon kind="heart" />', '<Icon kind="heart" />\n      <Icon kind="trash" />');
    const icon = 'Icon.tsx:2:3';
    const at = (code: string, n: number) => [{ src: locOf(code, 'Card.tsx', 'Icon', n), name: 'Icon' }];
    const old = violation(icon, at(BASE, 0), 'button-name', 'button');
    const both = [0, 1].map((n) => violation(icon, at(head, n), 'button-name', 'button'));
    const icons = { 'Icon.tsx': 'export const Icon = () =>\n  <button className="i" />;\n' };
    const found = source.findNew([old], both, {
      base: files({ 'Card.tsx': BASE, ...icons }),
      head: files({ 'Card.tsx': head, ...icons }),
    });
    expect(found).toEqual([both[1]]);
  });

  it('falls back to the DOM for elements without a source', () => {
    const v = violation(null);
    expect(run(BASE, [v], [v])).toEqual([]);
    expect(run(BASE, [], [v])).toHaveLength(1);
  });
});

describe('toMarkdown', () => {
  it('keeps the tag names in the text of a rule', () => {
    const defect = {
      rule: 'html-has-lang',
      impact: 'serious',
      help: '<html> element must have a lang attribute',
      helpUrl: 'https://example.test',
      summary: '',
      src: null,
      chain: [],
      selector: 'html',
      html: '<html>',
      states: ['home'],
      elements: 1,
    };
    const report = toMarkdown({ added: [defect], fixed: [defect], remaining: 0 });
    expect(report).toContain('### &lt;html&gt; element must have a lang attribute');
    expect(report).toContain('- &lt;html&gt; element must have a lang attribute');
  });
});
