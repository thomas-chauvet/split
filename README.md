# split

A small static website that helps a couple living in Switzerland compare four ways of sharing household costs when incomes and working rates differ. It is available in English and French at <https://split.chaurel.ch/>.

Plain HTML, CSS and JavaScript modules: no framework, no build step, no dependency. The original brief is in [SPEC.md](SPEC.md), and later design documents are in `design/`. They stay out of `docs/`, which GitHub Pages publishes.

## Run locally

ES modules need a local server:

```sh
python3 -m http.server 8000 --directory docs
```

Then open <http://localhost:8000/>.

## Test

With Node.js 22 or later:

```sh
npm test
```

- `tests/explain.test.js`: every line of the calculations shown, recomputed and compared with the tool's result
- `tests/calc.test.js`: the reference cases T1 to T7 with and without the pension gap shared, the invariants and the worked examples
- `tests/state.test.js`: input validation, the full-time estimate and share links, including hostile ones
- `tests/tax.test.js`: the Geneva tax example, recomputed from the 2026 rates
- `tests/parity.test.js`: both pages have the same structure, fields, sources and figures, and use no storage or network API

## Deploy

1. Create a public GitHub repository named `split` and push to it. GitHub Free requires a public repository for Pages.
2. In Settings, Pages, choose "Deploy from a branch", then `main` and `/docs`.
3. Open `https://<owner>.github.io/split/` and test both languages and a share link.

### Custom domain

The site is served at `split.chaurel.ch`. The old `github.io` address redirects there.

1. In Settings, Pages, set the custom domain to `split.chaurel.ch`. GitHub commits it to `docs/CNAME`; keep that file.
2. In the Infomaniak DNS zone of `chaurel.ch`, add a `CNAME` record from `split` to `<owner>.github.io`, without the repository name.
3. When the DNS check passes, tick "Enforce HTTPS". The certificate can take up to 24 hours.

## Privacy

- Everything is calculated in the browser. The site uses no cookie, browser storage, analytics or external request, and a content security policy enforces the last point.
- Figures and first names leave the page only in a share link that the user creates. They are in the URL fragment, which browsers do not send to the server.
- After a link is opened, the figures and names are removed from the address bar. The browser's own history may still have recorded the link.
- GitHub logs visitors' IP addresses for security purposes on GitHub Pages. The privacy text on the site says so.

## Update content

- **Static text** is in `docs/index.html` and `docs/fr/index.html`. Change both, keeping the same structure and ids.
- **Text generated at runtime** is in `docs/assets/strings.js`, with the same keys in `en` and `fr`. Method names appear both there and in the pages.
- **Defaults and ranges** are in `docs/assets/state.js`. The initial `value` attributes in the pages repeat the defaults.
- **Legal and tax facts** carry a "Checked in …" date. Update it when you check the sources again.
- French uses a non-breaking space before `:`, `;`, `?` and `!`.
- If you add, remove or redefine a field, increase `LINK_VERSION` in `state.js`. Older links then show the example figures and a message.

## Decisions

Choices made where the brief left room:

- **Share links must be complete.** A link with a missing or unreadable value is rejected as a whole, so shared figures never mix with example figures. So is a link with a value outside the limits of the form, because the reader would otherwise see corrected figures that the sender never entered. Centimes in older links are rounded.
- **Share links include the first names that are filled in**, unlike the brief, so that the reader sees who is who. The warning next to the button says so. Names are optional in a link, so links created without them still load. Switching language uses the same fragment, so it keeps names too.
- **An estimate counts as edited after loading a link** when it differs from the value derived from income and working rate.
- **The full-time estimate is limited to 40000**, the maximum of its field, and is never below the income.
- **Limits stop typing errors and made-up figures.** Per month: 40000 for incomes, 25000 for shared costs, 6000 per child and 3000 for the pension gap. They are a judgement, not official figures, and lower than in the brief.
- **For part-time work, full-time income cannot be lower than income.** The error shows on the full-time field.
- **At a working rate of 0 %**, the estimate field is emptied and results stay marked as outdated until it is filled in, unless the user had already entered a figure.
- **Amounts are whole francs.** `7000.50` is refused with a message, not rounded. `7,000` and `7.000` are rejected because they are ambiguous.
- **The three part-time settings are hidden at a working rate of 100 %**, as in the brief, because they have no effect. Lowering the rate shows them again with their values. The print lists them as "not used".
- **Long explanations are folded.** The instructions for the site, the methods, both step-by-step parts, taxes and status, the studies and the sources open on demand, and links open the part they lead to. The form, the four results, the research caution, the limits and the privacy text always stay visible.
- **One diagram explains all four methods**, at the top of the methods section. The methods differ only in how they split, so a diagram for each would repeat the rest and suggest that tax depends on the method. It contains no figures and is always visible. The print leaves it out, like the rest of that section.
- **Each method shows its full calculation**, line by line, with the figures in use (`docs/assets/explain.js`). Amounts there are rounded to the franc for display only, and a note says that results worked out by hand can differ slightly. The print includes only the calculations that are open.
- **Only the two percentages have sliders.** Amounts have ranges too wide for a useful slider.
- **Errors appear after half a second, or on leaving the field**, so half-typed numbers are not flagged.
- **A share link cannot be created while a field is invalid**, because it would not match what is on screen. The focus moves to the first field to correct.
- **What each person pays and has left are shown as two equal figures**, each with its own label. The bar sits under the amount left, because it shows only that.
- **All bars share one scale**, so lengths compare across methods.
- **The status also highlights a column** in the marriage and cohabitation table.
- **`hreflang` links are relative**, to keep the site address, which contains the account name, out of the files.
- **The site shows all methods equally and suggests none**, unlike the brief. They appear in order, 1 to 4, without highlighted methods.
- **One checkbox makes every method count the 2nd pillar gap, or none.** The brief counted it only in its methods 4 and 5, which mixed how costs are split with whether the pension is covered. The brief's method 4, "Proportional + pension", was removed because it equals method 2 with the box ticked. The brief's method 5 is now method 4. The box is unticked by default, because the example gap is not the user's figure.
- **The pension gap is not counted for married couples.** A divorce in principle splits the 2nd pillar built up during the marriage, so the loss is already shared. The checkbox and the gap fields are hidden, and a note explains why. Returning to "Cohabiting" restores them.
- **Links created before the checkbox no longer load.** They show the example figures and a message.
- **On narrow screens, the range of results across the four methods stays visible at the bottom of the form** and links to the full results.
- **The pension gap and method 4 are explained with worked examples**, beyond the content in the brief. They use the default figures, and a test checks their results. If the defaults change, update both pages.
- **The pension explanation adds two official sources**, S13 and S14.
- **The sources were checked in December 2026, and some content now differs from the brief.** The brief's Geneva source was replaced (see below). Later sources moved up one number, so S7 to S13 in the brief are S6 to S12 on the site. Child maintenance, child-raising credits and the cohabitation agreement were reworded to match their sources. The Civil Code link now goes to the official publication.
- **The Geneva tax example is static text, not a calculation in the simulator.** Income after tax already includes tax savings for a child. The rule comes from the canton's 2025 tax guide (S15). The figures are our own estimate from the 2026 rates in S16 and S17, with a municipal surcharge of 45.49 for the City of Geneva ([ArCA-2026](https://silgeneve.ch/legis/data/rsg_d3_05p30.htm)). They have not been compared with an official calculator. To update the rates, change them in `tests/tax.test.js` and copy the new results to both pages.
- **The St. Gallen example is static text and shows deductions, not tax.** It is there because the way a couple shares costs can change who gets the tax relief. The rules come from S20 to S22 and the 2026 amounts from S23. S21 and S22 date from 2021, so use them for the rules only. S20 to S22 were read in full in December 2026: case A.3.3 of S21 is the one shown. The child's insurance deduction counts in full because the couple's premiums exceed the limits.
- **Each canton example has its own fold**, so readers open only the one they need.
- **Family allowances are subtracted from the costs per child, not added to an income.** Otherwise the parent who receives them looks richer than they are.
- **S4 now cites communication, not perceived fairness**, because that is the link its abstract reports.
- **The pillar 3a limit is a 2027 amount** (S26). Update it every year.
- **Figures that could not be confirmed were removed from the research table**, keeping the general findings: the separation rates and study design of S2, the 71 % and the "with children" sample of S4, and the dropout rates and "first marriages" sample of S1.
- **Results say when a method leaves a pension gap uncovered**, instead of showing pension savings of zero. They do so for cohabiting couples only.

### Known behaviour of the formulas

When shared costs, or costs plus pension savings, exceed the combined income, there is a deficit to divide instead of money. Methods 2 and 4 divide it with the same proportions, so method 4 gives a larger share of the deficit to a partner who gave up income for the home. The formula follows the brief, and the page shows a warning.
