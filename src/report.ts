import type { Comparison, Defect } from './compare.ts';

/** `repo` is an address such as https://github.com/me/app/blob/<sha>; with it, locations are links. */
export function toMarkdown(c: Comparison, repo?: string): string {
  const n = c.added.length;
  const out = [
    `## Accessibility: ${n ? `${n} new ${n === 1 ? 'defect' : 'defects'}` : 'no new defects'}`,
    '',
    `${c.fixed.length} fixed, ${c.remaining} already there.`,
  ];
  for (const d of c.added) out.push('', ...section(d, repo));
  if (c.fixed.length) {
    out.push('', '<details><summary>Fixed</summary>', '');
    for (const d of c.fixed) out.push(`- ${escape(d.help)} (${place(d)})`);
    out.push('', '</details>');
  }
  return out.join('\n') + '\n';
}

function section(d: Defect, repo?: string): string[] {
  const link = (loc: string) => {
    const [file, line] = split(loc);
    const text = '`' + file + ':' + line + '`';
    return repo ? `[${text}](${repo.replace(/\/$/, '')}/${file}#L${line})` : text;
  };
  const lines = [`### ${escape(d.help)}`, ''];
  if (d.src) lines.push(`- **Written at:** ${link(d.src)}`);
  if (d.chain.length)
    lines.push(`- **Used at:** ${d.chain.map((s) => `${link(s.src)} (\`${s.name}\`)`).join(', from ')}`);
  if (!d.src && !d.chain.length) lines.push('- **Source:** unknown');
  lines.push(
    `- **Element:** ${code(d.html)}`,
    `- **Selector:** ${code(d.selector)}`,
    `- **Seen in:** ${d.states.map(code).join(', ')}${d.elements > 1 ? `, ${d.elements} elements` : ''}`,
    `- **Rule:** [${d.rule}](${d.helpUrl}), ${d.impact}`,
  );
  if (d.summary) lines.push('', ...d.summary.split('\n').map((l) => '> ' + escape(l.trim()) + '  '));
  return lines;
}

const split = (loc: string) => /^(.*):(\d+):\d+$/.exec(loc)!.slice(1) as [string, string];

const place = (d: Defect) => {
  const loc = d.src ?? d.chain[0]?.src;
  return '`' + (loc ? split(loc).join(':') : d.selector) + '`';
};

/** Page content must not break out of the code span or ping anyone. */
function code(s: string): string {
  const text = s.replace(/\s+/g, ' ').slice(0, 300);
  const longest = Math.max(0, ...[...text.matchAll(/`+/g)].map((m) => m[0].length));
  const fence = '`'.repeat(longest + 1);
  return longest ? `${fence} ${text} ${fence}` : fence + text + fence;
}

const escape = (s: string) =>
  s.replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[c]!).replaceAll('@', '@&#8203;');
