import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  addMonths,
  allocateCash,
  buildPlan,
  disputeClock,
  disputeLetter,
  estimateChange,
  findErrors,
  loanReadiness,
  openCards,
  reportingCycles,
  SAMPLES,
  sampleReport,
  simulateNextReport,
  todayInIndia,
  utilisationFactor,
} from '../src/index.ts';

const cardArb = fc
  .record({
    limit: fc.integer({ min: 10, max: 300 }),
    used: fc.integer({ min: 0, max: 110 }),
    rate: fc.integer({ min: 12, max: 48 }),
  })
  .map(({ limit, used, rate }) => {
    const limitPaise = limit * 1000_00;
    const balancePaise = Math.round((limitPaise * used) / 100);
    return {
      limitPaise,
      balancePaise,
      minimumDuePaise: Math.round(balancePaise * 0.05),
      overduePaise: 0,
      annualRatePct: rate,
    };
  });
const cardsArb = fc
  .array(cardArb, { minLength: 1, maxLength: 4 })
  .map((cards) => cards.map((c, i) => ({ ...c, id: `c${i}` })));
const cashArb = fc.integer({ min: 0, max: 200000 }).map((r) => r * 100);

describe('allocator properties', () => {
  it('never spends more than the cash or any balance, and covers every minimum', () => {
    fc.assert(
      fc.property(cardsArb, cashArb, (cards, cash) => {
        const split = allocateCash(cards, cash);
        if (!split.ok) {
          expect(split.shortfallPaise).toBeGreaterThan(0);
          return;
        }
        expect(split.totalPaise).toBeLessThanOrEqual(cash);
        for (const c of cards) {
          expect(split.payments[c.id]).toBeLessThanOrEqual(c.balancePaise);
          expect(split.payments[c.id]).toBeGreaterThanOrEqual(c.minimumDuePaise);
        }
      }),
    );
  });

  it('matches brute force on small two-card problems', () => {
    fc.assert(
      fc.property(fc.tuple(cardArb, cardArb), fc.integer({ min: 0, max: 60 }), (pair, steps) => {
        const cards = pair.map((c, i) => ({ ...c, id: `c${i}`, minimumDuePaise: 0 }));
        const step = 500_00;
        const cash = steps * step;
        const factor = (pays: number[]) =>
          utilisationFactor(
            cards.map((c, i) => ({ ...c, balancePaise: c.balancePaise - pays[i]! })),
          );
        let best = 0;
        for (let a = 0; a <= steps; a++)
          for (let b = 0; a + b <= steps; b++)
            best = Math.max(
              best,
              factor([a, b].map((k, i) => Math.min(k * step, cards[i]!.balancePaise))),
            );
        const split = allocateCash(cards, cash);
        expect(split.ok && factor(cards.map((c) => split.payments[c.id]!))).toBeGreaterThanOrEqual(
          best - 1e-9,
        );
      }),
    );
  });

  it('clears every card when the cash covers all of them', () => {
    fc.assert(
      fc.property(cardsArb, (cards) => {
        const debt = cards.reduce((a, c) => a + c.balancePaise, 0);
        const split = allocateCash(cards, debt * 2 + 10_000_00);
        expect(split.ok && split.totalPaise).toBe(debt);
      }),
    );
  });

  it('reports the shortfall when minimum dues cannot be met', () => {
    const cards = openCards(sampleReport('asha', '2026-12-24'));
    expect(allocateCash(cards, 5000_00)).toEqual({ ok: false, shortfallPaise: 1650_00 });
  });
});

describe('estimates', () => {
  it('paying more on a card never lowers the estimate', () => {
    const report = sampleReport('asha', '2026-12-24');
    fc.assert(
      fc.property(fc.nat(82000_00), fc.nat(82000_00), (x, y) => {
        const at = (paise: number) => estimateChange(report, { payments: { 'card-a': paise } });
        const [less, more] = [at(Math.min(x, y)), at(Math.max(x, y))];
        expect(more.low).toBeGreaterThanOrEqual(less.low);
        expect(more.high).toBeGreaterThanOrEqual(less.high);
      }),
    );
  });

  it('new applications lower the estimate', () => {
    expect(
      estimateChange(sampleReport('meera', '2026-12-24'), { recentEnquiries: 4 }).high,
    ).toBeLessThan(0);
  });
});

describe('sample plans', () => {
  it.each(SAMPLES.map((s) => s.id))('%s works on any date', (id) => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1500 }), (offset) => {
        const today = new Date(Date.UTC(2026, 0, 1 + offset)).toISOString().slice(0, 10);
        const plan = buildPlan(sampleReport(id, today), 40000_00, today);
        expect(plan.projected.low).toBeLessThanOrEqual(plan.projected.high);
        for (const a of plan.actions) {
          expect(a.dueOn >= today).toBe(true);
          expect(a.showsFrom >= a.dueOn).toBe(true);
        }
      }),
    );
  });

  it('puts overdue payments first and finds the late mark on a closed loan', () => {
    const report = sampleReport('kabir', '2026-12-24');
    expect(buildPlan(report, 40000_00, '2026-12-24').actions[0]!.type).toBe('clear_overdue');
    expect(findErrors(report).map((e) => e.kind)).toEqual(['late_after_closure']);
  });

  it('is only ready for a loan when every check is met', () => {
    const report = sampleReport('asha', '2026-12-24');
    expect(loanReadiness(report).ready).toBe(false);
    expect(loanReadiness({ ...report, score: 800, enquiries: [], accounts: [] }).ready).toBe(true);
  });

  it('simulated next report reflects completed actions only', () => {
    const report = sampleReport('asha', '2026-12-24');
    const { report: next } = simulateNextReport(
      report,
      { correctedAccountIds: ['loan-2'], payments: { 'card-a': 10000_00 } },
      'x',
    );
    expect(next.accounts.map((a) => a.id)).toEqual(['card-a', 'card-b', 'card-c', 'loan-1']);
    expect(next.accounts[0]!.balancePaise).toBe(72000_00);
    expect(next.accounts[1]!.balancePaise).toBe(21000_00);
  });
});

describe('dates', () => {
  it('picks the next reporting date a payment can still make', () => {
    expect(reportingCycles('2026-12-10')[0]).toEqual({
      payBy: '2026-12-15',
      reportingDate: '2026-12-16',
      submittedBy: '2026-12-20',
    });
    expect(reportingCycles('2026-12-14')[0]!.reportingDate).toBe('2026-12-23');
    expect(reportingCycles('2026-12-24')[0]).toEqual({
      payBy: '2026-12-30',
      reportingDate: '2026-12-31',
      submittedBy: '2027-01-05',
    });
    expect(reportingCycles('2027-02-25', 2).map((c) => c.reportingDate)).toEqual([
      '2027-02-28',
      '2027-03-09',
    ]);
  });
  it('clamps month ends and uses the Indian calendar date', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(todayInIndia(new Date('2026-12-24T20:00:00Z'))).toBe('2026-12-25');
  });
});

describe('disputes', () => {
  it.each([
    [20, 'lender', 0],
    [21, 'bureau', 0],
    [30, 'bureau', 0],
    [31, 'overdue', 100_00],
    [45, 'overdue', 1500_00],
  ])('day %i', (day, stage, compensation) => {
    const today = new Date(Date.UTC(2026, 10, 1 + day)).toISOString().slice(0, 10);
    expect(disputeClock('2026-11-01', today)).toMatchObject({
      day,
      stage,
      compensationPaise: compensation,
    });
  });
  it('stops counting once resolved', () => {
    expect(disputeClock('2026-11-01', '2027-03-01', '2026-11-20')).toMatchObject({
      day: 19,
      stage: 'resolved',
      compensationPaise: 0,
    });
  });
  it('drafts a letter with the account facts', () => {
    const letter = disputeLetter({
      kind: 'duplicate_account',
      lender: 'X Finance',
      accountRef: 'loan-2',
      openedOn: '2024-01-01',
      reportDate: '2026-12-24',
    });
    expect(letter).toContain('listed twice');
    expect(letter).toContain('24 December 2026');
    expect(letter).not.toContain('undefined');
  });
});
