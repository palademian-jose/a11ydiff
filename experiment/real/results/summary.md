| Method                | Reversed fixes caught | Harmless commits that fail | New violations missed | Reported violations that are really new |
| --------------------- | --------------------- | -------------------------- | --------------------- | --------------------------------------- |
| rule-count            | 100% (21/21, 85-100)  | 0% (0/23, 0-14)            | 5% (22/461, 3-7)      | 97% (439/451, 95-98)                    |
| selector              | 100% (21/21, 85-100)  | 4% (1/23, 1-21)            | 0% (0/461, 0-1)       | 24% (461/1923, 22-26)                   |
| html-hash             | 100% (21/21, 85-100)  | 4% (1/23, 1-21)            | 0% (0/461, 0-1)       | 24% (461/1925, 22-26)                   |
| dom-similarity        | 100% (21/21, 85-100)  | 0% (0/23, 0-14)            | 0% (0/461, 0-1)       | 100% (461/462, 99-100)                  |
| dom-similarity-strict | 100% (21/21, 85-100)  | 4% (1/23, 1-21)            | 0% (0/461, 0-1)       | 98% (461/472, 96-99)                    |
| source                | 100% (21/21, 85-100)  | 0% (0/23, 0-14)            | 0% (0/461, 0-1)       | 100% (461/462, 99-100)                  |

Reversed fixes left out of the first column because no scanned state showed a new violation: garden-planner-reg, little-mathematician-rea-reg, merath-website-reg.

| Rule                                                      | Correct reports by source | of them at a changed JSX line |
| --------------------------------------------------------- | ------------------------- | ----------------------------- |
| color-contrast                                            | 181                       | 60% (109/181, 53-67)          |
| whole page (html-has-lang, meta-viewport, document-title) | 2                         | 0% (0/2, 0-66)                |
| all other rules                                           | 278                       | 96% (267/278, 93-98)          |

| Case                         | Kind       | Violations base -> head | Labelled new | source reports | of them new | on a changed line |
| ---------------------------- | ---------- | ----------------------- | ------------ | -------------- | ----------- | ----------------- |
| acs_chennai-ctl              | control    | 16 -> 16                | 0            | 0              | 0           | 0                 |
| acs_chennai-reg              | regression | 0 -> 16                 | 16           | 16             | 16          | 0                 |
| agency-landing-page-ctl      | control    | 13 -> 13                | 0            | 0              | 0           | 0                 |
| agency-landing-page-reg      | regression | 10 -> 13                | 3            | 3              | 3           | 3                 |
| ansasi-portfolio-ctl         | control    | 80 -> 80                | 0            | 0              | 0           | 0                 |
| ansasi-portfolio-reg         | regression | 20 -> 107               | 87           | 87             | 87          | 56                |
| blue-lagoon-website-ctl      | control    | 1 -> 1                  | 0            | 0              | 0           | 0                 |
| blue-lagoon-website-reg      | regression | 1 -> 29                 | 29           | 29             | 29          | 4                 |
| butanol-calculator-ctl       | control    | 564 -> 564              | 0            | 0              | 0           | 0                 |
| butanol-calculator-reg       | regression | 564 -> 564              | 116          | 116            | 116         | 116               |
| capitec-spending-dashboa-ctl | control    | 120 -> 120              | 0            | 0              | 0           | 0                 |
| capitec-spending-dashboa-reg | regression | 3 -> 120                | 116          | 117            | 116         | 116               |
| dev-portfolio-ctl            | control    | 2 -> 2                  | 0            | 0              | 0           | 0                 |
| dev-portfolio-reg            | regression | 0 -> 2                  | 2            | 2              | 2           | 2                 |
| fikabaren-production-opt-ctl | control    | 67 -> 67                | 0            | 0              | 0           | 0                 |
| fikabaren-production-opt-reg | regression | 2 -> 4                  | 2            | 2              | 2           | 0                 |
| garden-planner-ctl           | control    | 51 -> 51                | 0            | 0              | 0           | 0                 |
| garden-planner-reg           | regression | 51 -> 51                | 0            | 0              | 0           | 0                 |
| glaive-character-builder-ctl | control    | 19 -> 19                | 0            | 0              | 0           | 0                 |
| glaive-character-builder-reg | regression | 0 -> 14                 | 14           | 14             | 14          | 14                |
| hospudka-pod-bousovem-ctl    | control    | 2 -> 2                  | 0            | 0              | 0           | 0                 |
| hospudka-pod-bousovem-reg    | regression | 0 -> 1                  | 1            | 1              | 1           | 1                 |
| little-mathematician-rea-ctl | control    | 0 -> 0                  | 0            | 0              | 0           | 0                 |
| little-mathematician-rea-reg | regression | 4 -> 0                  | 0            | 0              | 0           | 0                 |
| merath-website-ctl           | control    | 0 -> 0                  | 0            | 0              | 0           | 0                 |
| merath-website-reg           | regression | 0 -> 0                  | 0            | 0              | 0           | 0                 |
| multi-tool-site-2-reg        | regression | 6 -> 7                  | 2            | 2              | 2           | 2                 |
| multi-tool-site-3-reg        | regression | 1206 -> 1207            | 1            | 1              | 1           | 1                 |
| multi-tool-site-ctl          | control    | 22 -> 22                | 0            | 0              | 0           | 0                 |
| multi-tool-site-reg          | regression | 19 -> 22                | 6            | 6              | 6           | 6                 |
| myportfolio-ctl              | control    | 9 -> 9                  | 0            | 0              | 0           | 0                 |
| myportfolio-reg              | regression | 0 -> 9                  | 9            | 9              | 9           | 9                 |
| portfolio-website-ctl        | control    | 43 -> 43                | 0            | 0              | 0           | 0                 |
| portfolio-website-reg        | regression | 21 -> 43                | 33           | 33             | 33          | 22                |
| portfolios-ctl               | control    | 14 -> 14                | 0            | 0              | 0           | 0                 |
| portfolios-reg               | regression | 7 -> 11                 | 4            | 4              | 4           | 4                 |
| react-final-project-ctl      | control    | 1 -> 1                  | 0            | 0              | 0           | 0                 |
| react-final-project-reg      | regression | 0 -> 1                  | 1            | 1              | 1           | 1                 |
| the-omk-office-v1-jaas-l-ctl | control    | 27 -> 27                | 0            | 0              | 0           | 0                 |
| tnb-smart-kira-ctl           | control    | 2 -> 2                  | 0            | 0              | 0           | 0                 |
| tnb-smart-kira-reg           | regression | 1 -> 2                  | 1            | 1              | 1           | 1                 |
| trip-planner-ctl             | control    | 9 -> 9                  | 0            | 0              | 0           | 0                 |
| trip-planner-reg             | regression | 0 -> 9                  | 9            | 9              | 9           | 9                 |
| unito-human-computer-int-ctl | control    | 7 -> 7                  | 0            | 0              | 0           | 0                 |
| unito-human-computer-int-reg | regression | 2 -> 6                  | 5            | 5              | 5           | 5                 |
| yasirraj-portfolio-ctl       | control    | 97 -> 97                | 0            | 0              | 0           | 0                 |
| yasirraj-portfolio-reg       | regression | 93 -> 97                | 4            | 4              | 4           | 4                 |

Cases where two scans of the same commit differed for `source`: capitec-spending-dashboa-reg, fikabaren-production-opt-ctl.
