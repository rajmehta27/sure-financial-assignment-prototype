import { addDays, daysBetween } from './dates.ts';
import type { ErrorKind } from './errors.ts';

export const LENDER_DAYS = 21;
export const RESOLUTION_DAYS = 30;
export const COMPENSATION_PER_DAY_PAISE = 100_00;

/** RBI compensation framework: ₹100 for each day a complaint stays open past day 30. */
export function disputeClock(filedOn: string, today: string, resolvedOn?: string | null) {
  const end = resolvedOn ?? today;
  const day = Math.max(0, daysBetween(filedOn, end));
  const daysLate = Math.max(0, day - RESOLUTION_DAYS);
  return {
    day,
    lenderDueOn: addDays(filedOn, LENDER_DAYS),
    resolveBy: addDays(filedOn, RESOLUTION_DAYS),
    daysLate,
    compensationPaise: daysLate * COMPENSATION_PER_DAY_PAISE,
    stage: resolvedOn
      ? ('resolved' as const)
      : daysLate > 0
        ? ('overdue' as const)
        : day >= LENDER_DAYS
          ? ('bureau' as const)
          : ('lender' as const),
  };
}

const REQUESTS: Record<ErrorKind, string> = {
  duplicate_account:
    'This loan is listed twice in my credit report. Please remove the duplicate entry and any late marks attached to it.',
  late_after_closure:
    'This account shows a late payment dated after it was closed. Please remove that late mark.',
  closed_with_balance:
    'This account is closed but still shows an outstanding balance. Please update the balance to zero.',
  balance_over_limit:
    'The balance or credit limit shown for this account is wrong. Please report the correct figures.',
  unrecognised_late_mark:
    'This account shows a late payment that I do not recognise. Please check your records and correct it if it is wrong.',
};

const readable = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { dateStyle: 'long', timeZone: 'UTC' });

export function disputeLetter(input: {
  kind: ErrorKind;
  lender: string;
  accountRef: string;
  openedOn: string;
  reportDate: string;
  note?: string;
}): string {
  return [
    `To: Grievance team, ${input.lender}`,
    'Copy: Credit information company',
    '',
    `Subject: Request to correct credit information, account ${input.accountRef}`,
    '',
    `I am writing about account ${input.accountRef}, opened on ${readable(input.openedOn)}, as shown in my credit report dated ${readable(input.reportDate)}.`,
    '',
    REQUESTS[input.kind],
    ...(input.note ? ['', `Further details: ${input.note}`] : []),
    '',
    `Please send the corrected data to all credit information companies and confirm in writing. I understand that under the RBI framework, complaints not resolved within ${RESOLUTION_DAYS} days may qualify for compensation of ₹100 per day.`,
    '',
    'Regards,',
    '[Your name and contact details]',
  ].join('\n');
}
