import { allocateCash } from './allocate.ts';
import { addMonths, reportingCycles } from './dates.ts';
import { findErrors } from './errors.ts';
import {
  applyRange,
  ENGINE_VERSION,
  ENQUIRY_WINDOW_MONTHS,
  estimateChange,
  openCards,
  recentEnquiries,
} from './estimate.ts';
import type { Changes, CreditReport, Range } from './types.ts';

export interface PlanAction {
  key: string;
  type: 'clear_overdue' | 'dispute' | 'pay_cards' | 'pause_applications' | 'autopay';
  title: string;
  why: string;
  /** Null when the model cannot value the action honestly. */
  estimate: Range | null;
  cashPaise: number;
  /** When to do it by, and when it could show up. */
  dueOn: string;
  showsFrom: string;
  changes: Changes;
  accountId?: string;
  payments?: { accountId: string; lender: string; amountPaise: number }[];
  note?: string;
}

export interface Plan {
  engineVersion: string;
  actions: PlanAction[];
  change: Range;
  projected: Range;
}

export function mergeChanges(all: Changes[]): Changes {
  const merged: Changes = { payments: {}, correctedAccountIds: [] };
  for (const c of all) {
    for (const [id, paise] of Object.entries(c.payments ?? {})) {
      merged.payments![id] = Math.max(merged.payments![id] ?? 0, paise);
    }
    merged.correctedAccountIds!.push(...(c.correctedAccountIds ?? []));
    if (c.recentEnquiries !== undefined) merged.recentEnquiries = c.recentEnquiries;
  }
  return merged;
}

const rupees = (paise: number) => `₹${Math.round(paise / 100).toLocaleString('en-IN')}`;

/**
 * Builds a ranked plan. Overdue amounts always come first because they get worse every day.
 * Everything else is ordered by the midpoint of its estimate, then by lower cash.
 */
export function buildPlan(report: CreditReport, cashPaise: number, today: string): Plan {
  const cycle = reportingCycles(today)[0]!;
  const cards = openCards(report);
  const pinned: PlanAction[] = [];
  const ranked: PlanAction[] = [];

  const overdue = report.accounts.filter((a) => a.status === 'open' && a.overduePaise > 0);
  if (overdue.length) {
    const total = overdue.reduce((sum, a) => sum + a.overduePaise, 0);
    pinned.push({
      key: 'clear_overdue',
      type: 'clear_overdue',
      title: `Clear ${rupees(total)} overdue`,
      why: 'A missed payment gets worse the longer it stays open. Do this before anything else.',
      estimate: null,
      cashPaise: total,
      dueOn: today,
      showsFrom: cycle.submittedBy,
      changes: {},
      payments: overdue.map((a) => ({
        accountId: a.id,
        lender: a.lender,
        amountPaise: a.overduePaise,
      })),
    });
  }

  for (const error of findErrors(report)) {
    if (error.confidence !== 'likely') continue;
    const changes: Changes = error.removesLateMarks
      ? { correctedAccountIds: [error.accountId] }
      : {};
    const lender = report.accounts.find((a) => a.id === error.accountId)!.lender;
    ranked.push({
      key: `dispute:${error.accountId}`,
      type: 'dispute',
      title: `Dispute the ${lender} entry`,
      why: `${error.title}. ${error.reason}`,
      estimate: error.removesLateMarks ? estimateChange(report, changes) : null,
      cashPaise: 0,
      dueOn: today,
      showsFrom: reportingCycles(addMonths(today, 1))[0]!.submittedBy,
      changes,
      accountId: error.accountId,
      note: 'The gain applies only if the lender agrees the entry is wrong.',
    });
  }

  if (cards.some((c) => c.balancePaise > 0) && cashPaise > 0) {
    const split = allocateCash(cards, cashPaise);
    if (split.ok) {
      const changes: Changes = { payments: split.payments };
      const notes: string[] = [];
      if (cards.some((c) => c.overduePaise > 0)) {
        notes.push('This total already includes any card amount that is overdue.');
      }
      if (split.interestNotePaise >= 1_00) {
        notes.push(
          `Paying the highest-interest card first would save about ${rupees(split.interestNotePaise)} more interest a month, for a smaller or equal score gain.`,
        );
      }
      ranked.push({
        key: 'pay_cards',
        type: 'pay_cards',
        title: `Pay ${rupees(split.totalPaise)} across your cards`,
        why: 'Lower card balances reduce utilisation. Pay before the reporting date so the lower balance is the one sent.',
        estimate: estimateChange(report, changes),
        cashPaise: split.totalPaise,
        dueOn: cycle.payBy,
        showsFrom: cycle.submittedBy,
        changes,
        payments: cards
          .map((c) => ({
            accountId: c.id,
            lender: c.lender,
            amountPaise: split.payments[c.id] ?? 0,
          }))
          .filter((p) => p.amountPaise > 0),
        ...(notes.length > 0 && { note: notes.join(' ') }),
      });
    } else {
      pinned.push({
        key: 'minimum_dues',
        type: 'pay_cards',
        title: `Find ${rupees(split.shortfallPaise)} more for minimum dues`,
        why: 'Your cash does not cover every minimum due. Call the lender before the due date and ask about options.',
        estimate: null,
        cashPaise,
        dueOn: cycle.payBy,
        showsFrom: cycle.submittedBy,
        changes: {},
      });
    }
  }

  const enquiries = report.enquiries.filter(
    (e) => e.date > addMonths(report.asOf, -ENQUIRY_WINDOW_MONTHS),
  );
  if (recentEnquiries(report) > 0) {
    const latest =
      enquiries
        .map((e) => e.date)
        .sort()
        .at(-1) ?? today;
    const changes: Changes = { recentEnquiries: 0 };
    ranked.push({
      key: 'pause_applications',
      type: 'pause_applications',
      title: 'Hold off on new loans and cards',
      why: `Lenders checked your report ${recentEnquiries(report) === 1 ? 'once' : `${recentEnquiries(report)} times`} in six months. The effect fades if you stop applying.`,
      estimate: estimateChange(report, changes),
      cashPaise: 0,
      dueOn: today,
      showsFrom: addMonths(latest, ENQUIRY_WINDOW_MONTHS),
      changes,
      note: 'Checking your own score does not count as an application.',
    });
  }

  const midpoint = (a: PlanAction) => (a.estimate ? (a.estimate.low + a.estimate.high) / 2 : -1);
  ranked.sort((a, b) => midpoint(b) - midpoint(a) || a.cashPaise - b.cashPaise);

  const autopay: PlanAction = {
    key: 'autopay',
    type: 'autopay',
    title: 'Set up autopay for every minimum due',
    why: 'Payment history matters most in every published guide. This protects the gains above.',
    estimate: null,
    cashPaise: 0,
    dueOn: cycle.payBy,
    showsFrom: addMonths(today, 1),
    changes: {},
  };

  const actions = [...pinned, ...ranked, autopay];
  const change = estimateChange(report, mergeChanges(actions.map((a) => a.changes)));
  return {
    engineVersion: ENGINE_VERSION,
    actions,
    change,
    projected: applyRange(report.score, change),
  };
}
