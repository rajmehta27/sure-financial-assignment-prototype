'use client';
import { openCards } from '@scorepath/engine';
import type { PlanView } from '@scorepath/schemas';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useJourney } from '@/components/app-state';
import { CashInput } from '@/components/cash-input';
import { Button, ErrorMessage, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { date, points, rupees, span } from '@/lib/format';

export default function PlanPage() {
  const { report, plan, refresh } = useJourney();
  const router = useRouter();
  const debt = openCards(report.data).reduce((n, c) => n + c.balancePaise, 0);
  const [cashPaise, setCash] = useState(plan?.cashPaise ?? Math.min(40000_00, debt));
  const [error, setError] = useState('');

  const build = () => api('POST', '/plans', { reportId: report.id, cashPaise }).then(refresh);
  const doneCount = plan?.actions.filter((a) => a.done).length ?? 0;

  return (
    <>
      <PageHeader title="My plan">
        {plan
          ? `Doing every step could take you from ${report.data.score} to an estimated ${span(plan.projected)}.`
          : 'Tell us how much cash you can spare. We rank the steps, starting with the ones that help most.'}
      </PageHeader>

      <div className="mb-10 max-w-xl space-y-4">
        {debt > 0 ? <CashInput valuePaise={cashPaise} maxPaise={debt} onChange={setCash} /> : null}
        {!plan || plan.cashPaise !== cashPaise ? (
          <Button onError={setError} onClick={build}>
            {plan ? 'Update my plan' : 'Build my plan'}
          </Button>
        ) : null}
        <ErrorMessage>{error}</ErrorMessage>
      </div>

      {plan ? (
        <>
          <ol className="border-t border-line">
            {plan.actions.map((action, i) => (
              <ActionRow
                key={action.key}
                action={action}
                position={i + 1}
                onError={setError}
                onToggle={(done) =>
                  api('PATCH', `/plans/${plan.id}/actions/${encodeURIComponent(action.key)}`, {
                    done,
                  }).then(refresh)
                }
              />
            ))}
          </ol>

          <section className="mt-12 rounded-2xl bg-mist p-6 sm:p-8">
            <h2>Did it work?</h2>
            <p className="mt-2 max-w-2xl text-muted">
              With a real bureau, a new report would arrive after the next reporting dates. In this
              demo you can jump 45 days ahead. Only the {doneCount} step
              {doneCount === 1 ? '' : 's'} you marked done will count.
            </p>
            <Button
              className="mt-5"
              onError={setError}
              onClick={async () => {
                await api('POST', `/reports/${report.id}/next`);
                await refresh();
                router.push('/overview');
              }}
            >
              Simulate the next report
            </Button>
          </section>
        </>
      ) : null}
    </>
  );
}

function ActionRow({
  action,
  position,
  onToggle,
  onError,
}: {
  action: PlanView['actions'][number];
  position: number;
  onToggle: (done: boolean) => Promise<unknown>;
  onError: (message: string) => void;
}) {
  return (
    <li className="grid gap-x-6 gap-y-4 border-b border-line py-6 md:grid-cols-[3rem_1fr_13rem]">
      <span
        aria-hidden
        className={`flex size-11 items-center justify-center rounded-full text-lg font-bold ${action.done ? 'bg-leaf text-white' : 'bg-gold text-ink'}`}
      >
        {action.done ? '✓' : position}
      </span>
      <div>
        <h2>{action.title}</h2>
        <p className="mt-1 max-w-2xl text-muted">{action.why}</p>
        {action.payments && action.payments.length > 1 ? (
          <ul className="mt-3 max-w-sm">
            {action.payments.map((p) => (
              <li key={p.accountId} className="flex justify-between py-1">
                <span>{p.lender}</span>
                <span className="font-semibold tabular-nums">{rupees(p.amountPaise)}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {action.note ? <p className="mt-2 max-w-2xl text-base text-muted">{action.note}</p> : null}
        <div className="mt-4">
          {action.type === 'dispute' ? (
            action.done ? (
              <Link href="/disputes" className="font-semibold text-leaf-dark underline">
                Track this dispute
              </Link>
            ) : (
              <Link
                href="/disputes"
                className="inline-flex min-h-11 items-center rounded-lg px-5 font-semibold ring-1 ring-muted/60 ring-inset hover:bg-mist"
              >
                Prepare the letter
              </Link>
            )
          ) : (
            <Button
              tone="secondary"
              onError={onError}
              onClick={() => onToggle(!action.done)}
              aria-label={`${action.done ? 'Undo' : 'Mark done'}: ${action.title}`}
            >
              {action.done ? 'Undo' : 'Mark done'}
            </Button>
          )}
        </div>
      </div>
      <dl className="flex flex-wrap gap-x-8 gap-y-2 md:block md:space-y-2">
        <div>
          <dt className="text-base text-muted">Estimated gain</dt>
          <dd className="font-semibold tabular-nums">
            {action.estimate ? points(action.estimate) : 'Protects your score'}
          </dd>
        </div>
        <div>
          <dt className="text-base text-muted">Do it by</dt>
          <dd className="font-semibold">{date(action.dueOn)}</dd>
        </div>
        <div>
          <dt className="text-base text-muted">Could show after</dt>
          <dd className="font-semibold">{date(action.showsFrom)}</dd>
        </div>
      </dl>
    </li>
  );
}
