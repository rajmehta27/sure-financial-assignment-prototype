/** All money is integer paise. All dates are ISO calendar dates (YYYY-MM-DD) in Indian time. */
export type AccountType = 'credit_card' | 'personal_loan' | 'auto_loan' | 'home_loan';

export interface LateMark {
  /** First day of the month the late mark was reported for. */
  month: string;
  daysPastDue: number;
}

export interface Account {
  id: string;
  lender: string;
  type: AccountType;
  status: 'open' | 'closed';
  openedOn: string;
  closedOn?: string;
  /** Credit limit for cards, sanctioned amount for loans. */
  limitPaise: number;
  balancePaise: number;
  minimumDuePaise: number;
  overduePaise: number;
  annualRatePct: number;
  lateMarks: LateMark[];
}

export interface CreditReport {
  score: number;
  asOf: string;
  accounts: Account[];
  enquiries: { lender: string; date: string }[];
}

export type FactorKey = 'payments' | 'utilisation' | 'age' | 'mix' | 'newCredit';
export type Factors = Record<FactorKey, number>;
export interface Range {
  low: number;
  high: number;
}

/** Hypothetical changes to a report. */
export interface Changes {
  /** Paise paid per account id. */
  payments?: Record<string, number>;
  /** Accounts whose late marks are assumed corrected. */
  correctedAccountIds?: string[];
  /** Enquiries counted in the last six months after the change. */
  recentEnquiries?: number;
}
