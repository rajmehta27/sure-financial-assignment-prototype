import { utilisationCurve } from './estimate.ts';
import type { Account } from './types.ts';

type Card = Pick<
  Account,
  'id' | 'limitPaise' | 'balancePaise' | 'minimumDuePaise' | 'overduePaise' | 'annualRatePct'
>;

export type Allocation =
  | { ok: true; payments: Record<string, number>; totalPaise: number; interestNotePaise: number }
  | { ok: false; shortfallPaise: number };

const DEFAULT_STEP = 500_00;
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

/**
 * Splits cash across cards to maximise the utilisation factor.
 *
 * Minimum and overdue amounts are covered first. The rest is an exact multiple-choice knapsack
 * over fixed steps: best[k] is the best sum of per-card scores using k steps. Overall utilisation
 * depends only on the total paid, which is always all of the cash (or all of the debt), so the
 * per-card sum is the only thing left to optimise.
 * Cost is O(cards × steps²). The step grows for large amounts so the work stays bounded.
 */
export function allocateCash(cards: Card[], cashPaise: number): Allocation {
  const required = cards.map((c) =>
    Math.min(c.balancePaise, Math.max(c.minimumDuePaise, c.overduePaise)),
  );
  if (sum(required) > cashPaise) {
    return { ok: false, shortfallPaise: sum(required) - cashPaise };
  }
  const totalPaise = Math.min(cashPaise, sum(cards.map((c) => c.balancePaise)));
  const spare = totalPaise - sum(required);
  const step = Math.max(DEFAULT_STEP, Math.ceil(spare / 400 / 100_00) * 100_00);
  const steps = Math.floor(spare / step);

  type State = { value: number; pays: number[] };
  let best: (State | undefined)[] = [{ value: 0, pays: [] }];
  cards.forEach((card, i) => {
    const next: (State | undefined)[] = [];
    best.forEach((state, used) => {
      if (!state) return;
      for (let k = 0; used + k <= steps; k++) {
        const pay = Math.min(card.balancePaise, required[i]! + k * step);
        const value = state.value + utilisationCurve((card.balancePaise - pay) / card.limitPaise);
        const current = next[used + k];
        if (!current || value > current.value + 1e-12) {
          next[used + k] = { value, pays: [...state.pays, pay] };
        }
        if (pay === card.balancePaise) break; // Card cleared, more cash cannot help it.
      }
    });
    best = next;
  });

  // Whatever does not fill a whole step goes to the most expensive debt.
  const pays = payHighestRateFirst(cards, best.findLast((s) => s)!.pays, totalPaise);
  const cheapest = payHighestRateFirst(cards, required, totalPaise);
  const yearlyInterest = (p: number[]) =>
    sum(cards.map((c, i) => ((c.balancePaise - p[i]!) * c.annualRatePct) / 100));
  return {
    ok: true,
    payments: Object.fromEntries(cards.map((c, i) => [c.id, pays[i]!])),
    totalPaise,
    interestNotePaise: Math.max(
      0,
      Math.round((yearlyInterest(pays) - yearlyInterest(cheapest)) / 12),
    ),
  };
}

/** Tops up `pays` to `total`, starting with the card that charges the most interest. */
function payHighestRateFirst(cards: Card[], pays: number[], total: number): number[] {
  const result = [...pays];
  let left = total - sum(pays);
  const order = cards
    .map((_, i) => i)
    .sort((a, b) => cards[b]!.annualRatePct - cards[a]!.annualRatePct);
  for (const i of order) {
    const extra = Math.min(left, cards[i]!.balancePaise - result[i]!);
    result[i]! += extra;
    left -= extra;
  }
  return result;
}
