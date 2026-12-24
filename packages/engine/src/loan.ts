import { openCards, overallUtilisation, recentEnquiries } from './estimate.ts';
import type { CreditReport } from './types.ts';

/** Monthly instalment on a reducing balance. */
export function emi(principalPaise: number, annualRatePct: number, months: number): number {
  if (months <= 0) return 0;
  const r = annualRatePct / 1200;
  return r === 0 ? principalPaise / months : (principalPaise * r) / (1 - (1 + r) ** -months);
}

export function rateSaving(principal: number, currentPct: number, newPct: number, months: number) {
  const monthlyPaise = emi(principal, currentPct, months) - emi(principal, newPct, months);
  return { monthlyPaise, totalPaise: monthlyPaise * months };
}

/** Common guideline thresholds, not a lender's decision. */
export function loanReadiness(report: CreditReport) {
  const checks = [
    { label: 'Score of 750 or more', met: report.score >= 750 },
    { label: 'Nothing overdue', met: report.accounts.every((a) => a.overduePaise === 0) },
    { label: 'Card utilisation under 30%', met: overallUtilisation(openCards(report)) < 0.3 },
    { label: 'No more than one application in six months', met: recentEnquiries(report) <= 1 },
  ];
  return { ready: checks.every((c) => c.met), checks };
}
