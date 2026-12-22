import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

export interface Added {
  state: string;
  rule: string;
  selector: string;
  src: string | null;
  chain: string[];
  html: string;
  onChangedLine: boolean;
}

export interface Result {
  id: string;
  kind: 'regression' | 'control';
  set?: 'small' | 'tuned' | 'held';
  repo: string;
  base: string;
  head: string;
  counts: { base: number; base2: number; head: number };
  matchers: Record<string, { flaky: Omit<Added, 'onChangedLine'>[]; added: Added[] }>;
}

export const RESULTS = path.join(import.meta.dirname, 'results');

export const keyOf = (a: { state: string; rule: string; selector: string; html: string }) =>
  [a.state, a.rule, a.selector, a.html].join(' | ');

export function readResults(): Result[] {
  return readdirSync(RESULTS)
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(path.join(RESULTS, f), 'utf8')) as Result);
}
