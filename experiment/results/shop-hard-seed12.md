# shop, hard, seed 12

150 pull requests: 74 add no defect, 76 add 236. 0 could not be built or scanned and are left out.

| Method | Harmless PRs that fail | New defects missed | Reported defects that are really new |
|---|---|---|---|
| rule-count | 0% (0/74, 0-5) | 33% (77/236, 27-39) | 65% (159/245, 59-71) |
| selector | 86% (64/74, 77-92) | 1% (2/236, 0-3) | 29% (234/801, 26-32) |
| html-hash | 97% (72/74, 91-99) | 1% (3/236, 0-4) | 25% (233/938, 22-28) |
| dom-similarity | 0% (0/74, 0-5) | 4% (9/236, 2-7) | 100% (227/227, 98-100) |
| dom-similarity-strict | 5% (4/74, 2-13) | 0% (1/236, 0-2) | 96% (235/244, 93-98) |
| source | 1% (1/74, 0-7) | 0% (0/236, 0-2) | 99% (236/238, 97-100) |

Harmless PRs that fail, by change they contain:

| Change | PRs | rule-count | selector | html-hash | dom-similarity | dom-similarity-strict | source |
|---|---|---|---|---|---|---|---|
| addContent | 40 | 0 | 34 | 39 | 0 | 2 | 0 |
| extract | 55 | 0 | 48 | 54 | 0 | 3 | 1 |
| reformat | 17 | 0 | 15 | 17 | 0 | 0 | 0 |
| remove | 37 | 0 | 31 | 37 | 0 | 1 | 1 |
| removeOld | 74 | 0 | 64 | 72 | 0 | 4 | 1 |
| renameClass | 50 | 0 | 44 | 48 | 0 | 4 | 0 |
| reorder | 42 | 0 | 37 | 40 | 0 | 3 | 1 |
| retag | 42 | 0 | 38 | 42 | 0 | 3 | 0 |
| reword | 49 | 0 | 44 | 47 | 0 | 3 | 1 |
| wrap | 46 | 0 | 42 | 45 | 0 | 3 | 0 |
