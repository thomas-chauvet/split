import { test } from 'node:test';
import assert from 'node:assert/strict';
import { METHODS, simulate } from '../docs/assets/calc.js';
import { explain } from '../docs/assets/explain.js';
import { DEFAULTS, toSimulation } from '../docs/assets/state.js';
import { STRINGS } from '../docs/assets/strings.js';

const plain = { number: String, percent: (value) => `(${value} / 100)` };
const compute = (expression) => {
  const code = expression.replaceAll('×', '*').replaceAll('÷', '/').replaceAll('−', '-');
  assert.match(code, /^[\d.e+\-*/() ]+$/);
  return Function(`return ${code}`)();
};
const partTime = (p, income, workRate, fullTimeIncome, homeShare, pensionGap) => ({
  [`${p}.income`]: income, [`${p}.workRate`]: workRate, [`${p}.fullTimeIncome`]: fullTimeIncome,
  [`${p}.homeShare`]: homeShare, [`${p}.pensionGap`]: pensionGap,
});

const CASES = {
  'default example': {},
  'both part-time, half for home': { ...partTime('a', 4800, 80, 6000, 50, 200), ...partTime('b', 3333.35, 45, 7410, 35, 199.95) },
  'no child, typed full-time income': { children: 0, ...partTime('b', 3600, 60, 5500, 100, 400) },
  'one income': { ...partTime('b', 0, 0, 5000, 100, 500) },
  'costs exceed income': { household: 9000, children: 3 },
  'full-time income below income': partTime('b', 3600, 60, 3000, 100, 400),
  'estimate at its maximum': partTime('b', 90000, 5, 100000, 100, 0),
};

for (const [name, changes] of Object.entries(CASES)) {
  for (const sharePension of [false, true]) {
    test(`every line shown gives the tool's result: ${name}, pension gap ${sharePension ? 'shared' : 'not shared'}`, () => {
      const values = { ...DEFAULTS, ...changes };
      const result = simulate({ ...toSimulation(values), sharePension });
      for (const method of METHODS) {
        const lines = explain(method, values, result, plain);
        for (const { label, expression, value, note } of lines) {
          for (const { [`calc.${label}`]: text, [`calc.note.${note}`]: noteText } of Object.values(STRINGS)) {
            assert.ok(text, label);
            assert.ok(!note || noteText, note);
          }
          if (!expression || note === 'capped') continue;
          const tolerance = note === 'rounded' ? 5 : 1e-6;
          assert.ok(Math.abs(compute(expression) - value) <= tolerance, `${method} ${label}: ${expression} = ${value}`);
        }
        const kept = lines.filter((line) => line.label === 'keeps').map((line) => line.value);
        assert.deepEqual(kept, [result[method].left.a, result[method].left.b]);
      }
    });
  }
}

test('pension lines appear in every method when the gap is shared, and in none otherwise', () => {
  for (const sharePension of [false, true]) {
    const result = simulate({ ...toSimulation(DEFAULTS), sharePension });
    for (const method of METHODS) {
      const pension = explain(method, DEFAULTS, result, plain).filter((line) => line.label === 'pension');
      assert.deepEqual(pension.map((line) => line.value), sharePension ? [0, 400] : [], method);
    }
  }
});
