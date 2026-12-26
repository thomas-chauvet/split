// The calculation of one method, written out line by line. No DOM access.
// Results come from simulate(); each expression rebuilds them, and the tests compare the two.

import { FIELDS, estimateFullTime, estimateIsEdited, toSimulation } from './state.js';

const PARTNERS = ['a', 'b'];

/**
 * Lines { label, partner, expression, value, note } for one method.
 * `number` and `percent` format the figures inside an expression.
 */
export function explain(method, values, result, { number, percent }) {
  const input = toSimulation(values);
  const { a, b, household, children, perChild } = input;
  const { left, pays, savings } = result[method];
  const term = (value) => (value < 0 ? `(${number(value)})` : number(value));
  const lines = [];
  const add = (label, expression, value, partner, note) => lines.push({ label, partner, expression, value, note });
  const isFullTime = (p) => input[p].workRate === 100;

  add('costs', children > 0 ? `${number(household)} + ${number(children)} × ${number(perChild)}` : '', result.costs);

  const saved = savings.a + savings.b;
  const addPension = () => {
    for (const p of PARTNERS) {
      if (isFullTime(p)) add('pension', '', 0, p, 'fullTime');
      else add('pension', `${number(input[p].pensionGap)} × ${percent(input[p].homeShare)}`, savings[p], p);
    }
  };

  if (method === 'equalSplit') {
    const shared = result.costs + saved;
    if (saved > 0) {
      addPension();
      add('costsPension', `${number(result.costs)} + ${number(savings.a)} + ${number(savings.b)}`, shared);
    }
    add('half', `${number(shared)} ÷ 2`, shared / 2);
    for (const p of PARTNERS) add('keeps', `${number(input[p].income)} − ${number(shared / 2)}`, left[p], p);
  } else {
    const total = a.income + b.income;
    add('incomes', `${number(a.income)} + ${number(b.income)}`, total);
    add('balance', `${number(total)} − ${number(result.costs)}`, result.balance);

    const pool = result.balance - saved;
    if (saved > 0) {
      addPension();
      add('pool', `${term(result.balance)} − ${number(savings.a)} − ${number(savings.b)}`, pool);
    }

    if (method === 'equalLeft') {
      for (const p of PARTNERS) add('keeps', `${term(pool)} ÷ 2`, left[p], p);
    } else {
      const share = { a: a.income, b: b.income };
      if (method === 'homeAdjusted') {
        for (const p of PARTNERS) {
          const { income, workRate, fullTimeIncome, homeShare } = input[p];
          share[p] = income + result.lost[p];
          if (isFullTime(p)) {
            add('counted', '', share[p], p, 'fullTime');
            continue;
          }
          if (estimateIsEdited(values, p)) {
            add('fullTimeIncome', '', fullTimeIncome, p, 'yourFigure');
          } else {
            const capped = estimateFullTime(income, workRate) === FIELDS['a.fullTimeIncome'].max;
            add('fullTimeIncome', `${number(income)} ÷ ${percent(workRate)}`, fullTimeIncome, p, capped ? 'capped' : 'rounded');
          }
          if (fullTimeIncome > income) {
            add('counted', `${number(income)} + (${number(fullTimeIncome)} − ${number(income)}) × ${percent(homeShare)}`, share[p], p);
          } else {
            add('counted', '', share[p], p, 'noLoss');
          }
        }
        add('countedTotal', `${number(share.a)} + ${number(share.b)}`, share.a + share.b);
      }
      for (const p of PARTNERS) {
        add('keeps', `${term(pool)} × ${number(share[p])} ÷ ${number(share.a + share.b)}`, left[p], p);
      }
    }
  }

  for (const p of PARTNERS) {
    if (pays[p] < 0) add('receives', `${term(left[p])} − ${number(input[p].income)}`, -pays[p], p);
    else add('pays', `${number(input[p].income)} − ${term(left[p])}`, pays[p], p);
  }
  add(saved > 0 ? 'checkPension' : 'check', `${term(pays.a)} + ${term(pays.b)}`,
    result.costs + saved);
  return lines;
}
