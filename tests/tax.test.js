// Recomputes the Geneva tax example shown on both pages. When rates change, update them here and
// copy the new results to the pages.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Upper limit of each bracket and its rate, 2026: art. 17 RCEPF (source S16).
const GENEVA = [[18700, 0], [22530, 0.073], [24784, 0.082], [27036, 0.091], [29290, 0.10], [34922, 0.109],
  [39428, 0.113], [43935, 0.123], [48441, 0.128], [77730, 0.132], [127297, 0.142]];
// Start of each bracket, tax at that point and rate above it, 2026: art. 36 LIFD (source S17).
const FEDERAL = [[15200, 0, 0.0077], [33200, 138.6, 0.0088], [43500, 229.2, 0.0264], [58000, 612, 0.0297],
  [76200, 1152.5, 0.0594], [82100, 1502.95, 0.066]];
const FEDERAL_FAMILY = [[29700, 0, 0.01], [53400, 237, 0.02], [61300, 395, 0.03], [79100, 929, 0.04]];

function geneva(taxable, splitting) {
  const income = splitting ? taxable / 2 : taxable;
  let base = 0, from = 0;
  for (const [to, rate] of GENEVA) {
    base += Math.max(0, Math.min(income, to) - from) * rate;
    from = to;
  }
  // Cantonal surcharge 47.5 %, reduction 12 %, home care 1 %, City of Geneva 45.49 %.
  return base * (splitting ? 2 : 1) * (1.475 * 0.88 + 0.01 + 0.4549);
}

function federal(taxable, family) {
  const income = Math.floor(taxable / 100) * 100;
  const [from, base, rate] = (family ? FEDERAL_FAMILY : FEDERAL).findLast(([start]) => income >= start);
  return base + (income - from) * rate - (family ? 263 : 0);
}

// Premiums: 6000 per adult and half of the child's 1800 in Geneva; federal limits 1800 and half of 700.
const noChild = (net) => (geneva(net - 6000, false) + federal(net - 1800, false)) / 12;
// Each parent deducts half of the childcare (6000) and of the child (5268 in Geneva, 3400 federal).
const oneChild = (net, family) =>
  (geneva(net - 6900 - 6000 - 5268, family) + federal(net - 2150 - 6000 - 3400, family)) / 12;

test('the Geneva tax example on both pages matches the 2026 rates', () => {
  const alex = [noChild(90000), oneChild(90000, true)];
  const sam = [noChild(43200), oneChild(43200, false)];
  const rows = [alex, sam, [alex[0] + sam[0], alex[1] + sam[1]]];
  const expected = rows.flatMap(([before, after]) => [before, after, before - after].map(Math.round));
  for (const page of ['index.html', 'fr/index.html']) {
    const html = readFileSync(new URL(`../docs/${page}`, import.meta.url), 'utf8');
    const table = html.slice(html.indexOf('id="tax-table"'), html.indexOf('</table>', html.indexOf('id="tax-table"')));
    const shown = [...table.matchAll(/<td[^>]*>([\d’]+)</g)].map(([, text]) => Number(text.replace('’', '')));
    assert.deepEqual(shown, expected, page);
  }
});
