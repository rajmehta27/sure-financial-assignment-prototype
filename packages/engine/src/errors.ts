import type { Account, CreditReport } from './types.ts';

export type ErrorKind =
  | 'duplicate_account'
  | 'late_after_closure'
  | 'closed_with_balance'
  | 'balance_over_limit'
  | 'unrecognised_late_mark';

export interface ReportError {
  accountId: string;
  kind: ErrorKind;
  title: string;
  reason: string;
  confidence: 'likely' | 'check';
  /** Whether correcting it would remove late marks, which the estimator can value. */
  removesLateMarks: boolean;
}

const sameLoan = (a: Account, b: Account) =>
  a.type !== 'credit_card' &&
  a.type === b.type &&
  a.openedOn === b.openedOn &&
  a.limitPaise === b.limitPaise;

/** Flags entries that look wrong. The user must confirm the facts before disputing. */
export function findErrors(report: CreditReport): ReportError[] {
  const errors: ReportError[] = [];
  report.accounts.forEach((account, index) => {
    const add = (kind: ErrorKind, title: string, reason: string, confidence: 'likely' | 'check') =>
      errors.push({
        accountId: account.id,
        kind,
        title,
        reason,
        confidence,
        removesLateMarks: kind !== 'balance_over_limit' && account.lateMarks.length > 0,
      });

    const original = report.accounts.slice(0, index).find((other) => sameLoan(other, account));
    if (original) {
      add(
        'duplicate_account',
        'Loan appears twice',
        `Same type, opening date and amount as the ${original.lender} loan.`,
        'likely',
      );
    } else if (account.closedOn && account.lateMarks.some((m) => m.month > account.closedOn!)) {
      add(
        'late_after_closure',
        'Late mark after the loan was closed',
        'A closed loan cannot have a missed payment.',
        'likely',
      );
    } else if (account.status === 'closed' && account.balancePaise > 0) {
      add(
        'closed_with_balance',
        'Closed account still shows a balance',
        'A closed account should show zero.',
        'likely',
      );
    }
    if (account.type === 'credit_card' && account.balancePaise > account.limitPaise) {
      add(
        'balance_over_limit',
        'Balance is above the card limit',
        'The limit may be out of date, or fees took you over it.',
        'check',
      );
    }
  });
  return errors;
}
