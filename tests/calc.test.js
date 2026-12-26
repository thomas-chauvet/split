import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { METHODS, affordability, simulate } from '../docs/assets/calc.js';

const partner = (text) => {
  const [income, workRate, homeShare, fullTimeIncome, pensionGap] = text.split('/').map(Number);
  return { income, workRate, homeShare, fullTimeIncome, pensionGap };
};
const input = (a, b, costs) => {
  const [household, children, perChild] = costs.split('/').map(Number);
  return { a: partner(a), b: partner(b), household, children, perChild };
};

// Expected values: [A left, B left] for methods 1 to 4, without and with the pension gap shared.
const CASES = {
  'T1 default': [input('7000/100/0/7000/0', '3600/60/100/6000/400', '5000/1/2000'),
    [[3500, 100], [2377.36, 1222.64], [1800, 1800], [1938.46, 1661.54]],
    [[3300, -100], [2113.21, 1086.79], [1600, 1600], [1723.08, 1476.92]]],
  'T2 personal time': [input('7000/100/0/7000/0', '3600/60/0/6000/400', '5000/1/2000'),
    [[3500, 100], [2377.36, 1222.64], [1800, 1800], [2377.36, 1222.64]],
    [[3500, 100], [2377.36, 1222.64], [1800, 1800], [2377.36, 1222.64]]],
  'T3 half for home': [input('7000/100/0/7000/0', '3600/60/50/6000/400', '5000/1/2000'),
    [[3500, 100], [2377.36, 1222.64], [1800, 1800], [2135.59, 1464.41]],
    [[3400, 0], [2245.28, 1154.72], [1700, 1700], [2016.95, 1383.05]]],
  'T4 equal, no child': [input('6000/100/0/6000/0', '6000/100/0/6000/0', '5000/0/2000'),
    [[3500, 3500], [3500, 3500], [3500, 3500], [3500, 3500]],
    [[3500, 3500], [3500, 3500], [3500, 3500], [3500, 3500]]],
  'T5 no income for B': [input('8000/100/0/8000/0', '0/0/100/5000/500', '5000/2/1000'),
    [[4500, -3500], [1000, 0], [500, 500], [615.38, 384.62]],
    [[4250, -3750], [500, 0], [250, 250], [307.69, 192.31]]],
  'T6 both part-time': [input('4800/80/100/6000/200', '4000/80/100/5000/200', '4500/1/1500'),
    [[1800, 1000], [1527.27, 1272.73], [1400, 1400], [1527.27, 1272.73]],
    [[1600, 800], [1309.09, 1090.91], [1200, 1200], [1309.09, 1090.91]]],
  'T7 costs exceed income': [input('4000/100/0/4000/0', '2000/50/100/4000/300', '5000/1/2000'),
    [[500, -1500], [-666.67, -333.33], [-500, -500], [-500, -500]],
    [[350, -1650], [-866.67, -433.33], [-650, -650], [-650, -650]]],
};

const near = (actual, expected, tolerance, message) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${message}: ${actual} is not ${expected}`);

for (const [caseName, [figures, ...tables]] of Object.entries(CASES)) {
  for (const sharePension of [false, true]) {
    const name = `${caseName}, pension gap ${sharePension ? 'shared' : 'not shared'}`;
    const values = { ...figures, sharePension };
    const expected = tables[Number(sharePension)];

    test(name, () => {
      const result = simulate(values);
      assert.equal(METHODS.length, expected.length);
      METHODS.forEach((key, i) => {
        near(result[key].left.a, expected[i][0], 0.005001, `${key} A`);
        near(result[key].left.b, expected[i][1], 0.005001, `${key} B`);
        assert.deepEqual(result[key].savings, sharePension ? result.pension : { a: 0, b: 0 });
      });
    });

    test(`${name}: invariants`, () => {
      const result = simulate(values);
      const swapped = simulate({ ...values, a: values.b, b: values.a });
      const personal = simulate({
        ...values, a: { ...values.a, homeShare: 0 }, b: { ...values.b, homeShare: 0 },
      });
      for (const key of METHODS) {
        const { left, pays, savings } = result[key];
        near(pays.a + pays.b, result.costs + savings.a + savings.b, 1e-6, `${key} payments`);
        near(left.a + left.b, result.balance - savings.a - savings.b, 1e-6, `${key} money left`);
        for (const part of ['left', 'pays', 'savings']) {
          near(swapped[key][part].a, result[key][part].b, 1e-6, `${key} swap ${part}`);
          near(swapped[key][part].b, result[key][part].a, 1e-6, `${key} swap ${part}`);
        }
      }
      near(personal.homeAdjusted.left.a, personal.proRata.left.a, 1e-6, 'method 4 equals method 2');
      near(personal.homeAdjusted.left.b, personal.proRata.left.b, 1e-6, 'method 4 equals method 2');
    });
  }
}

test('two zero incomes return null', () => {
  assert.equal(simulate(input('0/0/100/5000/0', '0/0/100/5000/0', '5000/1/2000')), null);
});

test('home share and pension gap have no effect at a full working rate', () => {
  const result = simulate(input('7000/100/100/9000/500', '6000/100/100/9000/500', '5000/0/0'));
  assert.deepEqual(result.homeAdjusted, result.proRata);
});

test('affordability reports excessive costs', () => {
  assert.equal(affordability(simulate(CASES['T1 default'][0])), 'ok');
  assert.equal(affordability(simulate(CASES['T7 costs exceed income'][0])), 'costs');
});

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

test('the worked examples on both pages match the calculation', () => {
  const values = { ...CASES['T1 default'][0], sharePension: true };
  const withGap = simulate(values);
  const withoutGap = simulate({ ...values, b: { ...values.b, pensionGap: 0 } });
  const borne = (key, p) => withoutGap[key].left[p] - withGap[key].left[p];
  const expected = [
    ['A (?:pays|paie)', borne('proRata', 'a')], ['B (?:pays|paie)', borne('proRata', 'b')],
    ['A (?:pays|paie)', borne('homeAdjusted', 'a')], ['B (?:pays|paie)', borne('homeAdjusted', 'b')],
    ['(?:A keeps|A garde)', withGap.homeAdjusted.left.a], ['(?:B keeps|B garde)', withGap.homeAdjusted.left.b],
  ];
  for (const page of ['index.html', 'fr/index.html']) {
    const html = readFileSync(new URL(`../docs/${page}`, import.meta.url), 'utf8').replace(/’|&nbsp;/g, ' ');
    for (const [label, amount] of expected) {
      const text = String(Math.round(amount)).replace(/\B(?=\d{3}$)/, ' ');
      assert.match(html, new RegExp(`>${label} CHF ${text}<`), `${page}: ${label} ${text}`);
    }
  }
});
