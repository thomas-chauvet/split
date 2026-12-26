# 2nd pillar checkbox Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One checkbox makes all four methods count the 2nd pillar gap for cohabiting couples; married couples get a note instead.

**Architecture:** `simulate()` takes a `sharePension` flag and adds the pension amounts to the costs before any method divides them. `toSimulation()` is the only place that combines the checkbox with the status. The UI shows or hides the checkbox, gap fields and notes from the same status.

**Tech Stack:** Plain HTML, CSS and JavaScript modules; `node:test`. No dependency, no build step.

**Spec:** `design/2026-12-26-pension-checkbox-design.md`

## Global Constraints

- Nothing goes in `docs/` except the site: GitHub Pages publishes that folder.
- Both pages keep the same structure, ids, sources and figures. Runtime strings have the same keys in `en` and `fr`.
- French uses a non-breaking space before `:`, `;`, `?` and `!`.
- No storage, network API, inline style or inline script.
- `SPEC.md` is not edited.
- `npm test` passes at the end of every task.

## Review Focus

1. A half-typed gap, then a switch to "Married": results must appear and not stay "outdated" (Task 2, step 5).
2. A link with "Married" and the box ticked: the gap is not counted, and returning to "Cohabiting" shows the box ticked (Task 2, steps 1 and 5).
3. A link made before this change: example figures and the existing message, never a partial load (Task 2, step 1).
4. Box ticked with a gap but a home share of 0 %, or a working rate of 100 %: nothing changes and the note says so (Task 1, step 1; Task 2, step 5).
5. Pension amounts higher than the money left: the warning appears only when the box is ticked (Task 1, step 1).

---

### Task 1: Four methods and a `sharePension` flag

**Files:**
- Modify: `docs/assets/calc.js`, `docs/assets/explain.js`, `docs/assets/strings.js`, `docs/assets/ui.js`, `docs/index.html`, `docs/fr/index.html`
- Test: `tests/calc.test.js`, `tests/explain.test.js`, `tests/state.test.js`

**Interfaces:**
- Produces: `METHODS = ['equalSplit', 'proRata', 'equalLeft', 'homeAdjusted']`.
- Produces: `simulate({ a, b, household, children, perChild, sharePension = false })`. The result gains `pension: { a, b }` (gap × home share, 0 at a rate of 100 %), whatever the flag. `result[method].savings` equals `pension` when the flag is true, otherwise zeros.
- `affordability(result)` and `explain(method, values, result, format)` keep their signatures.

- [ ] **Step 1: Update the calculation tests.** Each case in `CASES` gets two expected tables, checked with `sharePension` false and true. Values are A / B left, methods in order:

| Case | Unticked | Ticked |
|---|---|---|
| T1 | 3500/100, 2377.36/1222.64, 1800/1800, 1938.46/1661.54 | 3300/−100, 2113.21/1086.79, 1600/1600, 1723.08/1476.92 |
| T2 | 3500/100, 2377.36/1222.64, 1800/1800, 2377.36/1222.64 | same as unticked |
| T3 | 3500/100, 2377.36/1222.64, 1800/1800, 2135.59/1464.41 | 3400/0, 2245.28/1154.72, 1700/1700, 2016.95/1383.05 |
| T4 | 3500/3500 for all | same as unticked |
| T5 | 4500/−3500, 1000/0, 500/500, 615.38/384.62 | 4250/−3750, 500/0, 250/250, 307.69/192.31 |
| T6 | 1800/1000, 1527.27/1272.73, 1400/1400, 1527.27/1272.73 | 1600/800, 1309.09/1090.91, 1200/1200, 1309.09/1090.91 |
| T7 | 500/−1500, −666.67/−333.33, −500/−500, −500/−500 | 350/−1650, −866.67/−433.33, −650/−650, −650/−650 |

  Run the invariants for both flag values; the "personal time equals method 2" invariant now covers `homeAdjusted` only. Then:

```js
test('the pension warning appears only when the gap is shared', () => {
  const tight = input('4000/100/0/4000/0', '3200/50/100/6000/400', '5000/1/2000');
  assert.equal(affordability(simulate({ ...tight, sharePension: true })), 'pension');
  assert.equal(affordability(simulate(tight)), 'ok');
});
test('a gap that is not due to the home is never shared', () => {
  for (const b of ['3600/60/0/6000/400', '3600/100/100/3600/400']) {
    const values = input('7000/100/0/7000/0', b, '5000/1/2000');
    const shared = simulate({ ...values, sharePension: true });
    assert.deepEqual(shared.pension, { a: 0, b: 0 });
    assert.deepEqual(shared, simulate(values));
  }
});
```

  In the worked-example test, use `sharePension: true`, and `proRata` in place of `proRataPension`. In `state.test.js`, the defaults give `[[3500, 100], [2377, 1223], [1800, 1800], [1938, 1662]]`.

- [ ] **Step 2: Update `explain.test.js`.** For each case, run the existing checks with `simulate({ ...toSimulation(values), sharePension })` for both values. Add: for the default example, every method has `pension` lines when shared, and none when not.
- [ ] **Step 3: Run `npm test`.** Expected: failures in the calculation, explanation and defaults tests.
- [ ] **Step 4: Implement `simulate`.** Every method divides `costs + savings.a + savings.b`; fifty-fifty takes half of that sum from each income. `costs` and `balance` in the result stay without pension.
- [ ] **Step 5: Implement `explain`.** When `savings.a + savings.b > 0`, every method shows both `pension` lines. Fifty-fifty then shows `costsPension` (costs + both amounts) and `half` of it; the others show `pool`. When the sum is 0, none of these pension lines appear.
- [ ] **Step 6: Update the strings.** Remove `method.`, `rule.` and `calc.formula.proRataPension`. Then:

| Key | en | fr |
|---|---|---|
| `calc.half` | Half of the total | Moitié du total |
| `calc.costsPension` | Shared costs plus pension amounts | Charges communes plus montants de prévoyance |
| `calc.formula.homeAdjusted` | Each keeps: money left after costs × own counted income ÷ both counted incomes. Counted income is income plus the income given up for the home. | Chacun garde : le reste après les charges × son revenu compté ÷ les deux revenus comptés. Le revenu compté est le revenu plus le revenu abandonné pour le foyer. |
| `calc.formula.pension` | The pension amounts are first added to the shared costs. | Les montants de prévoyance sont d'abord ajoutés aux charges communes. |
| `notice.pension` | Your income covers the shared costs, but not the amount set aside for the pension. | Vos revenus couvrent les charges communes, mais pas le montant mis de côté pour la prévoyance. |

  `renderCalculation` in `ui.js` shows `calc.formula.pension` after the formula only when there are savings. `renderMethod` reads the gap from `result.pension` instead of `result.proRataPension.savings`.
- [ ] **Step 7: Update the methods in both pages.** Remove the "Proportional + pension" fold. Rename `method-5` to `method-4`, `method-5-steps` to `method-4-steps`, and "Method 5" to "Method 4" in that fold, its steps and the "own construction" sentence. Change "five ways", "The five methods" and their French versions to four, including the meta description. "The five studies" stays.
- [ ] **Step 8: Run `npm test`.** Expected: all pass.
- [ ] **Step 9: Commit** "Count the pension gap in every method or none".

---

### Task 2: Checkbox, married couples, links and print

**Files:**
- Modify: `docs/assets/state.js`, `docs/assets/ui.js`, `docs/assets/strings.js`, `docs/assets/styles.css`, `docs/index.html`, `docs/fr/index.html`
- Test: `tests/state.test.js`

**Interfaces:**
- Consumes: `simulate({ …, sharePension })` and `result.pension` from Task 1.
- Produces: field `sharePension: { type: 'choice', options: ['no', 'yes'], initial: 'no' }`; `toSimulation(values).sharePension` is a boolean, true only for `'yes'` with status `'cohabiting'`; `LINK_VERSION = '2'`.

- [ ] **Step 1: Write the failing tests.** Add `sharePension: 'yes'` to the round-trip values and expect the prefix `v=2&`. In the hostile links, replace `link({ v: '2' })` with `link({ v: '1' })`, and add `link({ sharePension: null })` and `link({ sharePension: 'true' })`. Add:

```js
test('the pension gap is shared only by cohabiting couples who ask for it', () => {
  const shared = (changes) => toSimulation({ ...DEFAULTS, ...changes }).sharePension;
  assert.equal(shared({}), false);
  assert.equal(shared({ sharePension: 'yes' }), true);
  assert.equal(shared({ sharePension: 'yes', status: 'married' }), false);
});
```

- [ ] **Step 2: Run `npm test`.** Expected: the state tests fail.
- [ ] **Step 3: Implement `state.js`, then add the controls to both pages**, first inside `#results-body`:

```html
<div id="pension-choice">
  <label><input type="checkbox" name="sharePension" value="yes" form="inputs" aria-describedby="pension-help" autocomplete="off"> Share the 2nd pillar gap in all methods</label>
  <p id="pension-help" class="small">Counts the pension lost to home time as a shared cost. Payments then include the amount set aside for it. <a href="#pension">What is the pension gap?</a></p>
  <p id="pension-empty" class="small" hidden>There is no gap to share with these figures, so this box changes nothing.</p>
</div>
<p id="pension-married" class="small" hidden>For married couples, the 2nd pillar built up during the marriage is in principle split equally in a divorce, so it isn't counted here. Part-time work still lowers your total pension. Source: <a href="#s8">S8</a>.</p>
```

  French copy: "Partager la perte de 2e pilier dans toutes les méthodes" · "Compte la prévoyance perdue pour le foyer comme une charge commune. Les paiements comprennent alors le montant mis de côté. Qu'est-ce que la perte de prévoyance ?" · "Il n'y a pas de perte à partager avec ces chiffres : cette case ne change rien." · "Pour les couples mariés, le 2e pilier accumulé pendant le mariage est en principe partagé à parts égales en cas de divorce. Il n'est donc pas compté ici. Le temps partiel réduit quand même votre prévoyance totale. Source : S8."

  The next line keeps only "Bars show the money each person has left." The note about a 100 % rate says "the settings below" instead of "the next three settings", in both languages and for both partners, because married couples see only two.
- [ ] **Step 4: Implement `ui.js` and the style.**
  - `form.elements.sharePension` works through the `form` attribute, but its events do not bubble to the form: give it its own `input` listener that calls `readField` with `'yes'` or `'no'`, then `update()`. `writeField` sets `checked` for it.
  - `isVisible('x.pensionGap')` is true only when `values.status` is `'cohabiting'`. This hides the field and ignores its errors.
  - `#pension-choice` and `#pension-married` follow `values.status`; `#pension-empty` shows when both `result.pension` amounts are 0.
  - "Pension gap not covered" is not shown when `shown.status` is `'married'`.
  - Print: add a row `print.sharePension` ("2nd pillar gap shared" / "Perte de 2e pilier partagée") with `print.yes` / `print.no` (Yes, No / Oui, Non). It and the gap row show `print.notUsed` when married. Hide `#pension-choice` in print; the married note prints.
  - The label is at least 2.75rem high and the box 1.25rem, like the status choices.
- [ ] **Step 5: Check in a browser** with a temporary Playwright script in the scratchpad, on both pages at 390 px and 1280 px wide:
  - By default the box is unticked and B shows "Pension gap not covered: CHF 400". Ticked: B has −100 left in method 1, 1’477 in method 4, and "Set aside for own pension: CHF 400" in all four.
  - Type `abc` in B's gap, then choose "Married": no outdated notice, gap fields and box hidden, note visible, method 4 shows 1’938 / 1’662. Back to "Cohabiting": the field and its error return.
  - Tick, choose "Married", create a link and open it: married results. "Cohabiting" then shows the box ticked.
  - Tick, switch language: still ticked.
  - B's home share at 0 %: the "nothing to share" note appears.
  - A `v=1` link shows the example figures and the "not valid" message.
  - Print preview for each status fits as before; no console error; no horizontal scroll.
- [ ] **Step 6: Run `npm test`.** Expected: all pass.
- [ ] **Step 7: Commit** "Add the 2nd pillar checkbox for cohabiting couples".

---

### Task 3: Explanations and README

**Files:**
- Modify: `docs/index.html`, `docs/fr/index.html`, `README.md`
- Test: `tests/calc.test.js` (the worked-example test from Task 1)

- [ ] **Step 1: Update the pension steps in both pages.**
  - Intro, after the first paragraph: the checkbox is for cohabiting couples; for married couples the loss is in principle shared through the split in a divorce (S8).
  - Step 3: "With the box ticked, every method does this. The couple puts the CHF 400 into savings for B's retirement."
  - Step 4 titles: "Box unticked: nothing is set aside" (B loses CHF 400), "Box ticked, method 2: shared in proportion to income" (264 / 136), "Box ticked, method 4: income given up for the home also counts" (215 / 185). Add the sentence "Methods 1 and 3 share it equally: CHF 200 each."
- [ ] **Step 2: Update method 4, step by step.** Its CHF 3’200 is after the pension amount, so the intro says "The example is the same, with the 2nd pillar box ticked."
- [ ] **Step 3: Update `#calc-note`.** Check first: the home share, the full-time income (an estimate used in method 4), and the pension gap when it is shared.
- [ ] **Step 4: Update `README.md`.** Four methods throughout. Add decisions: the removed method and why; the checkbox and its default; married couples; old links stop working; design documents live in `design/` because `docs/` is published.
- [ ] **Step 5: Search for leftovers.** `grep -rnE "proRataPension|method-5|[Mm]ethods? (4 and )?5|[Mm]éthodes? (4 et )?5|five (ways|methods)|cinq (façons|méthodes)" docs README.md` finds only README text about the original brief.
- [ ] **Step 6: Run `npm test`**, and view both folds in the browser. Expected: all pass, bars match their amounts.
- [ ] **Step 7: Commit** "Explain the 2nd pillar checkbox", then push `claude/gracious-shannon-fd1fyf`.
