# trace-explorer, hard, seed 12

100 pull requests: 55 add no defect, 45 add 104. 0 could not be built or scanned and are left out.

| Method | Harmless PRs that fail | New defects missed | Reported defects that are really new |
|---|---|---|---|
| rule-count | 2% (1/55, 0-10) | 30% (31/104, 22-39) | 68% (73/108, 58-76) |
| selector | 62% (34/55, 49-73) | 1% (1/104, 0-5) | 32% (103/318, 27-38) |
| html-hash | 84% (46/55, 72-91) | 1% (1/104, 0-5) | 29% (103/352, 25-34) |
| dom-similarity | 2% (1/55, 0-10) | 5% (5/104, 2-11) | 96% (99/103, 90-98) |
| dom-similarity-strict | 4% (2/55, 1-12) | 4% (4/104, 2-9) | 93% (100/107, 87-97) |
| source | 2% (1/55, 0-10) | 2% (2/104, 1-7) | 97% (102/105, 92-99) |

Harmless PRs that fail, by change they contain:

| Change | PRs | rule-count | selector | html-hash | dom-similarity | dom-similarity-strict | source |
|---|---|---|---|---|---|---|---|
| addContent | 33 | 1 | 21 | 30 | 1 | 2 | 0 |
| extract | 38 | 0 | 22 | 30 | 0 | 1 | 1 |
| reformat | 13 | 0 | 9 | 10 | 0 | 0 | 0 |
| remove | 28 | 1 | 19 | 22 | 1 | 2 | 0 |
| removeOld | 55 | 1 | 34 | 46 | 1 | 2 | 1 |
| renameClass | 36 | 0 | 23 | 33 | 0 | 1 | 0 |
| reorder | 35 | 1 | 22 | 27 | 1 | 2 | 1 |
| retag | 34 | 1 | 24 | 31 | 1 | 2 | 1 |
| reword | 32 | 1 | 20 | 29 | 1 | 2 | 1 |
| wrap | 34 | 1 | 22 | 29 | 1 | 1 | 1 |
