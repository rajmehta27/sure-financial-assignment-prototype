import { describe, expect, it } from 'vitest';
import {
  allocateCash,
  applyRange,
  buildPlan,
  computeFactors,
  emi,
  estimateChange,
  openCards,
  overallUtilisation,
  rateSaving,
  sampleReport,
} from '../src/index.ts';

const report = sampleReport('asha', '2026-12-24');
const cards = openCards(report);
const pay = (a: number, b: number, c: number) => ({
  payments: { 'card-a': a * 100, 'card-b': b * 100, 'card-c': c * 100 },
});

describe('numbers quoted in the deck', () => {
  it('factor scores', () => {
    const f = computeFactors(report);
    expect(Object.values(f).map((v) => Math.round(v * 100))).toEqual([58, 62, 60, 50, 55]);
    expect(overallUtilisation(cards)).toBeCloseTo(0.443, 3);
  });

  it('allocation', () => {
    const split = allocateCash(cards, 40000_00);
    expect(split).toMatchObject({ ok: true, totalPaise: 40000_00, ...pay(22450, 16050, 1500) });
  });

  it.each([
    ['minimum dues', pay(4100, 1050, 1500), 5, 6],
    ['fullest card first', pay(37450, 1050, 1500), 28, 35],
    ['equal split', pay(13333, 13333, 13334), 28, 35],
    ['ScorePath split', pay(22450, 16050, 1500), 30, 38],
    ['dispute', { correctedAccountIds: ['loan-2'] }, 48, 59],
    ['pause applications', { recentEnquiries: 0 }, 27, 54],
  ])('%s', (_, changes, low, high) => {
    expect(estimateChange(report, changes)).toEqual({ low, high });
  });

  it('whole plan, in ranked order', () => {
    const plan = buildPlan(report, 40000_00, '2026-12-24');
    expect(plan.change).toEqual({ low: 119, high: 132 });
    expect(plan.projected).toEqual({ low: 803, high: 816 });
    expect(plan.actions.map((a) => a.type)).toEqual([
      'dispute',
      'pause_applications',
      'pay_cards',
      'autopay',
    ]);
  });

  it('EMI figures', () => {
    expect([8, 8.25, 8.5, 8.75, 9].map((r) => Math.round(emi(50_00_000_00, r, 240) / 100))).toEqual(
      [41822, 42603, 43391, 44186, 44986],
    );
    const saving = rateSaving(50_00_000_00, 9, 8.5, 240);
    expect(Math.round(saving.monthlyPaise / 100)).toBe(1595);
    expect(Math.round(saving.totalPaise / 100)).toBe(382833);
  });

  it('score range is clamped to 300 to 900', () => {
    expect(applyRange(890, { low: 5, high: 40 })).toEqual({ low: 895, high: 900 });
  });
});
