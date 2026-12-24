'use client';
import { openCards } from '@scorepath/engine';
import type { SimulationView } from '@scorepath/schemas';
import { useEffect, useState } from 'react';
import { useJourney } from '@/components/app-state';
import { CashInput } from '@/components/cash-input';
import { Gauge } from '@/components/gauge';
import { Slider } from '@/components/slider';
import { ErrorMessage, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { points, rupees, span } from '@/lib/format';

export default function WhatIf() {
  const { report, diagnosis } = useJourney();
  const cards = openCards(report.data);
  const debt = cards.reduce((n, c) => n + c.balancePaise, 0);
  const disputable = diagnosis.errors.filter((e) => e.removesLateMarks);

  const [cashPaise, setCash] = useState(0);
  const [enquiries, setEnquiries] = useState(diagnosis.recentEnquiries);
  const [corrected, setCorrected] = useState<string[]>([]);
  const [result, setResult] = useState<SimulationView | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    // Cancelling the previous request stops a slow, older answer replacing a newer one.
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api<SimulationView>(
        'POST',
        '/simulations',
        {
          reportId: report.id,
          cashPaise,
          recentEnquiries: enquiries,
          correctedAccountIds: corrected,
        },
        controller.signal,
      ).then(
        (r) => {
          setResult(r);
          setError('');
        },
        (e: Error) => {
          if (e.name !== 'AbortError') setError(e.message);
        },
      );
    }, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [report.id, cashPaise, enquiries, corrected]);

  const unchanged = !result || (result.change.low === 0 && result.change.high === 0);
  return (
    <>
      <PageHeader title="What if?">
        Try a choice before you make it. Nothing here changes your plan.
      </PageHeader>
      <div className="grid gap-12 lg:grid-cols-2">
        <div className="space-y-8">
          <CashInput valuePaise={cashPaise} maxPaise={debt} onChange={setCash} />
          <Slider
            label="Loan and card applications in six months"
            value={enquiries}
            display={`${enquiries}`}
            max={8}
            help={`Your report shows ${diagnosis.recentEnquiries} now. Reaching zero takes up to six months without applying.`}
            onChange={setEnquiries}
          />
          {disputable.length ? (
            <fieldset>
              <legend className="font-semibold">If these errors are corrected</legend>
              {disputable.map((e) => (
                <label key={e.accountId} className="flex min-h-11 items-center gap-3">
                  <input
                    type="checkbox"
                    className="size-5 accent-leaf"
                    checked={corrected.includes(e.accountId)}
                    onChange={(event) =>
                      setCorrected((ids) =>
                        event.target.checked
                          ? [...ids, e.accountId]
                          : ids.filter((i) => i !== e.accountId),
                      )
                    }
                  />
                  {e.title} ({report.data.accounts.find((a) => a.id === e.accountId)?.lender})
                </label>
              ))}
            </fieldset>
          ) : null}
        </div>

        <section aria-label="Estimate" className="rounded-2xl bg-pine p-6 text-white sm:p-8">
          <div className="flex justify-center">
            <Gauge
              score={report.data.score}
              caption="today"
              {...(!unchanged && { projected: result.projected })}
            />
          </div>
          <div aria-live="polite" className="mt-4 text-center">
            <p className="text-line">Estimated score</p>
            <p className="text-4xl font-bold tabular-nums">
              {unchanged ? report.data.score : span(result.projected)}
            </p>
            <p className="mt-1 text-lg text-line">
              {unchanged ? 'Move a control to see the effect' : points(result.change)}
            </p>
          </div>
          <ErrorMessage>{error}</ErrorMessage>
          {result?.shortfallPaise ? (
            <p className="mt-5 rounded-lg bg-white/10 p-4">
              This does not cover every minimum due. You need {rupees(result.shortfallPaise)} more,
              so the payment is not counted.
            </p>
          ) : null}
          {result?.payments.length ? (
            <div className="mt-6 border-t border-white/20 pt-4">
              <h2 className="text-lg!">Suggested split</h2>
              <ul className="mt-2">
                {result.payments.map((p) => (
                  <li key={p.accountId} className="flex justify-between py-1">
                    <span>{p.lender}</span>
                    <span className="tabular-nums">{rupees(p.amountPaise)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      </div>
      <details className="mt-12 max-w-2xl">
        <summary className="min-h-11 cursor-pointer font-semibold">
          How do we work out the range?
        </summary>
        <p className="mt-2 text-muted">
          CIBIL’s formula is not public. We run your changes through three published sets of factor
          weights (Bajaj Finserv, BankBazaar and Paytm) and show the lowest and highest result. The
          curves inside each factor are our own assumptions, and we hold everything else constant.
          The real change could fall outside the range.
        </p>
      </details>
    </>
  );
}
