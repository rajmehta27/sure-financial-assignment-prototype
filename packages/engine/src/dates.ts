const parse = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return { y, m, d };
};
const format = (date: Date) => date.toISOString().slice(0, 10);

export const addDays = (iso: string, days: number) => {
  const { y, m, d } = parse(iso);
  return format(new Date(Date.UTC(y, m - 1, d + days)));
};

/** Adds months, clamping to the last day (31 Jan + 1 month = 28 or 29 Feb). */
export const addMonths = (iso: string, months: number) => {
  const { y, m, d } = parse(iso);
  const last = new Date(Date.UTC(y, m + months, 0)).getUTCDate();
  return format(new Date(Date.UTC(y, m - 1 + months, Math.min(d, last))));
};

export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** Calendar months between two dates, ignoring the day. */
export const monthsBetween = (from: string, to: string) => {
  const a = parse(from);
  const b = parse(to);
  return (b.y - a.y) * 12 + b.m - a.m;
};

/** Today's calendar date in India. */
export const todayInIndia = (now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);

export interface ReportingCycle {
  /** Pay on or before this date so the lower balance is the one reported. */
  payBy: string;
  reportingDate: string;
  /** Latest date the lender should send the file to the bureau. */
  submittedBy: string;
}

const LAST_DAY = 0;
const REPORTING_DAYS = [9, 16, 23, LAST_DAY];

/** The next reporting dates a payment can still make, allowing time for it to post. */
export function reportingCycles(today: string, count = 1, postingDays = 2): ReportingCycle[] {
  const { y, m } = parse(today);
  const earliest = addDays(today, postingDays);
  const cycles: ReportingCycle[] = [];
  for (let offset = 0; cycles.length < count; offset++) {
    for (const day of REPORTING_DAYS) {
      const date =
        day === LAST_DAY
          ? format(new Date(Date.UTC(y, m + offset, 0)))
          : format(new Date(Date.UTC(y, m - 1 + offset, day)));
      const payBy = addDays(date, -1);
      if (payBy < earliest || cycles.length >= count) continue;
      cycles.push({
        payBy,
        reportingDate: date,
        submittedBy: addDays(date, day === LAST_DAY ? 5 : 4),
      });
    }
  }
  return cycles;
}
