# a11ydiff

a11ydiff scans a React app with axe and records where each violating element is written in the source. It compares two scans and reports only the defects that are new. A pull request that moves, wraps, renames or extracts code does not raise old defects again, because elements are matched by source location and not by selector or HTML.

An excerpt of a real report, made by the end-to-end test on the shop example (a button without a name was added):

```markdown
## Accessibility: 2 new defects

0 fixed, 10 already there.

### Buttons must have discernible text

- **Written at:** `src/components/IconButton.tsx:16`
- **Used at:** `src/components/Header.tsx:23` (`IconButton`), from `src/App.tsx:20` (`Header`), from `src/main.tsx:8` (`App`)
- **Element:** `<button type="button" class="round-button"><svg ...></svg></button>`
- **Selector:** `.round-button:nth-child(1)`
- **Seen in:** `catalog`, `cart`, `checkout`, `checkout, gift`
- **Rule:** [button-name](https://dequeuniversity.com/rules/axe/4.14/button-name?application=axeAPI), critical
```

In the full report each location is a link to the file and line when you pass `--repo`.

## Use it

The package is not on npm yet. Install it from a local clone:

```sh
git clone https://github.com/palademian-jose/a11ydiff.git
cd a11ydiff
npm ci
npm run build
mkdir -p ../your-app/vendor
npm pack --pack-destination ../your-app/vendor
cd ../your-app
npm install --save-dev ./vendor/a11ydiff-0.1.0.tgz
npx playwright install chromium
```

Commit the file in `vendor`, so that `npm ci` finds it in CI.

Add the Vite plugin before the React plugin. Enable it only for scans, so a normal build has no locations in it. The plugin adds a `data-a11y-src` attribute to every JSX element.

```ts
// vite.config.ts
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { a11yDiffSource } from 'a11ydiff';

export default defineConfig({
  plugins: [process.env.A11YDIFF ? a11yDiffSource() : null, react()],
});
```

Describe the pages and states to scan in `a11ydiff.config.ts`. A state with a `path` opens that path. A state without one continues from the state before it, and `run` can bring the page into the state, for example by opening a dialog.

```ts
// a11ydiff.config.ts
import { defineConfig } from 'a11ydiff';

export default defineConfig({
  url: 'http://localhost:5173',
  states: [
    { name: 'catalog', path: '/' },
    { name: 'cart', path: '/#cart' },
    { name: 'checkout', path: '/#checkout' },
    { name: 'checkout, gift', run: (page) => page.getByRole('checkbox').first().check() },
  ],
});
```

Start the dev server with the variable set, then scan:

```sh
A11YDIFF=1 npx vite --port 5173 &
npx a11ydiff scan --out snapshot.json
```

```sh
npx a11ydiff scan [--config a11ydiff.config.ts] [--url <address>] [--out snapshot.json]
npx a11ydiff compare <base.json> <head.json> [--out report.md] [--json report.json] [--repo <address>]
```

`scan` exits with 0 when it saved a snapshot, and with 2 when something went wrong. A state that shows no element from your source counts as wrong: an app that crashed has no violations, and must not pass. `compare` exits with 0 when there are no new defects, with 1 when there are new defects, and with 2 when something went wrong. Without `--out`, `compare` prints the report. A snapshot holds the source files, so two snapshots can be compared on any machine.

A GitHub Actions example for your project. It scans the base and the head commit and compares them. Adapt the server start to your project.

```yaml
name: Accessibility
on: pull_request

permissions:
  contents: read
  pull-requests: write

jobs:
  a11y:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with:
          path: head
      - uses: actions/checkout@v7
        with:
          ref: ${{ github.event.pull_request.base.sha }}
          path: base
      - uses: actions/setup-node@v7
        with:
          node-version: 24
      - name: Scan both commits
        run: |
          port=5173
          for side in base head; do
            pushd $side
            npm ci
            npx playwright install --with-deps chromium
            A11YDIFF=1 npx vite --port $port --strictPort > vite.log 2>&1 &
            curl --silent --output /dev/null --retry 30 --retry-delay 1 --retry-all-errors http://localhost:$port
            npx a11ydiff scan --url http://localhost:$port --out ../$side.json
            popd
            port=$((port + 1))
          done
      - name: Compare
        run: |
          head/node_modules/.bin/a11ydiff compare base.json head.json --out report.md \
            --repo "https://github.com/${{ github.repository }}/blob/${{ github.sha }}"
      - name: Show the report
        if: always()
        run: cat report.md >> "$GITHUB_STEP_SUMMARY"
```

The check fails when `compare` exits with 1. Each commit gets its own port, so the second scan can never read the first server. The base commit must already contain the package, the plugin and the config, so the check starts to work on the pull request after the one that adds them. The scan loop was tested locally, the workflow as a whole was not.

## How matching works

The build plugin writes the position of every JSX element into the page, as `file:line:col|Component|tag`. The collector runs axe, reads that attribute from each violating element, and also reads the React component call sites that rendered it. The result is a chain from the element up to the root, for example `IconButton` used in `Header`, used in `App`.

To compare two scans, each base element must be paired with its head element. The pairing has four steps:

1. Subtrees that are unique and identical apart from whitespace are linked, largest first. This follows code that was moved, wrapped or extracted to another file.
2. Elements that start on lines the line diff keeps are linked.
3. A component that each scan's source calls exactly once is linked to its only call.
4. The rest are linked by similarity of attributes, text, neighbours and place, most similar first. A component call is only linked to a call with the same name or the same import.

A violation is identified by its element and the call sites around it, after base locations are mapped to head locations. A violation with no location falls back to DOM similarity.

```mermaid
flowchart TD
  A[Vite plugin adds data-a11y-src to JSX] --> B[Scan: axe on each state]
  B --> C[Collector reads locations and component call sites]
  C --> D[Snapshot: violations plus source files]
  D --> E[Map base elements to head elements]
  E --> F{Location found?}
  F -->|yes| G[Match by element and call sites]
  F -->|no| H[Match by DOM similarity]
  G --> I[New defects]
  H --> I
```

## Experiment

Question: does the source location match violations across refactors better than fingerprints do?

Method. Two React apps were scanned: the shop in `examples/shop` and a separate app, trace-explorer. A seeded random generator made pull requests. Each one starts from a base revision with old defects in it, applies random harmless refactors (wrap, extract, reorder, retag, reword, rename a class, reformat and others), and in half of the pull requests adds one or two new defects. In hard mode there are more old defects, larger refactors, and pull requests that fix old defects while adding new ones. Every element has a ground-truth id that follows it through the edits. The matchers never see the ids.

Six matchers were compared:

- `rule-count` counts violations of each rule per state.
- `selector` uses rule and CSS selector as the key.
- `html-hash` hashes rule, normalised HTML and selector.
- `dom-similarity` pairs old and new violations by the rendered element only. `dom-similarity-strict` is the same with a higher threshold.
- `source` is the matcher described above.

`selector` and `html-hash` are my reimplementations of published ideas. They are not runs of those tools. The thresholds of the DOM matchers and of the source matcher were tuned on the shop app only. trace-explorer was held out.

In the tables, the range after each percentage is a 95% Wilson interval. "Harmless PRs that fail" are false alarms. "New defects missed" are misses. The last column is the share of reported defects that are really new.

### shop, normal, seed 11

150 pull requests: 78 add no defect, 72 add 181. 0 could not be built or scanned and are left out.

| Method                | Harmless PRs that fail | New defects missed  | Reported defects that are really new |
| --------------------- | ---------------------- | ------------------- | ------------------------------------ |
| rule-count            | 0% (0/78, 0-5)         | 35% (63/181, 28-42) | 63% (118/186, 56-70)                 |
| selector              | 24% (19/78, 16-35)     | 0% (0/181, 0-2)     | 69% (181/261, 64-75)                 |
| html-hash             | 29% (23/78, 21-40)     | 0% (0/181, 0-2)     | 66% (181/276, 60-71)                 |
| dom-similarity        | 0% (0/78, 0-5)         | 0% (0/181, 0-2)     | 100% (181/181, 98-100)               |
| dom-similarity-strict | 0% (0/78, 0-5)         | 0% (0/181, 0-2)     | 100% (181/181, 98-100)               |
| source                | 0% (0/78, 0-5)         | 0% (0/181, 0-2)     | 100% (181/181, 98-100)               |

### shop, hard, seed 12

150 pull requests: 74 add no defect, 76 add 236. 0 could not be built or scanned and are left out.

| Method                | Harmless PRs that fail | New defects missed  | Reported defects that are really new |
| --------------------- | ---------------------- | ------------------- | ------------------------------------ |
| rule-count            | 0% (0/74, 0-5)         | 33% (77/236, 27-39) | 65% (159/245, 59-71)                 |
| selector              | 86% (64/74, 77-92)     | 1% (2/236, 0-3)     | 29% (234/801, 26-32)                 |
| html-hash             | 97% (72/74, 91-99)     | 1% (3/236, 0-4)     | 25% (233/938, 22-28)                 |
| dom-similarity        | 0% (0/74, 0-5)         | 4% (9/236, 2-7)     | 100% (227/227, 98-100)               |
| dom-similarity-strict | 5% (4/74, 2-13)        | 0% (1/236, 0-2)     | 96% (235/244, 93-98)                 |
| source                | 1% (1/74, 0-7)         | 0% (0/236, 0-2)     | 99% (236/238, 97-100)                |

### trace-explorer, normal, seed 11

99 pull requests: 60 add no defect, 39 add 85. 1 could not be built or scanned and are left out.

| Method                | Harmless PRs that fail | New defects missed | Reported defects that are really new |
| --------------------- | ---------------------- | ------------------ | ------------------------------------ |
| rule-count            | 0% (0/60, 0-6)         | 21% (18/85, 14-31) | 79% (67/85, 69-86)                   |
| selector              | 7% (4/60, 3-16)        | 0% (0/85, 0-4)     | 84% (85/101, 76-90)                  |
| html-hash             | 5% (3/60, 2-14)        | 0% (0/85, 0-4)     | 82% (85/104, 73-88)                  |
| dom-similarity        | 0% (0/60, 0-6)         | 0% (0/85, 0-4)     | 100% (85/85, 96-100)                 |
| dom-similarity-strict | 0% (0/60, 0-6)         | 0% (0/85, 0-4)     | 100% (85/85, 96-100)                 |
| source                | 0% (0/60, 0-6)         | 0% (0/85, 0-4)     | 100% (85/85, 96-100)                 |

### trace-explorer, hard, seed 12

100 pull requests: 55 add no defect, 45 add 104. 0 could not be built or scanned and are left out.

| Method                | Harmless PRs that fail | New defects missed  | Reported defects that are really new |
| --------------------- | ---------------------- | ------------------- | ------------------------------------ |
| rule-count            | 2% (1/55, 0-10)        | 30% (31/104, 22-39) | 68% (73/108, 58-76)                  |
| selector              | 62% (34/55, 49-73)     | 1% (1/104, 0-5)     | 32% (103/318, 27-38)                 |
| html-hash             | 84% (46/55, 72-91)     | 1% (1/104, 0-5)     | 29% (103/352, 25-34)                 |
| dom-similarity        | 2% (1/55, 0-10)        | 5% (5/104, 2-11)    | 96% (99/103, 90-98)                  |
| dom-similarity-strict | 4% (2/55, 1-12)        | 4% (4/104, 2-9)     | 93% (100/107, 87-97)                 |
| source                | 2% (1/55, 0-10)        | 2% (2/104, 1-7)     | 97% (102/105, 92-99)                 |

The files in `experiment/results` also hold a table of false alarms by kind of change. Reproduce a run with `npm run experiment -- <app> <pull requests> <seed> <normal|hard>`, for example `npm run experiment -- shop 150 12 hard`. trace-explorer is expected in a folder next to this repository.

Conclusion.

- Keys made of rule and selector, or of an HTML hash, fail many harmless pull requests. In hard mode they fail 62% to 97% of them.
- Source matching does not. It fails 0% to 2% of harmless pull requests and misses 0% to 2% of new defects.
- A DOM similarity matcher that is tuned well ties with source matching. The intervals overlap or touch in every table. The claim that source is better than DOM similarity is not supported by this data.
- What source adds for certain is the file and line, and the chain of call sites, in the report.

## Real commits

Question: on real commits, does a11ydiff catch a defect that comes back, and stay quiet on an ordinary change?

Method. A search on GitHub found 25 commits that fix a defect axe can detect, in 23 small open-source React and Vite apps: portfolios, landing pages, calculators and dashboards with demo data. There are two kinds of case.

- **Reversed fixes.** The base is the fix and the head is the commit before it, so the head brings the defect back.
- **Ordinary commits.** One small commit per project was chosen by hand. The large ones were chosen by a rule: of the 60 commits before the fix, those that change the most lines of existing JSX and are not about accessibility. The first two per project were used to improve the matcher. The next two were held out, and were scanned after the last change to it.

Each side was checked out, installed without install scripts, served by Vite and scanned. The base was scanned twice to find unstable pages. Of 117 cases, 14 are left out because a side could not be checked out on Windows or did not render, and 2 because no scanned page showed the fixed element. `experiment/real/results/summary.md` names them.

Labels. Where the base has no violation of a rule on a page, a violation in the head is new. The others were labelled by reading the code, without seeing which method had reported them. For the ordinary commits this was done twice. The two passes agree on 249 of 252. The labels and reasons are in `experiment/real/manual.json`. A defect that every method missed is not counted.

Reversed fixes, 19 cases:

| Method                | Cases caught         | New violations missed | Old violations reported as new | Cases with one    |
| --------------------- | -------------------- | --------------------- | ------------------------------ | ----------------- |
| rule-count            | 100% (19/19, 83-100) | 5% (22/443, 3-7)      | 11                             | 11% (2/19, 3-31)  |
| selector              | 100% (19/19, 83-100) | 0% (0/443, 0-1)       | 1456                           | 32% (6/19, 15-54) |
| html-hash             | 100% (19/19, 83-100) | 0% (0/443, 0-1)       | 1458                           | 37% (7/19, 19-59) |
| dom-similarity        | 100% (19/19, 83-100) | 0% (1/443, 0-1)       | 1                              | 5% (1/19, 1-25)   |
| dom-similarity-strict | 100% (19/19, 83-100) | 0% (1/443, 0-1)       | 2                              | 11% (2/19, 3-31)  |
| source                | 100% (19/19, 83-100) | 0% (0/443, 0-1)       | 0                              | 0% (0/19, 0-17)   |

Large ordinary commits, held out, 26 cases:

| Method                | Commits with a false alarm | Old violations reported as new | New violations missed |
| --------------------- | -------------------------- | ------------------------------ | --------------------- |
| rule-count            | 4% (1/26, 1-19)            | 3                              | 63% (5/8, 31-86)      |
| selector              | 27% (7/26, 14-46)          | 19                             | 0% (0/8, 0-32)        |
| html-hash             | 31% (8/26, 17-50)          | 32                             | 0% (0/8, 0-32)        |
| dom-similarity        | 4% (1/26, 1-19)            | 1                              | 13% (1/8, 2-47)       |
| dom-similarity-strict | 15% (4/26, 6-34)           | 12                             | 13% (1/8, 2-47)       |
| source                | 4% (1/26, 1-19)            | 30                             | 50% (4/8, 22-78)      |

Does the report name a line that caused the defect? For the correct reports of `source` on the reversed fixes, the test asks whether the change touched the opening tag of the element or of one of its call sites.

| Rule            | Correct reports on reversed fixes | Of them at a changed line |
| --------------- | --------------------------------- | ------------------------- |
| color-contrast  | 164                               | 71% (117/164, 64-78)      |
| all other rules | 279                               | 96% (268/279, 93-98)      |

A colour usually changes in a style sheet, so there a JSX line is often not the cause.

What went wrong.

- The one false alarm of `source` on the held-out commits is 30 reports. The commit copied `Projects.jsx` to a new folder and left the old file behind, unused. The old elements were linked to the unused copy.
- All 4 defects that `source` missed there are new entries in one list. The report counts a place in the code once, so a list that already had the defect can grow without a report.
- The commits used for improvement showed that a new provider around the app made every old defect new. That is fixed. One commit of that set still fails, with 16 wrong reports after a rewrite of the page frame.
- The first version of this study, still in the history of this repository, was wrong. A shell removed the `^` from `<commit>^`, so ordinary commits were compared with themselves, and two pages that did not render were counted. The scripts now check both, and `scan` fails when an app does not render.

Conclusion.

- Every method catches the defects that came back. The difference is in the noise. `selector` and `html-hash` raise a false alarm on 27% and 31% of the held-out commits.
- `source` and `dom-similarity` each raise one on 1 of 26. On all 82 ordinary commits together both raise one on 2 and miss 9 of 93 new violations. Nothing here shows that source matching is better at telling old from new. When it fails, it fails for many elements at once: 46 wrong reports against 3.
- What source adds is the place. For rules other than colour contrast, 96% of its reports name a line that the change touched.
- The sample is small and was chosen for ease: small projects whose pages render without a backend. The intervals are wide.

To run the study again, see the header of `experiment/real/run.ts`. It clones the projects and runs their Vite configs, so run it in a place where that is safe.

## Limits

- The synthetic pull requests are mutations. The real ones are reversed fixes in small projects, not pull requests as they were opened.
- A violation belongs to the page state it was seen in. When you add a state to the config, or rename one, the old defects seen there are reported as new once.
- JSX in `.js` files gets no location. React 17 or later is needed.
- The synthetic experiment uses two apps, and the author wrote both.
- In the synthetic experiment, the ground truth reads component call sites with the same code as the source matcher. That makes the test friendlier to the source matcher than a neutral one would be.
- It works with React and Vite only.
- A list that renders more elements with the same old defect is not reported, because there is still one place to fix. A new entry with a missing `alt` text can pass this way.
- A component created without JSX, or with an anonymous default export, can get a less exact call site.
- Server components carry no call sites.
- Snapshots contain source code. Treat them like the repository.
- axe finds only part of all accessibility problems. A clean report does not mean the app is accessible.

## Develop

```sh
npm ci
npm run format:check   # or npm run format to fix
npm run typecheck
npm run build
npx playwright install chromium
npm test
npm run experiment -- shop 60 1 normal
```

Node 22.18 or later is needed. The tests start a Vite server and a Chromium browser. `npx vitest run tests/e2e.test.ts` writes `.work/sample-report.md`. The CI workflow in `.github/workflows/ci.yml` runs the same steps, except the experiment.

## Licence

MIT
