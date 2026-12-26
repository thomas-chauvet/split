# Design: one 2nd pillar checkbox for all methods

Approved on 26 December 2026. Kept outside `docs/`, because GitHub Pages publishes that folder.

## Intent

Compare the methods on equal terms. Until now the results mixed two questions: how costs are split, and whether the pension gap is covered. Methods 4 and 5 always counted the gap; methods 1 to 3 never did.

## Goals

- One checkbox makes every method count the 2nd pillar gap, or none.
- Four methods: fifty-fifty, proportional to income, equal money left, adjusted for home time.
- The gap concerns cohabiting couples only.

## Non-goals and anti-goals

- No estimate of the gap: users still enter it.
- No AHV/AVS or 3rd pillar calculation.
- No method is suggested or highlighted.
- The page must not imply that marriage removes the loss. It shares it.

## Approaches

1. **Remove method 4 and add the checkbox (chosen).** Method 4 is method 2 plus the gap, so ticking the box reproduces it. Cost: the "five methods" text changes everywhere.
2. Keep method 4. Less text to change, but methods 2 and 4 are identical when ticked, and method 4 ignores the box when unticked.

For married couples: hide the checkbox (chosen), rather than offer it with a warning. In a divorce, each spouse is in principle entitled to half of the 2nd pillar savings the other built up during the marriage (source S8).

## Behaviour

**Calculation.** The amount counted per person is unchanged: pension gap × home share, and zero at a working rate of 100 %. When counted, the amounts of both people are added to the shared costs before any method divides them, and are set aside for the person who has the gap.

| Example figures, A / B left | Unticked | Ticked |
|---|---|---|
| 1. Fifty-fifty | 3500 / 100 | 3300 / −100 |
| 2. Proportional to income | 2377.36 / 1222.64 | 2113.21 / 1086.79 |
| 3. Equal money left | 1800 / 1800 | 1600 / 1600 |
| 4. Adjusted for home time | 1938.46 / 1661.54 | 1723.08 / 1476.92 |

**Cohabiting.**
- One checkbox for the couple, just above the results, unticked by default because the example gap is not the user's figure.
- Label: "Share the 2nd pillar gap in all methods". Help: "Counts the pension lost to home time as a shared cost."
- Unticked: each person with a gap keeps the line "Pension gap not covered".
- Ticked: that line becomes "Set aside for own pension", in every method. The calculations and the "not affordable" warning follow the box.
- When there is no gap to count, a short note says that the box changes nothing.

**Married.**
- The checkbox, the pension gap fields and the "not covered" line are hidden. The gap is never counted.
- A note replaces the checkbox: "For married couples, the 2nd pillar built up during the marriage is in principle split equally in a divorce, so it isn't counted here. Part-time work still lowers your total pension." It cites S8.
- Returning to "Cohabiting" restores the gap amounts and the checkbox choice.
- An invalid value in a hidden gap field does not block the results.

**Sharing and print.** The choice is a new field in share links, so the link version goes up and older links show the example figures with the existing message. It is kept when switching language. The print lists it for cohabiting couples and shows the gap and the choice as "not used" for married ones.

**Text.** Explanations, worked examples, README and tests are updated in English and French, with the same structure in both pages. SPEC.md stays as the original brief; the README records the difference.

## Left to the builder

Exact styling of the checkbox, wording of the remaining text, and code structure.
