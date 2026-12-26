# Build brief: split, a couple expense-sharing simulator (static, bilingual, private)

You are building a small static website in this repository. Read this whole brief, propose a short plan, then build it step by step. The brief is the source of truth. If something is missing, choose the simplest option and record it in `README.md` under "Decisions".

## 1. Goal

The site is called **split**, in lowercase, in both languages.

A couple living in Switzerland can compare five ways of sharing household costs when incomes and working rates differ. The page shows what each partner pays and what each has left, and lets them agree on how much part-time work serves the home.

**Success looks like this:** on a phone, a couple changes a few values, understands the difference between the five methods within two minutes, and shares or prints the result.

### In scope

- Simulator with live results
- Explanation of the five methods
- Studies and sources
- Information on taxes, marriage and cohabitation in Switzerland
- Practical guide for the couple
- English and French
- Share link, and print or save as PDF

### Out of scope

- Any tax calculation. Users enter income **after tax**.
- Accounts, backend, database, analytics, cookies, ads
- Saving values on the device
- Canton-specific tax rates

## 2. Technical constraints

- Plain HTML, CSS and JavaScript (ES modules). No framework, no bundler, no build step.
- No runtime dependency. Development tests use Node's built-in test runner only.
- No external request of any kind: no CDN, web font, remote image, embed or API. Use system fonts and inline or local SVG.
- Works in current Safari (iOS), Chrome, Firefox and Edge.
- All asset paths are **relative**, because a GitHub Pages project site is served from `https://<owner>.github.io/<repository>/`.
- Code, comments, commit messages, file names and `README.md` are in English.

### File structure

```text
docs/                 published folder
  index.html          English page
  fr/index.html       French page
  assets/
    styles.css
    calc.js           pure calculation, no DOM access
    state.js          defaults, validation, share-link encoding
    ui.js             DOM rendering and events
    strings.js        dynamic interface strings, en and fr
    favicon.svg
  .nojekyll
tests/
  calc.test.js
  state.test.js
  parity.test.js
package.json          "name": "split", "private": true, "type": "module", "test": "node --test"
README.md
SPEC.md               this file
```

Static content lives in each HTML page, so it stays readable without JavaScript. Only text generated at runtime lives in `strings.js`.

## 3. Privacy requirements

- Everything is calculated in the browser. Values never leave the device unless the user copies a share link.
- Do not use cookies, `localStorage`, `sessionStorage`, IndexedDB, service workers, `fetch`, `XMLHttpRequest`, `sendBeacon` or WebSocket.
- Values are lost when the page is closed or reloaded. Say so in the interface.
- Add this policy to both pages:

```html
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">
```

- The policy forbids inline scripts and inline style attributes in the HTML. Set dynamic bar widths through the DOM (`element.style.width`) or SVG attributes.
- **Be accurate about hosting.** GitHub states that it logs and stores visitors' IP addresses for security purposes on GitHub Pages. The page must not claim that "nothing at all is collected". Use the privacy text in section 9.

### Owner anonymity

- Do not show the owner's name, email or profile link on the site, in metadata, in `package.json`, in `README.md` or in code comments. Do not add an author or copyright line.
- The repository is public, so commits show the Git author name and email. Before the first commit, display the current `git config user.name` and `user.email` and ask the owner whether to use a pseudonym and GitHub's `noreply` address for this repository only.

### Share link

- Create the link only when the user presses the share button. Never write values to the address bar while the user types.
- Put the values in the URL **fragment** (`#v=1&...`), never in the query string. Browsers do not send the fragment to the server.
- Show the warning from section 9 next to the button: anyone with the link can read the values.
- Use the Clipboard API, with a selectable text field as fallback. Offer `navigator.share` when available.
- On load, parse the fragment, validate every value, clamp it to its allowed range, then remove the fragment with `history.replaceState`. Ignore unknown keys. An invalid or unsupported link loads the defaults and shows a short message.
- Never insert a value from the URL with `innerHTML`. Use `textContent` or form values.
- The language switch keeps current values by passing them in the fragment of the target page.

## 4. Inputs

All money is in CHF per month. The defaults are a fictional example and must be labelled as such.

| Key | Label (EN) | Label (FR) | Range | Default |
|---|---|---|---|---|
| `status` | Status | Situation | `cohabiting`, `married` | `cohabiting` |
| `children` | Children | Enfants | 0 to 6 | 1 |
| `a.income` | A: income after tax | A : revenu après impôt | 0 to 100000 | 7000 |
| `a.workRate` | A: working rate | A : taux de travail | 0 to 100 %, step 5 | 100 |
| `a.fullTimeIncome` | A: estimated full-time income after tax | A : revenu estimé à 100 % après impôt | 0 to 100000 | 7000 |
| `a.homeShare` | A: freed time spent on the home | A : temps libéré consacré au foyer | 0 to 100 %, step 5 | 100 |
| `a.pensionGap` | A: monthly pension gap from part-time work | A : perte de prévoyance liée au temps partiel | 0 to 5000 | 0 |
| `b.income` | B: income after tax | B : revenu après impôt | 0 to 100000 | 3600 |
| `b.workRate` | B: working rate | B : taux de travail | 0 to 100 %, step 5 | 60 |
| `b.fullTimeIncome` | B: estimated full-time income after tax | B : revenu estimé à 100 % après impôt | 0 to 100000 | 6000 |
| `b.homeShare` | B: freed time spent on the home | B : temps libéré consacré au foyer | 0 to 100 %, step 5 | 100 |
| `b.pensionGap` | B: monthly pension gap from part-time work | B : perte de prévoyance liée au temps partiel | 0 to 5000 | 400 |
| `household` | Shared costs, excluding children | Charges communes hors enfants | 0 to 50000 | 5000 |
| `perChild` | Costs per child, including childcare | Frais par enfant, garde comprise | 0 to 20000 | 2000 |

### Input behaviour

- Optional first names replace "A" and "B" on screen and in print. Maximum 20 characters. **Do not** include names in the share link.
- When income or working rate changes and the user has not edited the full-time estimate, set it to `income / (workRate / 100)`, rounded to the nearest 10.
- Once the user edits the full-time estimate, stop overwriting it and offer a "Recalculate estimate" button.
- At a working rate of 0 %, the estimate cannot be derived. Ask for it.
- At a working rate of 100 %, hide the full-time estimate, home share and pension gap. They have no effect.
- Hide `perChild` when `children` is 0.
- `status` does not change the formulas. It changes the guidance shown in sections 6 and 9.
- Accept `7000`, `7 000`, `7'000` and `7’000` as the same amount. Show errors beside the field and keep the last valid results visible, marked as outdated.

## 5. Calculation

Implement this logic in `docs/assets/calc.js`. Keep full precision and round only for display.

```js
export function simulate({ a, b, household, children = 0, perChild = 0 }) {
  const homeShare = (p) => (p.workRate < 100 ? p.homeShare / 100 : 0);
  const lost = (p) => Math.max(0, p.fullTimeIncome - p.income) * homeShare(p);
  const pension = (p) => p.pensionGap * homeShare(p);
  const costs = household + children * perChild;
  const total = a.income + b.income;
  if (!(total > 0)) return null;
  const balance = total - costs;
  const pa = pension(a), pb = pension(b), pool = balance - pa - pb;
  const incomeShare = a.income / total;
  const capA = a.income + lost(a), capB = b.income + lost(b);
  const capacityShare = capA / (capA + capB);
  const method = (leftA, leftB, savA = 0, savB = 0) => ({
    left: { a: leftA, b: leftB },
    pays: { a: a.income - leftA, b: b.income - leftB },
    savings: { a: savA, b: savB },
  });
  return {
    costs, balance, lost: { a: lost(a), b: lost(b) },
    equalSplit: method(a.income - costs / 2, b.income - costs / 2),
    proRata: method(balance * incomeShare, balance * (1 - incomeShare)),
    equalLeft: method(balance / 2, balance / 2),
    proRataPension: method(pool * incomeShare, pool * (1 - incomeShare), pa, pb),
    homeAdjusted: method(pool * capacityShare, pool * (1 - capacityShare), pa, pb),
  };
}
```

### The five methods

| # | Key | Name (EN) | Name (FR) | Rule |
|---|---|---|---|---|
| 1 | `equalSplit` | Fifty-fifty | Moitié-moitié | Each pays half the costs |
| 2 | `proRata` | Proportional to income | Prorata des revenus | Each pays the same percentage of income |
| 3 | `equalLeft` | Equal money left | Reste égal | Both keep the same amount |
| 4 | `proRataPension` | Proportional + pension | Prorata + prévoyance | Method 2, with the pension gap treated as a shared cost |
| 5 | `homeAdjusted` | Adjusted for home time | Ajusté au temps pour le foyer | Income given up for the home counts as a contribution |

### Invariants to test

For every method, within 0.000001:

- `pays.a + pays.b = costs + savings.a + savings.b`
- `left.a + left.b = balance - savings.a - savings.b`
- With both home shares at 0 %, methods 4 and 5 equal method 2.
- Swapping A and B swaps the results.

### Test cases

Each partner is written as `income / workRate / homeShare / fullTimeIncome / pensionGap`. Costs are `household / children / perChild`. Results are `A left, B left` in CHF, rounded to 0.01.

| Case | A | B | Costs | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|---|---|---|
| T1 default | 7000/100/0/7000/0 | 3600/60/100/6000/400 | 5000/1/2000 | 3500, 100 | 2377.36, 1222.64 | 1800, 1800 | 2113.21, 1086.79 | 1723.08, 1476.92 |
| T2 personal time | 7000/100/0/7000/0 | 3600/60/0/6000/400 | 5000/1/2000 | 3500, 100 | 2377.36, 1222.64 | 1800, 1800 | 2377.36, 1222.64 | 2377.36, 1222.64 |
| T3 half for home | 7000/100/0/7000/0 | 3600/60/50/6000/400 | 5000/1/2000 | 3500, 100 | 2377.36, 1222.64 | 1800, 1800 | 2245.28, 1154.72 | 2016.95, 1383.05 |
| T4 equal, no child | 6000/100/0/6000/0 | 6000/100/0/6000/0 | 5000/0/2000 | 3500, 3500 | 3500, 3500 | 3500, 3500 | 3500, 3500 | 3500, 3500 |
| T5 no income for B | 8000/100/0/8000/0 | 0/0/100/5000/500 | 5000/2/1000 | 4500, -3500 | 1000, 0 | 500, 500 | 500, 0 | 307.69, 192.31 |
| T6 both part-time | 4800/80/100/6000/200 | 4000/80/100/5000/200 | 4500/1/1500 | 1800, 1000 | 1527.27, 1272.73 | 1400, 1400 | 1309.09, 1090.91 | 1309.09, 1090.91 |
| T7 costs exceed income | 4000/100/0/4000/0 | 2000/50/100/4000/300 | 5000/1/2000 | 500, -1500 | -666.67, -333.33 | -500, -500 | -866.67, -433.33 | -650, -650 |

Also test that two zero incomes return `null`.

## 6. Results

- Update results immediately after a valid change.
- Show method 5 and method 2 first, side by side on wide screens and stacked on phones. Show all five in a comparison below.
- For each method show: what A pays, what B pays, the percentage of each income, what each has left, and pension savings per person.
- Show the amount paid and the amount left side by side for each person, each with its label and in the same size and weight.
- Use horizontal bars for money left, directly under that amount. A and B keep the same colour everywhere and always have a text label.
- Negative payment: label the amount "Receives" (CHF 193) instead of showing a negative payment. Do not show a percentage.
- Negative money left: show the negative amount with a text warning.
- `balance < 0`: show "Shared costs exceed your combined income" above the results.
- `balance >= 0` but pension savings exceed the balance: explain that the pension amount is not affordable at these values.
- Both incomes at 0: ask for at least one income and show no results.
- Format numbers with `Intl.NumberFormat` using `en-CH` or `fr-CH`, without decimals.

### Suggested method

Show one suggestion, labelled as a judgement of fairness and not as a scientific result. Apply the first matching rule:

1. Any partner works below 100 % with a home share above 0 %: suggest method 5.
   - Cohabiting: add that a pension gap has to be compensated explicitly.
   - Married: add that pension assets built up during marriage are normally split in a divorce, so the pension amount can be discussed.
2. Otherwise, the lower income is at least 90 % of the higher one: suggest method 1 or 2.
3. Otherwise: suggest method 2.

## 7. Page structure

1. Header: site name `split` as the `h1`, tagline, one-sentence promise, language switch
2. Simulator: inputs, then results
3. The five methods
4. Taxes, marriage and cohabitation
5. What research says
6. Practical guide
7. Limits, privacy, sources

Use the same `id` values for matching sections in both languages. `parity.test.js` checks that both pages have the same section ids, form field names and external links, and that `strings.js` has the same keys in both languages.

## 8. Design

- Sober and precise. Light background, dark text, generous spacing, large clear figures.
- One neutral palette plus two data colours, one for A and one for B. The two must stay distinguishable for colour-blind users.
- No gradient, decorative illustration, stock photo or animation beyond short state transitions. Respect `prefers-reduced-motion`.
- Mobile first at 360 px wide. No horizontal scrolling of the page. Touch targets at least 44 px.
- Pair every slider with a numeric field. Use native form controls.
- Meet WCAG 2.2 AA: labels, visible focus, full keyboard use, contrast, logical headings. Announce a short result summary through one polite live region, delayed by about 500 ms.
- Set `lang` on each page and add `hreflang` links between them.

### Print and PDF

- A "Print or save as PDF" button calls `window.print()`.
- The print stylesheet fits A4 and shows: site name, tagline, date, all inputs, the five-method comparison, the suggestion and the limits. Hide controls, navigation and long explanations.
- Bars stay readable in black and white through labels and values.

## 9. Content

Write natural English and French, not word-for-word translations. Use plain words and short sentences. French uses "vous". Never present A or B as a man or a woman. Do not add facts beyond this section.

### Core interface text

| Use | English | French |
|---|---|---|
| Site name | split | split |
| Tagline | Sharing costs as a couple | Partager les dépenses en couple |
| Page title (`<title>`) | split: sharing costs as a couple | split : partager les dépenses en couple |
| Promise | Compare five ways to share costs when your incomes or working hours differ. | Comparez cinq façons de partager les dépenses quand vos revenus ou vos taux de travail diffèrent. |
| Example label | Fictional example. Replace it with your own figures. | Exemple fictif. Remplacez-le par vos chiffres. |
| Home share help | Of the time freed by part-time work, how much goes to children and housework? At 60 %, two days are freed. If one and a half serve the home, enter 75 %. | Sur le temps libéré par le temps partiel, quelle part va aux enfants et au ménage ? À 60 %, deux jours sont libérés. Si un jour et demi sert au foyer, indiquez 75 %. |
| Income help | Use your monthly income after social contributions and tax. If you receive one joint tax bill, subtract your share first. One simple option is to split the bill in proportion to your incomes. | Indiquez votre revenu mensuel après cotisations sociales et impôt. Si vous recevez une facture d'impôt commune, déduisez d'abord votre part. Une option simple est de la répartir au prorata de vos revenus. |
| Estimate help | This estimate assumes income after tax rises in line with working rate. Tax is progressive, so the real amount is often lower. Correct it if you know better. | Cette estimation suppose que le revenu après impôt suit le taux de travail. L'impôt étant progressif, le montant réel est souvent plus bas. Corrigez-le si vous le connaissez. |
| Pension help | Compare your pension statements at both working rates. The default is only an example. | Comparez vos certificats de prévoyance aux deux taux de travail. La valeur par défaut n'est qu'un exemple. |
| Share warning | The link contains your figures. Anyone who has it can read them. | Le lien contient vos chiffres. Toute personne qui le possède peut les lire. |
| Suggestion label | A fairness judgement, not a scientific result | Un jugement d'équité, pas un résultat scientifique |
| Costs too high | Shared costs exceed your combined income. | Vos charges communes dépassent vos revenus. |
| Privacy | Your figures are calculated in your browser. This site does not store them, send them to a server, or use cookies or analytics. The site is hosted by GitHub, which logs visitors' IP addresses for security purposes. | Vos chiffres sont calculés dans votre navigateur. Ce site ne les enregistre pas, ne les envoie à aucun serveur et n'utilise ni cookies ni outil de mesure d'audience. Il est hébergé par GitHub, qui enregistre les adresses IP des visiteurs pour des raisons de sécurité. |
| Disclaimer | General information, not legal, tax or financial advice. | Informations générales, sans valeur de conseil juridique, fiscal ou financier. |

### The five methods

For each method, give the rule, one strength, one weakness and when it fits.

| # | Strength | Weakness | Fits when |
|---|---|---|---|
| 1 | Very simple | Can leave the lower earner with almost nothing | Incomes and working rates are close |
| 2 | Follows real means | Treats part-time work for the family as a private choice | Salaries differ but rates are equal, or freed time is personal |
| 3 | Same personal spending money | Ignores personal reasons for working less | The couple pools everything |
| 4 | Repairs part of the lost pension | Does not compensate lost salary | Proportional sharing is kept, but one pension suffers |
| 5 | Adapts to each situation | Requires agreement on a percentage | Part-time work serves the home, fully or partly |

State clearly that method 5 is this site's own construction and has not been validated by a study.

### Taxes, marriage and cohabitation

Heading note: "Checked in December 2026" / "Vérifié en décembre 2026".

- Use after-tax income for sharing, because tax rules can give a family advantage to only one partner.
- **Example, Geneva:** when unmarried parents live together with a minor child and no maintenance payment, the parent with the higher net income receives the splitting rate. The child deduction is shared equally. Rules vary by canton. Source: S6.
- Individual taxation takes effect on 1 January 2032, whatever the marital status. Cantonal rates still have to be set. Source: S7.

| Topic | Married | Cohabiting | Source |
|---|---|---|---|
| Work at home | Recognised as a contribution to the family's maintenance (Civil Code, art. 163) | No equivalent rule between partners; agree in writing | S8 |
| Separation, occupational pension | In principle, each receives half of what the other built up during the marriage | No split of pension assets | S9, S10 |
| Separation, AHV/AVS | Income earned during the marriage is split equally | No income splitting | S9 |
| Child maintenance | Depends on the situation | A parent's contribution can also cover earnings lost through childcare | S11 |
| Death, AHV/AVS | Survivor's pension under conditions | No widow's or widower's pension | S12 |
| Inheritance | Legal heir | Not a legal heir | S10 |

- Unmarried parents with joint custody can agree in writing to share child-raising credits equally or give them to one parent. Source: S13.
- A simple written cohabitation agreement can record the method, home share and pension compensation. Source: S11.

### What research says

Lead with: "Pooling money and feeling that costs are fair go with better relationships, but proof of cause is limited. No study we read identifies one best formula."

| Study | Finding | Limits to show beside it | Source |
|---|---|---|---|
| Olson et al., 2023 | After two years, couples assigned to a joint account rated their relationship higher. In a separate survey, partial merging did not show the same benefits. | 230 US couples in first marriages. 34 % of the joint-account group completed no follow-up, against 12 % and 6 % in the other groups. | S1 |
| Gladstone et al., 2022 | Over about 12 to 14 years, 24.2 % of couples who pooled everything separated, against 26.2 % with partial pooling and 30.2 % with separate money. | Association in a British cohort, not proof of cause. Only one of the six studies was randomised. | S2 |
| Gillespie et al., 2019 | Feeling that shared expenses are fair predicted relationship quality better than feeling that housework is fair. | Non-representative online sample, one point in time. | S3 |
| Carlson et al., 2020 | Women who did most housework were less satisfied. Perceived fairness accounted for 71 % of that gap. | 487 US couples with children, 2006 data, one point in time. | S4 |
| University of Zurich, 2024 | About 30 % of mothers who had underestimated the cost of part-time work increased their hours after being informed. | Swiss public school teachers. Summary page read, not the full paper. | S5 |

Add this caution: full pooling does not suit everyone. It reduces independence and may make controlling behaviour easier. Source: S1.

### Practical guide

1. List shared costs: housing, food, childcare, children's insurance, shared holidays.
2. Each records two typical weeks: paid work, childcare, housework and personal time.
3. Agree on the home share. Rounding to the nearest 25 % is enough.
4. Choose a method and calculate it on income after tax.
5. Choose accounts: everything pooled, or one joint and two personal accounts. Research favours full pooling; three accounts keep more independence.
6. Put the agreement in writing, especially if you are not married.
7. Review it once a year and after any change in work, income, childcare or status.

Close with: if total hours of paid work and home work are very unequal, money alone will not fix the imbalance.

### Limits

- The home share covers only time freed by part-time work, not evenings and weekends.
- The full-time income is an estimate.
- Savings, property, debts, benefits and career effects are not included.
- The suggested method is an opinion.

### Sources

| Id | Reference | Link |
|---|---|---|
| S1 | Olson, Rick, Small and Finkel (2023), "Common Cents", Journal of Consumer Research | https://doi.org/10.1093/jcr/ucad020 |
| S2 | Gladstone, Garbinsky and Mogilner (2022), Journal of Personality and Social Psychology | https://doi.org/10.1037/pspi0000388 |
| S3 | Gillespie, Peterson and Lever (2019), PLoS ONE | https://doi.org/10.1371/journal.pone.0214204 |
| S4 | Carlson, Miller and Rudd (2020), Socius | https://doi.org/10.1177/2378023120924805 |
| S5 | University of Zurich (2024), "Informed Moms, Equal Future" | https://econ.uzh.ch/en/news/research_news_2024/informed_moms.html |
| S6 | Canton of Geneva, family deductions | https://www.ge.ch/document/637/telecharger |
| S7 | RSM Switzerland (2026), individual taxation from 2032 | https://www.rsm.global/switzerland/fr/news/reforme-de-limposition-individuelle-en-suisse-entree-en-vigueur-confirmee-au-1er-janvier-2032 |
| S8 | Swiss Civil Code, art. 163 | https://droit-bilingue.ch/rs/lex/1907/00/19070042-a163-en-fr.html |
| S9 | Federal Social Insurance Office, divorce | https://www.bsv.admin.ch/fr/divorce |
| S10 | Raiffeisen (2025), cohabitation in brief | https://www.raiffeisen.ch/rch/fr/connaissances/prevoyance/concubinage-et-prevoyance/bases.html |
| S11 | Raiffeisen, cohabitation factsheet | https://www.raiffeisen.ch/content/dam/www/rch/pdf/privatkunden/vorsorgen-und-absichern/merkblaetter/merkblatt-konkubinat-fr.pdf |
| S12 | Raiffeisen, article on unmarried couples | https://www.raiffeisen.ch/magazine/fr/prevoyance/concubinage.html |
| S13 | AHV/AVS information centre (2019), part-time work and credits | https://www.ahv-iv.ch/fr/Nouvelles-Infos/post/reduziertes-arbeitspensum-und-weiterbildung |

External links use `rel="noopener noreferrer"`.

## 10. Build order

1. Create the structure, `calc.js` and its tests. Do not start the interface until all test cases pass.
2. Create `state.js` with validation, the share link and its tests.
3. Build the English page: simulator, results, then content.
4. Build the French page and the parity tests.
5. Add print styles, accessibility and edge cases.
6. Write `README.md`: purpose, local use, tests, deployment, privacy, how to update content.

Commit after each step with a clear message. Do not push, create a remote repository or enable GitHub Pages without the owner's approval.

### Run locally

ES modules need a local server:

```sh
python3 -m http.server 8000 --directory docs
npm test
```

### Deploy

Document these steps in `README.md`:

1. Create a public GitHub repository named `split` and push to it. GitHub Free requires a public repository for Pages.
2. In Settings, Pages, choose "Deploy from a branch", then `main` and `/docs`.
3. Open `https://<owner>.github.io/split/` and test both languages and a share link.

## 11. Definition of done

- [ ] All tests pass, including T1 to T7 and the invariants
- [ ] Default values show the T1 results, rounded to whole francs
- [ ] The network panel shows requests only for this site's own files
- [ ] No cookie or browser storage entry is created
- [ ] No console error or content security policy violation
- [ ] The share link restores all values except names, and leaves the address bar clean
- [ ] A malformed or hostile link cannot inject content or break the page
- [ ] Switching language keeps the current values
- [ ] Usable by keyboard and at 360 px wide, with no horizontal page scrolling
- [ ] Printed output is complete and readable in black and white
- [ ] Static content is readable with JavaScript disabled, with a note that the simulator needs it
- [ ] English and French contain the same sections, facts and sources
- [ ] The site works from the `/split/` subpath
- [ ] No owner name or email appears in the published site or repository files

When finished, report what was built, the test results, any decision you made, and anything you could not verify.
