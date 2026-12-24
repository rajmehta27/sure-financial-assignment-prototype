import { z } from 'zod';
import type {
  Changes,
  CreditReport,
  ErrorKind,
  Factors,
  PlanAction,
  Range,
  ReportError,
  SampleId,
  disputeClock,
} from '@scorepath/engine';

const isoDate = z.iso.date();
const id = z.uuid();
const MAX_CASH_PAISE = 1_00_00_000_00;

// Request bodies, validated by the API and reused by the web app.
export const Credentials = z.object({
  email: z.email().max(254).trim().toLowerCase(),
  password: z.string().min(10, 'Use at least 10 characters').max(128),
});
export const IdParams = z.object({ id });
export const CreateReport = z.object({ sampleId: z.enum(['asha', 'kabir', 'meera']) });
export const Simulate = z.object({
  reportId: id,
  cashPaise: z.int().min(0).max(MAX_CASH_PAISE),
  recentEnquiries: z.int().min(0).max(10),
  correctedAccountIds: z.array(z.string().max(40)).max(20),
});
export const CreatePlan = z.object({
  reportId: id,
  cashPaise: z.int().min(0).max(MAX_CASH_PAISE),
});
export const ActionParams = z.object({ id, key: z.string().max(60) });
export const UpdateAction = z.object({ done: z.boolean() });
export const DISPUTE_KINDS = [
  'duplicate_account',
  'late_after_closure',
  'closed_with_balance',
  'balance_over_limit',
  'unrecognised_late_mark',
] as const satisfies readonly ErrorKind[];
export const CreateDispute = z.object({
  reportId: id,
  accountId: z.string().max(40),
  kind: z.enum(DISPUTE_KINDS),
  filedOn: isoDate,
  note: z.string().trim().max(500).optional(),
  confirmed: z.literal(true, 'Confirm that the facts are true'),
});
export const UpdateDispute = z.object({ resolved: z.boolean() });

// Responses.
export interface UserView {
  id: string;
  email: string | null;
  isDemo: boolean;
  consent: ConsentView | null;
}
export interface ConsentView {
  id: string;
  purpose: string;
  grantedAt: string;
  expiresAt: string;
}
export interface ReportView {
  id: string;
  source: 'sample' | 'simulated';
  sampleId: SampleId;
  /** The date the app treats as today. Moves forward when a next report is simulated. */
  today: string;
  expiresAt: string;
  data: CreditReport;
}
export interface DiagnosisView {
  factors: Factors;
  utilisation: number;
  recentEnquiries: number;
  errors: ReportError[];
}
export interface SimulationView {
  change: Range;
  projected: Range;
  changes: Changes;
  shortfallPaise: number;
  payments: { accountId: string; lender: string; amountPaise: number }[];
}
export interface PlanView {
  id: string;
  reportId: string;
  cashPaise: number;
  engineVersion: string;
  change: Range;
  projected: Range;
  actions: (PlanAction & { done: boolean })[];
  outcome: OutcomeView | null;
}
export interface OutcomeView {
  scoreBefore: number;
  scoreAfter: number;
  actual: number;
  expected: Range;
  verdict: 'inside' | 'above' | 'below';
  completed: string[];
}
export interface DisputeView {
  id: string;
  accountId: string;
  lender: string;
  kind: ErrorKind;
  filedOn: string;
  resolvedOn: string | null;
  letter: string;
  clock: ReturnType<typeof disputeClock>;
}
export interface HistoryPoint {
  asOf: string;
  score: number;
}
