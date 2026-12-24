import { addDays, addMonths, monthsBetween } from './dates.ts';
import { changesByWeightSet, recentEnquiries } from './estimate.ts';
import type { Account, Changes, CreditReport } from './types.ts';

/** Synthetic borrowers. No real people, lenders or data. Dates move with today's date. */
export const SAMPLES = [
  {
    id: 'asha',
    name: 'Asha',
    segment: 'Optimise',
    summary: 'Pays on time now, but is stuck at 684 with a loan listed twice.',
  },
  {
    id: 'kabir',
    name: 'Kabir',
    segment: 'Repair',
    summary: 'Has a payment overdue and a late mark on a loan that was already closed.',
  },
  {
    id: 'meera',
    name: 'Meera',
    segment: 'Build',
    summary: 'Has one card, opened five months ago, and little history.',
  },
] as const;
export type SampleId = (typeof SAMPLES)[number]['id'];

const lakh = 1_00_000_00;

export function sampleReport(id: SampleId, today: string): CreditReport {
  const ago = (months: number) => addMonths(today, -months);
  const mark = (months: number, daysPastDue: number) => ({
    month: `${ago(months).slice(0, 7)}-01`,
    daysPastDue,
  });
  const account = (
    a: Pick<Account, 'id' | 'lender' | 'type' | 'openedOn' | 'limitPaise' | 'balancePaise'> &
      Partial<Account>,
  ): Account => ({
    status: 'open',
    minimumDuePaise: 0,
    overduePaise: 0,
    annualRatePct: 0,
    lateMarks: [],
    ...a,
  });
  const card = (
    cardId: string,
    lender: string,
    months: number,
    limit: number,
    balance: number,
    rate: number,
    extra: Partial<Account> = {},
  ) =>
    account({
      id: cardId,
      lender,
      type: 'credit_card',
      openedOn: ago(months),
      limitPaise: limit * 100,
      balancePaise: balance * 100,
      minimumDuePaise: balance * 5,
      annualRatePct: rate,
      ...extra,
    });

  switch (id) {
    case 'asha':
      return {
        score: 684,
        asOf: today,
        accounts: [
          card('card-a', 'Northwind Card', 84, 100000, 82000, 42),
          card('card-b', 'Bluepeak Card', 60, 50000, 21000, 36),
          card('card-c', 'Harbour Card', 36, 150000, 30000, 39),
          account({
            id: 'loan-1',
            lender: 'Meridian Finance',
            type: 'personal_loan',
            openedOn: ago(35),
            limitPaise: 2 * lakh,
            balancePaise: 0.4 * lakh,
            annualRatePct: 15,
            lateMarks: [mark(14, 30)],
          }),
          account({
            id: 'loan-2',
            lender: 'Meridian Recoveries',
            type: 'personal_loan',
            openedOn: ago(35),
            limitPaise: 2 * lakh,
            balancePaise: 0.4 * lakh,
            annualRatePct: 15,
            lateMarks: [mark(4, 30)],
          }),
        ],
        enquiries: [1, 3, 5].map((m, i) => ({ lender: `Sample Lender ${i + 1}`, date: ago(m) })),
      };
    case 'kabir':
      return {
        score: 612,
        asOf: today,
        accounts: [
          card('card-a', 'Northwind Card', 40, 60000, 57000, 42, {
            overduePaise: 3000_00,
            lateMarks: [mark(0, 30), mark(9, 30)],
          }),
          card('card-b', 'Harbour Card', 28, 40000, 22000, 39),
          account({
            id: 'loan-1',
            lender: 'Swift Auto Finance',
            type: 'auto_loan',
            status: 'closed',
            openedOn: ago(46),
            closedOn: ago(10),
            limitPaise: 0.9 * lakh,
            balancePaise: 0,
            lateMarks: [mark(3, 60)],
          }),
        ],
        enquiries: [0, 2, 2, 4].map((m, i) => ({ lender: `Sample Lender ${i + 1}`, date: ago(m) })),
      };
    case 'meera':
      return {
        score: 706,
        asOf: today,
        accounts: [card('card-a', 'Bluepeak Card', 5, 50000, 31000, 36)],
        enquiries: [{ lender: 'Bluepeak Card', date: ago(5) }],
      };
  }
}

/** Small deterministic pseudo-random value in [0, 1) from a string. */
function hash(seed: string): number {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h ^= h >>> 15;
  return (Math.imul(h, 2246822507) >>> 0) / 4294967296;
}

export const NEXT_REPORT_DAYS = 45;

/**
 * Simulates the next bureau report for the demo. The score moves by a blend of the weight sets
 * plus noise of up to 6 points, so an estimate can miss, as it would in real life.
 */
export function simulateNextReport(report: CreditReport, done: Changes, seed: string) {
  const asOf = addDays(report.asOf, NEXT_REPORT_DAYS);
  // Enquiries leave the window with time, whether or not the user has paused applications.
  const effective: Changes = { ...done, recentEnquiries: recentEnquiries(report, asOf) };
  const perSet = changesByWeightSet(report, effective);
  const blend = perSet.map((_, i) => 0.2 + hash(`${seed}:${i}`));
  const total = blend.reduce((a, b) => a + b, 0);
  const drift = perSet.reduce((a, c, i) => a + (c * blend[i]!) / total, 0);
  const noise = (hash(`${seed}:noise`) - 0.5) * 12;
  const corrected = new Set(done.correctedAccountIds);

  const next: CreditReport = {
    asOf,
    score: Math.max(300, Math.min(900, Math.round(report.score + drift + noise))),
    accounts: report.accounts.map((a) => {
      const paid = done.payments?.[a.id] ?? 0;
      const balancePaise = Math.max(0, a.balancePaise - paid);
      return {
        ...a,
        balancePaise,
        overduePaise: Math.max(0, a.overduePaise - paid),
        minimumDuePaise:
          a.type === 'credit_card' ? Math.round(balancePaise * 0.05) : a.minimumDuePaise,
        lateMarks: corrected.has(a.id) ? [] : a.lateMarks,
      };
    }),
    enquiries: report.enquiries.filter((e) => monthsBetween(e.date, asOf) < 24),
  };
  // Duplicates that were corrected disappear from the file.
  next.accounts = next.accounts.filter(
    (a, i, all) =>
      !corrected.has(a.id) ||
      !all
        .slice(0, i)
        .some(
          (b) => b.type === a.type && b.openedOn === a.openedOn && b.limitPaise === a.limitPaise,
        ),
  );
  return { report: next, effective };
}
