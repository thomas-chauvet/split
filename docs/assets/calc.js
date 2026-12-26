// Pure calculation. No DOM access, no rounding: rounding happens at display time.

/** Method keys in their display order, 1 to 5. */
export const METHODS = ['equalSplit', 'proRata', 'equalLeft', 'proRataPension', 'homeAdjusted'];

/** Returns the results of the five methods, or null when there is no income. */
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

/** 'costs' when income does not cover the costs, 'pension' when only the pension savings do not fit. */
export function affordability(result) {
  if (result.balance < 0) return 'costs';
  const { a, b } = result.homeAdjusted.savings;
  return a + b > result.balance ? 'pension' : 'ok';
}

/** Rule behind the suggested method: the first match wins. No method is suggested for dividing a deficit. */
export function suggest({ a, b, household, children = 0, perChild = 0 }) {
  if (household + children * perChild > a.income + b.income) return 'deficit';
  const worksForHome = (p) => p.workRate < 100 && p.homeShare > 0;
  if (worksForHome(a) || worksForHome(b)) return 'home';
  const [low, high] = [a.income, b.income].sort((x, y) => x - y);
  if (low * 10 >= high * 9) return 'close';
  return 'different';
}
