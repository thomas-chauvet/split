# Form limits and whole francs

Status: approved on 2026-12-26

## Intent

Refuse unrealistic figures, explain each error, and use whole francs only, so that nobody trusts or shares a result built on figures that make no sense.

## Limits

Amounts are in CHF per month. The maximums are a judgement, not official figures.

| Field | Before | Now |
|---|---|---|
| Income after tax, full-time income | 0 to 100000 | 0 to 40000 |
| Shared costs, excluding children | 0 to 50000 | 0 to 25000 |
| Costs per child | 0 to 20000 | 0 to 6000 |
| Pension gap | 0 to 5000 | 0 to 3000 |

Children (0 to 6) and percentages (0 to 100, in steps of 5) do not change.

## Behaviour

- **Numbers are integers.** `7000.50` gives "Enter whole francs, without centimes". `7000`, `7 000` and `7'000` still work.
- **For part-time work, full-time income cannot be lower than income.** The error shows on the full-time field. The rule does not apply at a working rate of 100 %, where the field is hidden.
- **Every amount is shown in whole francs**, including the calculations. Only the display is rounded: the calculation keeps full precision. A note in each calculation says that sums can differ by a franc.
- **A share link that breaks a limit is refused as a whole**, with the existing message. It is no longer clamped, because the reader would see figures that the sender never entered. Centimes in older links are rounded. Links within the limits still load, so the link version does not change.
- **Creating a link with errors stays blocked**, and moves the focus to the first field to correct.

## Approaches

- **Extend the form's own checks (chosen).** The checks, messages and tests already exist, in both languages.
- **Browser number fields.** They do not accept `7'000`, and their messages follow the browser's language, not the page's.
- **Correct values silently.** Quiet, but results would then use figures the user did not enter.

## Out of scope

Warnings for figures that are allowed but unusual, and changes to the four methods.
