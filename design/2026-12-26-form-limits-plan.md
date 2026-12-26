# Form limits Implementation Plan

**Goal:** Refuse unrealistic figures and centimes, in the form and in share links.

**Spec:** `design/2026-12-26-form-limits-design.md`

**Constraints:** no dependency; both pages keep the same structure; strings have the same keys in `en` and `fr`; French uses a non-breaking space before `:`, `;`, `?`, `!` and `%`; `SPEC.md` is not edited; `npm test` passes after each task.

## Review focus

1. A small part-time income, such as 41 at 95 %: the site's own estimate, rounded to the nearest 10, must not fall below the income and trigger the new error.
2. Income half-typed or invalid: the full-time field must not show an error based on the previous income.
3. Full-time income below income at a working rate of 100 %: no error and the link loads, because the field is hidden.
4. A link that breaks the full-time rule: refused, never the example figures under the link's values.
5. An old link with centimes at a maximum, such as 40000.40: rounded first, then accepted.

## Task 1: Rules (`docs/assets/state.js`, `tests/state.test.js`, `tests/explain.test.js`)

- [x] Tests, then new maximums.
- [x] `parseField()` returns `{ error: 'whole' }` for an amount with one or two decimals, and `{ error: 'step' }` for a rate or count.
- [x] `isFullTimeTooLow(values, partner)`: true when the rate is below 100 and full-time income is below income.
- [x] `estimateFullTime()` never returns less than the income.
- [x] `decodeShare()` rounds amounts, then refuses values out of range, off their step or breaking the full-time rule.

## Task 2: Form and display (`ui.js`, `strings.js`, both pages, `README.md`)

- [x] Strings `error.whole`, `error.belowIncome`, `calc.rounding`.
- [x] The full-time rule is checked again when income, rate or full-time income changes.
- [x] Calculations use the whole-franc format and show the rounding note.
- [x] A blocked share link moves the focus to the first field with an error.
- [x] Amount fields use `inputmode="numeric"`; the form says "without centimes".
- [x] Check in a browser, in both languages.
