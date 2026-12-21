# trace-explorer, normal, seed 11

99 pull requests: 60 add no defect, 39 add 85. 1 could not be built or scanned and are left out.

| Method | Harmless PRs that fail | New defects missed | Reported defects that are really new |
|---|---|---|---|
| rule-count | 0% (0/60, 0-6) | 21% (18/85, 14-31) | 79% (67/85, 69-86) |
| selector | 7% (4/60, 3-16) | 0% (0/85, 0-4) | 84% (85/101, 76-90) |
| html-hash | 5% (3/60, 2-14) | 0% (0/85, 0-4) | 82% (85/104, 73-88) |
| dom-similarity | 0% (0/60, 0-6) | 0% (0/85, 0-4) | 100% (85/85, 96-100) |
| dom-similarity-strict | 0% (0/60, 0-6) | 0% (0/85, 0-4) | 100% (85/85, 96-100) |
| source | 0% (0/60, 0-6) | 0% (0/85, 0-4) | 100% (85/85, 96-100) |

Harmless PRs that fail, by change they contain:

| Change | PRs | rule-count | selector | html-hash | dom-similarity | dom-similarity-strict | source |
|---|---|---|---|---|---|---|---|
| addContent | 19 | 0 | 1 | 0 | 0 | 0 | 0 |
| extract | 23 | 0 | 0 | 0 | 0 | 0 | 0 |
| reformat | 15 | 0 | 3 | 2 | 0 | 0 | 0 |
| remove | 22 | 0 | 3 | 2 | 0 | 0 | 0 |
| renameClass | 17 | 0 | 1 | 1 | 0 | 0 | 0 |
| reorder | 15 | 0 | 0 | 0 | 0 | 0 | 0 |
| retag | 14 | 0 | 1 | 1 | 0 | 0 | 0 |
| reword | 14 | 0 | 1 | 0 | 0 | 0 | 0 |
| wrap | 19 | 0 | 1 | 1 | 0 | 0 | 0 |

Left out:

- 0.8 [wrap,extract,wrap,reword]: locator.waitFor: Timeout 4000ms exceeded.
