// Pure calculation. No DOM access, no rounding: rounding happens at display time.

/** Method keys in their display order, 1 to 4. */
export const METHODS = ['equalSplit', 'proRata', 'equalLeft', 'homeAdjusted'];

/**
 * Returns the results of the four methods, or null when there is no income.
 * With `sharePension`, every method treats the pension gap due to the home as a shared cost.
 */
export function simulate({ a, b, household, children = 0, perChild = 0, sharePension = false }) {
  const homeShare = (p) => (p.workRate < 100 ? p.homeShare / 100 : 0);
  const lost = (p) => Math.max(0, p.fullTimeIncome - p.income) * homeShare(p);
  const costs = household + children * perChild;
  const total = a.income + b.income;
  if (!(total > 0)) return null;
  const balance = total - costs;
  const pension = { a: a.pensionGap * homeShare(a), b: b.pensionGap * homeShare(b) };
  const savings = sharePension ? pension : { a: 0, b: 0 };
  const shared = costs + savings.a + savings.b, pool = total - shared;
  const incomeShare = a.income / total;
  const capA = a.income + lost(a), capB = b.income + lost(b);
  const capacityShare = capA / (capA + capB);
  const method = (leftA, leftB) => ({
    left: { a: leftA, b: leftB },
    pays: { a: a.income - leftA, b: b.income - leftB },
    savings,
  });
  return {
    costs, balance, pension, lost: { a: lost(a), b: lost(b) },
    equalSplit: method(a.income - shared / 2, b.income - shared / 2),
    proRata: method(pool * incomeShare, pool * (1 - incomeShare)),
    equalLeft: method(pool / 2, pool / 2),
    homeAdjusted: method(pool * capacityShare, pool * (1 - capacityShare)),
  };
}

/** 'costs' when income does not cover the costs, 'pension' when only the pension savings do not fit. */
export function affordability(result) {
  if (result.balance < 0) return 'costs';
  const { a, b } = result.homeAdjusted.savings;
  return a + b > result.balance ? 'pension' : 'ok';
}
