export interface Trial {
  id: string;
  changes: string[];
  defects: string[];
  /** Keys of the defects that are really new. */
  truth: string[];
  /** Number of old defects still present. */
  old: number;
  /** Keys each matcher called new. */
  flagged: Record<string, string[]>;
}

/** 95% Wilson interval for a proportion. */
export function wilson(k: number, n: number): [number, number] {
  if (!n) return [0, 1];
  const z = 1.96;
  const p = k / n;
  const mid = p + (z * z) / (2 * n);
  const half = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  const d = 1 + (z * z) / n;
  return [Math.max(0, (mid - half) / d), Math.min(1, (mid + half) / d)];
}

const rate = (k: number, n: number) => {
  const [lo, hi] = wilson(k, n);
  const pc = (x: number) => (100 * x).toFixed(0);
  return n ? `${pc(k / n)}% (${k}/${n}, ${pc(lo)}-${pc(hi)})` : '-';
};

export function summarise(app: string, seed: number, trials: Trial[], failures: string[]): string {
  const clean = trials.filter((t) => !t.truth.length);
  const dirty = trials.filter((t) => t.truth.length);
  const total = dirty.reduce((n, t) => n + t.truth.length, 0);
  const names = Object.keys(trials[0]?.flagged ?? {});
  const lines = [
    `# ${app}, seed ${seed}`,
    '',
    `${trials.length} pull requests: ${clean.length} add no defect, ${dirty.length} add ${total}. ${failures.length} could not be built or scanned and are left out.`,
    '',
    '| Method | Harmless PRs that fail | New defects missed | Reported defects that are really new |',
    '|---|---|---|---|',
  ];
  for (const m of names) {
    const fails = clean.filter((t) => t.flagged[m]!.length).length;
    let hit = 0;
    let reported = 0;
    for (const t of trials) {
      reported += t.flagged[m]!.length;
      hit += t.flagged[m]!.filter((k) => t.truth.includes(k)).length;
    }
    lines.push(
      `| ${m} | ${rate(fails, clean.length)} | ${rate(total - hit, total)} | ${rate(hit, reported)} |`,
    );
  }

  lines.push(
    '',
    'Harmless PRs that fail, by change they contain:',
    '',
    `| Change | PRs | ${names.join(' | ')} |`,
    `|---|---|${names.map(() => '---').join('|')}|`,
  );
  for (const c of [...new Set(clean.flatMap((t) => t.changes))].sort()) {
    const with_ = clean.filter((t) => t.changes.includes(c));
    lines.push(
      `| ${c} | ${with_.length} | ${names.map((m) => with_.filter((t) => t.flagged[m]!.length).length).join(' | ')} |`,
    );
  }
  if (failures.length) lines.push('', 'Left out:', '', ...failures.map((f) => '- ' + f));
  return lines.join('\n') + '\n';
}
