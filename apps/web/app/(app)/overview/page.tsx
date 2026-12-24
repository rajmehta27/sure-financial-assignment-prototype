'use client';
import type { Account } from '@scorepath/engine';
import Link from 'next/link';
import { useJourney } from '@/components/app-state';
import { Gauge } from '@/components/gauge';
import { Outcome } from '@/components/outcome';
import { Meter } from '@/components/ui';
import { date, percent, rupees } from '@/lib/format';

const TYPE: Record<Account['type'], string> = {
  credit_card: 'Credit card',
  personal_loan: 'Personal loan',
  auto_loan: 'Vehicle loan',
  home_loan: 'Home loan',
};

export default function Overview() {
  const { report, history, diagnosis, plans, plan } = useJourney();
  const { factors, errors } = diagnosis;
  const { accounts, score } = report.data;
  const lateMarks = accounts.reduce((n, a) => n + a.lateMarks.length, 0);
  const overdue = accounts.reduce((n, a) => n + a.overduePaise, 0);
  const lastResult = plans.find((p) => p.outcome)?.outcome;

  return (
    <div className="space-y-14">
      <section className="grid items-center gap-10 lg:grid-cols-[1fr_1.1fr]">
        <div className="flex justify-center rounded-2xl bg-pine p-6 text-white sm:p-10">
          <Gauge
            score={score}
            caption={`Report dated ${date(report.data.asOf)}`}
            {...(plan && { projected: plan.projected })}
          />
        </div>
        <div>
          <h1>
            {overdue
              ? `Pay the ${rupees(overdue)} overdue first`
              : errors.length
                ? 'Your report may contain a mistake'
                : 'Here is what is holding you back'}
          </h1>
          <p className="mt-3 text-lg text-muted">
            {errors.length
              ? `${errors[0]!.title}. ${errors[0]!.reason}`
              : 'We checked every account for common errors and found none.'}
          </p>
          <Link
            href="/plan"
            className="mt-6 inline-flex min-h-11 items-center rounded-lg bg-leaf px-5 font-semibold text-white hover:bg-leaf-dark"
          >
            {plan ? 'Open my plan' : 'Build my plan'}
          </Link>
          {history.length > 1 ? (
            <p className="mt-6 text-muted">
              Score history:{' '}
              <span className="font-semibold text-ink tabular-nums">
                {history.map((h) => h.score).join(' → ')}
              </span>
            </p>
          ) : null}
        </div>
      </section>

      {lastResult ? <Outcome outcome={lastResult} /> : null}

      <section>
        <h2>What affects your score</h2>
        <p className="mt-2 max-w-2xl text-muted">
          CIBIL does not publish its formula. These are our own scores for the five factors that
          public guides describe.
        </p>
        <ul className="mt-4 grid gap-x-12 md:grid-cols-2">
          <Meter
            label="Payment history"
            value={factors.payments}
            detail={
              lateMarks
                ? `${lateMarks} late mark${lateMarks > 1 ? 's' : ''} on file. The effect fades with time.`
                : 'No late marks. Keep it that way.'
            }
          />
          <Meter
            label="Card utilisation"
            value={factors.utilisation}
            detail={`You are using ${percent(diagnosis.utilisation)} of your card limits. Under 30% is a common guideline.`}
          />
          <Meter
            label="New applications"
            value={factors.newCredit}
            detail={`${diagnosis.recentEnquiries} lender check${diagnosis.recentEnquiries === 1 ? '' : 's'} in the last six months.`}
          />
          <Meter
            label="Age of accounts"
            value={factors.age}
            detail="Older accounts help. Only time improves this."
          />
          <Meter
            label="Credit mix"
            value={factors.mix}
            detail="A mix of loans and cards can help, but never borrow just for this."
          />
        </ul>
      </section>

      <section>
        <h2>Accounts on this report</h2>
        <div className="mt-4 overflow-x-auto" tabIndex={0} role="region" aria-label="Accounts">
          <table className="w-full min-w-[44rem] text-left">
            <thead className="border-b-2 border-ink">
              <tr>
                {['Lender', 'Status', 'Balance', 'Limit or amount', 'Type'].map((h, i) => (
                  <th
                    key={h}
                    scope="col"
                    className={`py-3 pr-4 ${i === 2 || i === 3 ? 'text-right' : ''}`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {accounts.map((a) => {
                const error = errors.find((e) => e.accountId === a.id);
                return (
                  <tr key={a.id} className="border-b border-line align-top">
                    <th scope="row" className="py-3 pr-4 font-semibold">
                      {a.lender}
                    </th>
                    <td className="py-3 pr-4">
                      {error ? (
                        <Link
                          href="/disputes"
                          className="font-semibold text-rose underline underline-offset-4"
                        >
                          {error.title}
                        </Link>
                      ) : a.overduePaise ? (
                        <span className="font-semibold text-rose">
                          {rupees(a.overduePaise)} overdue
                        </span>
                      ) : a.lateMarks.length ? (
                        `Late mark, ${date(a.lateMarks[0]!.month).replace(/^\d+ /, '')}`
                      ) : a.status === 'closed' ? (
                        'Closed'
                      ) : (
                        'On time'
                      )}
                    </td>
                    <td className="py-3 pr-4 text-right tabular-nums">{rupees(a.balancePaise)}</td>
                    <td className="py-3 pr-4 text-right tabular-nums">{rupees(a.limitPaise)}</td>
                    <td className="py-3">{TYPE[a.type]}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
