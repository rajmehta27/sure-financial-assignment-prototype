import { monthsBetween } from './dates.ts';
import type { Account, Changes, CreditReport, FactorKey, Factors, Range } from './types.ts';

/** Bump whenever a weight, curve or rule changes. It is stored with every plan. */
export const ENGINE_VERSION = '1.0.0';

/**
 * CIBIL does not publish its formula. These are three guides published in India, and the spread between
 * them is what we show the user. See the sources slide in the deck.
 */
export const WEIGHT_SETS: Record<string, Factors> = {
  // Bajaj Finserv calls these figures approximate.
  BajajFinserv: { payments: 0.35, utilisation: 0.3, age: 0.15, mix: 0.1, newCredit: 0.1 },
  // "Credit type and duration" is published as one 25% factor. Splitting it evenly is our choice.
  BankBazaar: { payments: 0.3, utilisation: 0.25, age: 0.125, mix: 0.125, newCredit: 0.2 },
  // Published figures add up to 95%, so they are scaled to 100%.
  Paytm: {
    payments: 0.35 / 0.95,
    utilisation: 0.3 / 0.95,
    age: 0.1 / 0.95,
    mix: 0.1 / 0.95,
    newCredit: 0.1 / 0.95,
  },
};

// Everything below is our assumption and needs calibration on real outcomes.
const UTILISATION_CURVE: [number, number][] = [
  [0, 1],
  [0.1, 1],
  [0.3, 0.85],
  [0.5, 0.55],
  [0.75, 0.25],
  [1, 0],
];
const LATE_MARK_DECAY_MONTHS = 18;
const FULL_AGE_MONTHS = 84;
const ENQUIRY_PENALTY = 0.15;
export const ENQUIRY_WINDOW_MONTHS = 6;

const MIN_SCORE = 300;
const MAX_SCORE = 900;
const clamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(max, value));
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

export const openCards = (report: CreditReport) =>
  report.accounts.filter(
    (a) => a.type === 'credit_card' && a.status === 'open' && a.limitPaise > 0,
  );

export function utilisationCurve(utilisation: number): number {
  if (utilisation >= 1) return 0;
  for (let i = 1; i < UTILISATION_CURVE.length; i++) {
    const [x0, y0] = UTILISATION_CURVE[i - 1]!;
    const [x1, y1] = UTILISATION_CURVE[i]!;
    if (utilisation <= x1) return y0 + ((y1 - y0) * (utilisation - x0)) / (x1 - x0);
  }
  return 0;
}

export function overallUtilisation(cards: Pick<Account, 'balancePaise' | 'limitPaise'>[]): number {
  const limit = sum(cards.map((c) => c.limitPaise));
  return limit ? sum(cards.map((c) => c.balancePaise)) / limit : 0;
}

/** 60% from overall utilisation, 40% from the average across cards. */
export function utilisationFactor(cards: Pick<Account, 'balancePaise' | 'limitPaise'>[]): number {
  if (!cards.length) return 1;
  const perCard = sum(cards.map((c) => utilisationCurve(c.balancePaise / c.limitPaise)));
  return 0.6 * utilisationCurve(overallUtilisation(cards)) + (0.4 * perCard) / cards.length;
}

export const recentEnquiries = (report: CreditReport, asOf = report.asOf) =>
  report.enquiries.filter((e) => monthsBetween(e.date, asOf) < ENQUIRY_WINDOW_MONTHS).length;

export function computeFactors(report: CreditReport, changes: Changes = {}): Factors {
  const corrected = new Set(changes.correctedAccountIds);
  const penalty = sum(
    report.accounts
      .filter((a) => !corrected.has(a.id))
      .flatMap((a) => a.lateMarks)
      .map(
        (mark) =>
          (mark.daysPastDue / 90) *
          Math.exp(-monthsBetween(mark.month, report.asOf) / LATE_MARK_DECAY_MONTHS),
      ),
  );
  const cards = openCards(report).map((card) => ({
    ...card,
    balancePaise: Math.max(0, card.balancePaise - (changes.payments?.[card.id] ?? 0)),
  }));
  const open = report.accounts.filter((a) => a.status === 'open');
  const averageAge = open.length
    ? sum(open.map((a) => monthsBetween(a.openedOn, report.asOf))) / open.length
    : 0;
  const isSecured = (a: Account) => a.type === 'home_loan' || a.type === 'auto_loan';
  const hasBoth = report.accounts.some(isSecured) && report.accounts.some((a) => !isSecured(a));

  return {
    payments: clamp(1 - penalty),
    utilisation: utilisationFactor(cards),
    age: clamp(averageAge / FULL_AGE_MONTHS),
    mix: hasBoth ? 1 : 0.5,
    newCredit: clamp(1 - ENQUIRY_PENALTY * (changes.recentEnquiries ?? recentEnquiries(report))),
  };
}

/** Estimated change in score, one value per weight set. */
export function changesByWeightSet(report: CreditReport, changes: Changes): number[] {
  const before = computeFactors(report);
  const after = computeFactors(report, changes);
  const keys = Object.keys(before) as FactorKey[];
  return Object.values(WEIGHT_SETS).map(
    (weights) =>
      (MAX_SCORE - MIN_SCORE) * sum(keys.map((k) => weights[k] * (after[k] - before[k]))),
  );
}

/** Lowest and highest change across the weight sets. An estimate, never a promise. */
export function estimateChange(report: CreditReport, changes: Changes): Range {
  const all = changesByWeightSet(report, changes);
  // "+ 0" turns -0 into 0.
  return { low: Math.round(Math.min(...all)) + 0, high: Math.round(Math.max(...all)) + 0 };
}

export const applyRange = (score: number, change: Range): Range => ({
  low: clamp(score + change.low, MIN_SCORE, MAX_SCORE),
  high: clamp(score + change.high, MIN_SCORE, MAX_SCORE),
});
