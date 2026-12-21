import type { CallSite, Violation } from './collect.ts';
import { source } from './match/matchers.ts';
import type { Snapshot } from './snapshot.ts';

/** One thing to fix: a rule broken by one element in one place, in every state that shows it. */
export interface Defect {
  rule: string;
  impact: string;
  help: string;
  helpUrl: string;
  summary: string;
  src: string | null;
  chain: CallSite[];
  selector: string;
  html: string;
  states: string[];
  /** The most elements it affects in one state. */
  elements: number;
}

export interface Comparison {
  added: Defect[];
  fixed: Defect[];
  /** Defects that both revisions have. */
  remaining: number;
}

const ORDER = ['critical', 'serious', 'moderate', 'minor'];

export function compare(base: Snapshot, head: Snapshot): Comparison {
  const files = (s: Snapshot) => new Map(Object.entries(s.files));
  const b = files(base);
  const h = files(head);
  const added = source.findNew(base.violations, head.violations, { base: b, head: h });
  const fixed = source.findNew(head.violations, base.violations, { base: h, head: b });
  return {
    added: group(added),
    fixed: group(fixed),
    remaining: group(head.violations).length - group(added).length,
  };
}

function group(violations: Violation[]): Defect[] {
  const groups = Map.groupBy(violations, (v) =>
    [v.rule, v.src ?? v.selector, ...v.chain.map((c) => c.src)].join('\n'),
  );
  return [...groups.values()]
    .map((list) => {
      const v = list[0]!;
      const perState = Map.groupBy(list, (x) => x.state);
      return {
        rule: v.rule,
        impact: v.impact,
        help: v.help,
        helpUrl: v.helpUrl,
        summary: v.summary,
        src: v.src,
        chain: v.chain,
        selector: v.selector,
        html: v.html,
        states: [...perState.keys()],
        elements: Math.max(...[...perState.values()].map((l) => l.length)),
      };
    })
    .sort((x, y) => ORDER.indexOf(x.impact) - ORDER.indexOf(y.impact) || x.rule.localeCompare(y.rule));
}
