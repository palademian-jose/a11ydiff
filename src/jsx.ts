import { parse } from '@babel/parser';

/** One JSX element as written in a source file. Fragments are skipped: they never reach the DOM. */
export interface JsxElement {
  /** `file:line:col`, the identity of the element within one revision. */
  loc: string;
  file: string;
  line: number;
  col: number;
  /** Offsets of the whole element. */
  start: number;
  end: number;
  /** Offset just after the tag name (and type arguments). */
  nameEnd: number;
  /** Offsets of the opening tag. */
  openStart: number;
  openEnd: number;
  /** Offset at which a new last attribute can be inserted. */
  insertAt: number;
  selfClosing: boolean;
  tag: string;
  /** True for DOM tags such as `div`, false for components. */
  host: boolean;
  /**
   * What the tag refers to. For a component imported into the file it names the module and the export,
   * so a call site keeps its identity when the import is renamed. Otherwise it is the tag.
   */
  ref: string;
  /** Nearest enclosing function whose name looks like a component. */
  component: string;
  parent: number;
  /** True when it is written directly between its parent's tags, not inside `{...}`. */
  direct: boolean;
  children: number[];
  attrs: JsxAttr[];
  /** Direct static text, whitespace collapsed. */
  text: string;
  /** Source of the element with all whitespace removed, so formatting does not matter. */
  norm: string;
}

export interface JsxAttr {
  name: string;
  /** Source text of the value, or '' for a bare attribute. */
  value: string;
  start: number;
  end: number;
}

type Node = { type: string; start: number; end: number; [key: string]: unknown };

/** The component of JSX that is in no named component. */
export const MODULE = '(module)';
/** React gives these no props of their own, or warns about unknown ones. */
const NO_PROPS = new Set(['Fragment', 'StrictMode', 'Suspense', 'Profiler', 'Activity']);

export function acceptsProps(tag: string): boolean {
  return !NO_PROPS.has(tag.split('.').at(-1)!);
}

function tagName(node: Node): string {
  if (node.type === 'JSXMemberExpression') {
    return tagName(node.object as Node) + '.' + tagName(node.property as Node);
  }
  if (node.type === 'JSXNamespacedName') {
    return tagName(node.namespace as Node) + ':' + tagName(node.name as Node);
  }
  return node.name as string;
}

const isComponentName = (name: unknown): name is string => typeof name === 'string' && /^[A-Z]/.test(name);

/** Local name of each import, mapped to `module#export`. */
function importsOf(ast: Node): Map<string, string> {
  const out = new Map<string, string>();
  for (const decl of ((ast.program as Node | undefined)?.body as Node[] | undefined) ?? []) {
    if (decl.type !== 'ImportDeclaration') continue;
    // The module as written, without extension or index file. Capitals are ignored, because Windows
    // and macOS find the file either way and projects get both spellings.
    const from = ((decl.source as Node).value as string)
      .toLowerCase()
      .replace(/\.[cm]?[jt]sx?$/, '')
      .replace(/\/index$/, '');
    for (const spec of decl.specifiers as Node[]) {
      const local = (spec.local as Node).name as string;
      const imported =
        spec.type === 'ImportDefaultSpecifier'
          ? 'default'
          : spec.type === 'ImportNamespaceSpecifier'
            ? '*'
            : (((spec.imported as Node).name ?? (spec.imported as Node).value) as string);
      out.set(local, `${from}#${imported}`);
    }
  }
  return out;
}

function refOf(tag: string, imports: Map<string, string>): string {
  const [head, ...rest] = tag.split('.');
  const from = imports.get(head!);
  return from ? [from, ...rest].join('.') : tag;
}

function parseFile(code: string, file: string): Node | null {
  try {
    return parse(code, {
      sourceType: 'module',
      plugins: [
        'jsx',
        'decorators-legacy',
        'decoratorAutoAccessors',
        ...(/\.(ts|mts|tsx)$/.test(file) ? (['typescript'] as const) : []),
      ],
      errorRecovery: true,
    }) as unknown as Node;
  } catch {
    return null;
  }
}

export const canParse = (code: string, file: string): boolean => parseFile(code, file) !== null;

/**
 * Lists the JSX elements of a file in source order. A file that cannot be parsed has none: it may be a
 * draft that the app never imports, and one such file must not stop a comparison. The scan names it.
 */
export function listJsx(code: string, file: string): JsxElement[] {
  const ast = parseFile(code, file);
  if (!ast) return [];
  const out: JsxElement[] = [];
  const imports = importsOf(ast);

  const visit = (
    node: Node,
    parent: number,
    component: string,
    nameHint: string | null,
    direct = false,
  ): void => {
    let next = parent;
    let comp = component;
    let hint: string | null = null;

    switch (node.type) {
      case 'FunctionDeclaration':
      case 'FunctionExpression':
      case 'ClassDeclaration':
      case 'ClassExpression': {
        const id = (node.id as Node | null)?.name;
        if (isComponentName(id)) comp = id;
        else if (isComponentName(nameHint)) comp = nameHint;
        break;
      }
      case 'ArrowFunctionExpression':
        if (isComponentName(nameHint)) comp = nameHint;
        break;
      case 'VariableDeclarator':
        hint = ((node.id as Node).name as string) ?? null;
        break;
      // memo(() => ...) and forwardRef(() => ...) keep the variable's name.
      case 'CallExpression':
      case 'TSAsExpression':
      case 'TSSatisfiesExpression':
        hint = nameHint;
        break;
      case 'JSXElement': {
        const open = node.openingElement as Node;
        const tag = tagName(open.name as Node);
        const typeArgs = (open.typeParameters ?? open.typeArguments) as Node | undefined;
        const at = (open.name as Node & { loc: { start: { line: number } } }).loc.start.line;
        const col = node.start - code.lastIndexOf('\n', node.start - 1);
        const index = out.length;
        out.push({
          loc: `${file}:${at}:${col}`,
          file,
          line: at,
          col,
          start: node.start,
          end: node.end,
          nameEnd: typeArgs?.end ?? (open.name as Node).end,
          openStart: open.start,
          openEnd: open.end,
          // The slash is not always next to the bracket: `<img / >` is valid.
          insertAt: open.selfClosing ? code.lastIndexOf('/', open.end - 1) : open.end - 1,
          selfClosing: open.selfClosing as boolean,
          tag,
          host: /^[a-z]/.test(tag) && !tag.includes('.'),
          ref: refOf(tag, imports),
          component: comp,
          parent,
          direct,
          children: [],
          attrs: (open.attributes as Node[])
            .filter((a) => a.type === 'JSXAttribute')
            .map((a) => ({
              name: tagName(a.name as Node),
              value: a.value ? code.slice((a.value as Node).start, (a.value as Node).end) : '',
              start: a.start,
              end: a.end,
            })),
          text: (node.children as Node[])
            .filter((c) => c.type === 'JSXText')
            .map((c) => code.slice(c.start, c.end))
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim(),
          norm: code.slice(node.start, node.end).replace(/\s+/g, ''),
        });
        if (parent >= 0) out[parent]!.children.push(index);
        next = index;
        break;
      }
    }

    for (const key in node) {
      if (
        key === 'loc' ||
        key === 'leadingComments' ||
        key === 'trailingComments' ||
        key === 'innerComments' ||
        key === 'tokens' ||
        key === 'errors'
      )
        continue;
      const value = node[key];
      if (Array.isArray(value)) {
        for (const v of value)
          if (v && typeof (v as Node).type === 'string')
            visit(v as Node, next, comp, hint, node.type === 'JSXElement' && key === 'children');
      } else if (value && typeof (value as Node).type === 'string') {
        visit(value as Node, next, comp, hint);
      }
    }
  };
  visit(ast, -1, MODULE, null);
  return out;
}
