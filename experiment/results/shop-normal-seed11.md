# shop, normal, seed 11

150 pull requests: 78 add no defect, 72 add 181. 0 could not be built or scanned and are left out.

| Method | Harmless PRs that fail | New defects missed | Reported defects that are really new |
|---|---|---|---|
| rule-count | 0% (0/78, 0-5) | 35% (63/181, 28-42) | 63% (118/186, 56-70) |
| selector | 24% (19/78, 16-35) | 0% (0/181, 0-2) | 69% (181/261, 64-75) |
| html-hash | 29% (23/78, 21-40) | 0% (0/181, 0-2) | 66% (181/276, 60-71) |
| dom-similarity | 0% (0/78, 0-5) | 0% (0/181, 0-2) | 100% (181/181, 98-100) |
| dom-similarity-strict | 0% (0/78, 0-5) | 0% (0/181, 0-2) | 100% (181/181, 98-100) |
| source | 0% (0/78, 0-5) | 0% (0/181, 0-2) | 100% (181/181, 98-100) |

Harmless PRs that fail, by change they contain:

| Change | PRs | rule-count | selector | html-hash | dom-similarity | dom-similarity-strict | source |
|---|---|---|---|---|---|---|---|
| addContent | 21 | 0 | 4 | 3 | 0 | 0 | 0 |
| extract | 26 | 0 | 4 | 5 | 0 | 0 | 0 |
| reformat | 19 | 0 | 6 | 8 | 0 | 0 | 0 |
| remove | 28 | 0 | 6 | 8 | 0 | 0 | 0 |
| renameClass | 25 | 0 | 9 | 12 | 0 | 0 | 0 |
| reorder | 21 | 0 | 3 | 7 | 0 | 0 | 0 |
| retag | 18 | 0 | 8 | 7 | 0 | 0 | 0 |
| reword | 16 | 0 | 3 | 4 | 0 | 0 | 0 |
| wrap | 26 | 0 | 7 | 9 | 0 | 0 | 0 |
