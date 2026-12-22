# Real commits

## Reversed fixes

19 cases.

| Method                | Cases caught         | New violations missed | Old violations reported as new | Cases with one    |
| --------------------- | -------------------- | --------------------- | ------------------------------ | ----------------- |
| rule-count            | 100% (19/19, 83-100) | 5% (22/443, 3-7)      | 11                             | 11% (2/19, 3-31)  |
| selector              | 100% (19/19, 83-100) | 0% (0/443, 0-1)       | 1456                           | 32% (6/19, 15-54) |
| html-hash             | 100% (19/19, 83-100) | 0% (0/443, 0-1)       | 1458                           | 37% (7/19, 19-59) |
| dom-similarity        | 100% (19/19, 83-100) | 0% (1/443, 0-1)       | 1                              | 5% (1/19, 1-25)   |
| dom-similarity-strict | 100% (19/19, 83-100) | 0% (1/443, 0-1)       | 2                              | 11% (2/19, 3-31)  |
| source                | 100% (19/19, 83-100) | 0% (0/443, 0-1)       | 0                              | 0% (0/19, 0-17)   |

## Ordinary commits

### Small, chosen by hand

21 commits.

| Method                | Commits with a false alarm | Old violations reported as new | New violations missed |
| --------------------- | -------------------------- | ------------------------------ | --------------------- |
| rule-count            | 5% (1/21, 1-23)            | 1                              | 21% (6/29, 10-38)     |
| selector              | 5% (1/21, 1-23)            | 3                              | 3% (1/29, 1-17)       |
| html-hash             | 0% (0/21, 0-15)            | 0                              | 0% (0/29, 0-12)       |
| dom-similarity        | 0% (0/21, 0-15)            | 0                              | 17% (5/29, 8-35)      |
| dom-similarity-strict | 5% (1/21, 1-23)            | 7                              | 17% (5/29, 8-35)      |
| source                | 0% (0/21, 0-15)            | 0                              | 17% (5/29, 8-35)      |

### Large, used to improve the matcher

35 commits.

| Method                | Commits with a false alarm | Old violations reported as new | New violations missed |
| --------------------- | -------------------------- | ------------------------------ | --------------------- |
| rule-count            | 11% (4/35, 5-26)           | 13                             | 32% (18/56, 21-45)    |
| selector              | 29% (10/35, 16-45)         | 66                             | 0% (0/56, 0-6)        |
| html-hash             | 29% (10/35, 16-45)         | 77                             | 0% (0/56, 0-6)        |
| dom-similarity        | 3% (1/35, 1-15)            | 2                              | 5% (3/56, 2-15)       |
| dom-similarity-strict | 9% (3/35, 3-22)            | 17                             | 0% (0/56, 0-6)        |
| source                | 3% (1/35, 1-15)            | 16                             | 0% (0/56, 0-6)        |

### Large, held out

26 commits.

| Method                | Commits with a false alarm | Old violations reported as new | New violations missed |
| --------------------- | -------------------------- | ------------------------------ | --------------------- |
| rule-count            | 4% (1/26, 1-19)            | 3                              | 63% (5/8, 31-86)      |
| selector              | 27% (7/26, 14-46)          | 19                             | 0% (0/8, 0-32)        |
| html-hash             | 31% (8/26, 17-50)          | 32                             | 0% (0/8, 0-32)        |
| dom-similarity        | 4% (1/26, 1-19)            | 1                              | 13% (1/8, 2-47)       |
| dom-similarity-strict | 15% (4/26, 6-34)           | 12                             | 13% (1/8, 2-47)       |
| source                | 4% (1/26, 1-19)            | 30                             | 50% (4/8, 22-78)      |

## Does the report of `source` name a JSX line that the change touched?

| Rule            | Correct reports on reversed fixes | Of them at a changed line |
| --------------- | --------------------------------- | ------------------------- |
| color-contrast  | 164                               | 71% (117/164, 64-78)      |
| whole page      | 0                                 | none                      |
| all other rules | 279                               | 96% (268/279, 93-98)      |

## Cases

| Case                           | Set   | Violations   | New | rule-count: right, wrong | selector: right, wrong | html-hash: right, wrong | dom-similarity: right, wrong | dom-similarity-strict: right, wrong | source: right, wrong |
| ------------------------------ | ----- | ------------ | --- | ------------------------ | ---------------------- | ----------------------- | ---------------------------- | ----------------------------------- | -------------------- |
| acs_chennai-big1               | tuned | 16 -> 16     | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| acs_chennai-big2               | tuned | 16 -> 16     | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| acs_chennai-ctl                | small | 16 -> 16     | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| acs_chennai-held1              | held  | 16 -> 16     | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| acs_chennai-held2              | held  | 16 -> 16     | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| acs_chennai-reg                | fix   | 0 -> 16      | 16  | 16, 0                    | 16, 0                  | 16, 0                   | 16, 0                        | 16, 0                               | 16, 0                |
| agency-landing-page-big1       | tuned | 1 -> 1       | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| agency-landing-page-big2       | tuned | 1 -> 10      | 9   | 9, 0                     | 9, 0                   | 9, 0                    | 9, 0                         | 9, 0                                | 9, 0                 |
| agency-landing-page-ctl        | small | 13 -> 13     | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| agency-landing-page-held1      | held  | 1 -> 1       | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| agency-landing-page-reg        | fix   | 10 -> 13     | 3   | 3, 0                     | 3, 4                   | 3, 4                    | 3, 0                         | 3, 0                                | 3, 0                 |
| ansasi-portfolio-big1          | tuned | 80 -> 107    | 27  | 18, 9                    | 27, 0                  | 27, 0                   | 27, 0                        | 27, 0                               | 27, 0                |
| ansasi-portfolio-big2          | tuned | 89 -> 89     | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| ansasi-portfolio-ctl           | small | 89 -> 80     | 5   | 0, 0                     | 4, 3                   | 5, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| ansasi-portfolio-held1         | held  | 85 -> 89     | 4   | 1, 3                     | 4, 5                   | 4, 15                   | 3, 1                         | 3, 1                                | 0, 0                 |
| ansasi-portfolio-reg           | fix   | 20 -> 107    | 87  | 77, 10                   | 87, 0                  | 87, 0                   | 87, 0                        | 87, 0                               | 87, 0                |
| blue-lagoon-website-big1       | tuned | 39 -> 40     | 6   | 0, 1                     | 6, 9                   | 6, 10                   | 3, 0                         | 6, 0                                | 6, 0                 |
| butanol-calculator-big2        | tuned | 563 -> 563   | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| butanol-calculator-ctl         | small | 564 -> 564   | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| butanol-calculator-reg         | fix   | 564 -> 564   | 116 | 116, 0                   | 116, 238               | 116, 238                | 116, 0                       | 116, 0                              | 116, 0               |
| capitec-spending-dashboa-big1  | tuned | 54 -> 54     | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| capitec-spending-dashboa-big2  | tuned | 130 -> 130   | 0   | 0, 0                     | 0, 5                   | 0, 5                    | 0, 0                         | 0, 9                                | 0, 0                 |
| capitec-spending-dashboa-ctl   | small | 130 -> 130   | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 7                                | 0, 0                 |
| capitec-spending-dashboa-held1 | held  | 130 -> 130   | 0   | 0, 0                     | 0, 3                   | 0, 3                    | 0, 0                         | 0, 9                                | 0, 0                 |
| capitec-spending-dashboa-held2 | held  | 54 -> 54     | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| capitec-spending-dashboa-reg   | fix   | 1 -> 130     | 129 | 128, 1                   | 129, 1                 | 129, 1                  | 128, 1                       | 128, 1                              | 129, 0               |
| dev-portfolio-big1             | tuned | 2 -> 2       | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| dev-portfolio-big2             | tuned | 0 -> 2       | 2   | 2, 0                     | 2, 0                   | 2, 0                    | 2, 0                         | 2, 0                                | 2, 0                 |
| dev-portfolio-ctl              | small | 2 -> 2       | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| dev-portfolio-held1            | held  | 2 -> 2       | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| dev-portfolio-reg              | fix   | 0 -> 2       | 2   | 2, 0                     | 2, 0                   | 2, 0                    | 2, 0                         | 2, 0                                | 2, 0                 |
| fikabaren-production-opt-big1  | tuned | 67 -> 67     | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| fikabaren-production-opt-ctl   | small | 68 -> 68     | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| garden-planner-big1            | tuned | 51 -> 51     | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| garden-planner-big2            | tuned | 51 -> 51     | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| garden-planner-ctl             | small | 51 -> 51     | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| garden-planner-held1           | held  | 51 -> 51     | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| garden-planner-held2           | held  | 38 -> 37     | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| garden-planner-reg             | fix   | 51 -> 51     | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| glaive-character-builder-big1  | tuned | 20 -> 19     | 0   | 0, 0                     | 0, 1                   | 0, 1                    | 0, 0                         | 0, 0                                | 0, 0                 |
| glaive-character-builder-big2  | tuned | 73 -> 18     | 0   | 0, 0                     | 0, 10                  | 0, 17                   | 0, 0                         | 0, 2                                | 0, 0                 |
| glaive-character-builder-ctl   | small | 19 -> 19     | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| glaive-character-builder-held1 | held  | 20 -> 20     | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| glaive-character-builder-held2 | held  | 18 -> 19     | 2   | 1, 0                     | 2, 2                   | 2, 2                    | 2, 0                         | 2, 1                                | 2, 0                 |
| glaive-character-builder-reg   | fix   | 0 -> 14      | 14  | 14, 0                    | 14, 0                  | 14, 0                   | 14, 0                        | 14, 0                               | 14, 0                |
| hospudka-pod-bousovem-big1     | tuned | 2 -> 2       | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| hospudka-pod-bousovem-big2     | tuned | 2 -> 2       | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| hospudka-pod-bousovem-ctl      | small | 2 -> 2       | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| hospudka-pod-bousovem-held1    | held  | 2 -> 2       | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| hospudka-pod-bousovem-held2    | held  | 2 -> 2       | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| hospudka-pod-bousovem-reg      | fix   | 0 -> 1       | 1   | 1, 0                     | 1, 0                   | 1, 0                    | 1, 0                         | 1, 0                                | 1, 0                 |
| merath-website-big1            | tuned | 0 -> 0       | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| merath-website-ctl             | small | 0 -> 0       | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| merath-website-reg             | fix   | 0 -> 0       | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| multi-tool-site-2-reg          | fix   | 6 -> 7       | 2   | 2, 0                     | 2, 5                   | 2, 5                    | 2, 0                         | 2, 0                                | 2, 0                 |
| multi-tool-site-3-reg          | fix   | 1206 -> 1207 | 1   | 1, 0                     | 1, 1200                | 1, 1201                 | 1, 0                         | 1, 0                                | 1, 0                 |
| multi-tool-site-big1           | tuned | 22 -> 22     | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| multi-tool-site-big2           | tuned | 22 -> 22     | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| multi-tool-site-ctl            | small | 22 -> 22     | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| multi-tool-site-held1          | held  | 22 -> 22     | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| multi-tool-site-held2          | held  | 22 -> 22     | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| multi-tool-site-reg            | fix   | 19 -> 22     | 6   | 6, 0                     | 6, 8                   | 6, 8                    | 6, 0                         | 6, 1                                | 6, 0                 |
| myportfolio-big1               | tuned | 10 -> 9      | 0   | 0, 0                     | 0, 4                   | 0, 5                    | 0, 0                         | 0, 0                                | 0, 0                 |
| myportfolio-big2               | tuned | 10 -> 10     | 0   | 0, 0                     | 0, 9                   | 0, 9                    | 0, 0                         | 0, 0                                | 0, 0                 |
| myportfolio-ctl                | small | 9 -> 9       | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| myportfolio-held1              | held  | 9 -> 9       | 0   | 0, 0                     | 0, 3                   | 0, 3                    | 0, 0                         | 0, 0                                | 0, 0                 |
| myportfolio-held2              | held  | 9 -> 9       | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| myportfolio-reg                | fix   | 0 -> 9       | 9   | 9, 0                     | 9, 0                   | 9, 0                    | 9, 0                         | 9, 0                                | 9, 0                 |
| portfolio-website-ctl          | small | 43 -> 43     | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| portfolio-website-held2        | held  | 35 -> 34     | 0   | 0, 0                     | 0, 0                   | 0, 1                    | 0, 0                         | 0, 0                                | 0, 30                |
| portfolio-website-reg          | fix   | 21 -> 43     | 33  | 22, 0                    | 33, 0                  | 33, 0                   | 33, 0                        | 33, 0                               | 33, 0                |
| portfolios-big1                | tuned | 14 -> 14     | 0   | 0, 0                     | 0, 2                   | 0, 3                    | 0, 0                         | 0, 0                                | 0, 0                 |
| portfolios-big2                | tuned | 15 -> 14     | 0   | 0, 0                     | 0, 1                   | 0, 2                    | 0, 0                         | 0, 0                                | 0, 0                 |
| portfolios-ctl                 | small | 11 -> 11     | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| portfolios-held1               | held  | 17 -> 14     | 0   | 0, 0                     | 0, 1                   | 0, 1                    | 0, 0                         | 0, 0                                | 0, 0                 |
| portfolios-held2               | held  | 19 -> 18     | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| portfolios-reg                 | fix   | 7 -> 11      | 4   | 4, 0                     | 4, 0                   | 4, 0                    | 4, 0                         | 4, 0                                | 4, 0                 |
| react-final-project-big1       | tuned | 1 -> 1       | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| react-final-project-big2       | tuned | 0 -> 1       | 1   | 1, 0                     | 1, 0                   | 1, 0                    | 1, 0                         | 1, 0                                | 1, 0                 |
| react-final-project-ctl        | small | 1 -> 1       | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| react-final-project-reg        | fix   | 0 -> 1       | 1   | 1, 0                     | 1, 0                   | 1, 0                    | 1, 0                         | 1, 0                                | 1, 0                 |
| the-omk-office-v1-jaas-l-big1  | tuned | 27 -> 33     | 7   | 5, 2                     | 7, 24                  | 7, 24                   | 7, 2                         | 7, 6                                | 7, 16                |
| the-omk-office-v1-jaas-l-big2  | tuned | 27 -> 27     | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| the-omk-office-v1-jaas-l-ctl   | small | 3 -> 27      | 24  | 23, 1                    | 24, 0                  | 24, 0                   | 24, 0                        | 24, 0                               | 24, 0                |
| the-omk-office-v1-jaas-l-held1 | held  | 27 -> 27     | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| the-omk-office-v1-jaas-l-held2 | held  | 2 -> 3       | 1   | 1, 0                     | 1, 0                   | 1, 0                    | 1, 0                         | 1, 0                                | 1, 0                 |
| tnb-smart-kira-ctl             | small | 2 -> 2       | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| tnb-smart-kira-reg             | fix   | 1 -> 2       | 1   | 1, 0                     | 1, 0                   | 1, 0                    | 1, 0                         | 1, 0                                | 1, 0                 |
| trip-planner-big1              | tuned | 6 -> 6       | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| trip-planner-big2              | tuned | 6 -> 9       | 3   | 2, 1                     | 3, 1                   | 3, 1                    | 3, 0                         | 3, 0                                | 3, 0                 |
| trip-planner-ctl               | small | 9 -> 9       | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| trip-planner-held1             | held  | 5 -> 5       | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| trip-planner-held2             | held  | 6 -> 6       | 0   | 0, 0                     | 0, 1                   | 0, 3                    | 0, 0                         | 0, 1                                | 0, 0                 |
| trip-planner-reg               | fix   | 0 -> 9       | 9   | 9, 0                     | 9, 0                   | 9, 0                    | 9, 0                         | 9, 0                                | 9, 0                 |
| unito-human-computer-int-big1  | tuned | 8 -> 8       | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| unito-human-computer-int-big2  | tuned | 7 -> 8       | 1   | 1, 0                     | 1, 0                   | 1, 0                    | 1, 0                         | 1, 0                                | 1, 0                 |
| unito-human-computer-int-ctl   | small | 7 -> 7       | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| unito-human-computer-int-held1 | held  | 8 -> 8       | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| unito-human-computer-int-held2 | held  | 8 -> 6       | 1   | 0, 0                     | 1, 4                   | 1, 4                    | 1, 0                         | 1, 0                                | 1, 0                 |
| unito-human-computer-int-reg   | fix   | 2 -> 6       | 5   | 5, 0                     | 5, 0                   | 5, 1                    | 5, 0                         | 5, 0                                | 5, 0                 |
| yasirraj-portfolio-big2        | tuned | 97 -> 97     | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| yasirraj-portfolio-ctl         | small | 97 -> 97     | 0   | 0, 0                     | 0, 0                   | 0, 0                    | 0, 0                         | 0, 0                                | 0, 0                 |
| yasirraj-portfolio-reg         | fix   | 93 -> 97     | 4   | 4, 0                     | 4, 0                   | 4, 0                    | 4, 0                         | 4, 0                                | 4, 0                 |

Left out, because the project could not be checked out, installed or rendered: blue-lagoon-website-reg, blue-lagoon-website-ctl, fikabaren-production-opt-reg, little-mathematician-rea-reg, little-mathematician-rea-ctl, the-omk-office-v1-jaas-l-reg, yasirraj-portfolio-big1, fikabaren-production-opt-big2, butanol-calculator-big1, portfolio-website-big1, portfolio-website-big2, fikabaren-production-opt-held1, portfolio-website-held1, dev-portfolio-held2.

Reversed fixes left out, because no scanned state showed a new violation: garden-planner-reg, merath-website-reg.

Two scans of the same commit differed for `source`: capitec-spending-dashboa-reg, fikabaren-production-opt-big1, portfolios-big2.
