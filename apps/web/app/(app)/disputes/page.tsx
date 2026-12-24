'use client';
import type { Account, ErrorKind } from '@scorepath/engine';
import type { DisputeView } from '@scorepath/schemas';
import { useState, type FormEvent } from 'react';
import { useJourney } from '@/components/app-state';
import { Button, ErrorMessage, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { date, rupees } from '@/lib/format';

interface Candidate {
  account: Account;
  kind: ErrorKind;
  title: string;
  reason: string;
}

export default function Disputes() {
  const { report, diagnosis, disputes, refresh } = useJourney();
  const filed = new Set(disputes.map((d) => d.accountId));
  const flagged: Candidate[] = diagnosis.errors.map((e) => ({
    ...e,
    account: report.data.accounts.find((a) => a.id === e.accountId)!,
  }));
  const others: Candidate[] = report.data.accounts
    .filter((a) => a.lateMarks.length && !flagged.some((f) => f.account.id === a.id))
    .map((account) => ({
      account,
      kind: 'unrecognised_late_mark',
      title: 'Late mark',
      reason: 'Nothing looks wrong here. Dispute it only if you know you paid on time.',
    }));
  const open = (list: Candidate[]) => list.filter((c) => !filed.has(c.account.id));

  return (
    <>
      <PageHeader title="Disputes">
        If an entry is wrong, ask for a correction. If it is not resolved within 30 days, you may be
        owed ₹100 for each extra day.
      </PageHeader>
      <div className="space-y-14">
        {disputes.length ? (
          <section>
            <h2>Your disputes</h2>
            <ul className="mt-4 border-t border-line">
              {disputes.map((d) => (
                <DisputeRow key={d.id} dispute={d} onChange={refresh} />
              ))}
            </ul>
          </section>
        ) : null}
        <CandidateList
          title="Likely errors"
          empty={
            disputes.length ? 'No other errors found.' : 'We found no likely errors in this report.'
          }
          items={open(flagged)}
          reportId={report.id}
          today={report.today}
          onFiled={refresh}
        />
        {open(others).length ? (
          <CandidateList
            title="Other late marks"
            items={open(others)}
            reportId={report.id}
            today={report.today}
            onFiled={refresh}
          />
        ) : null}
      </div>
    </>
  );
}

function CandidateList(props: {
  title: string;
  empty?: string;
  items: Candidate[];
  reportId: string;
  today: string;
  onFiled: () => Promise<void>;
}) {
  return (
    <section>
      <h2>{props.title}</h2>
      {props.items.length ? (
        <ul className="mt-4 border-t border-line">
          {props.items.map((c) => (
            <li key={c.account.id} className="border-b border-line py-6">
              <h3 className="text-lg font-semibold">
                {c.account.lender}: {c.title.toLowerCase()}
              </h3>
              <p className="mt-1 text-muted">{c.reason}</p>
              <DisputeForm candidate={c} {...props} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-muted">{props.empty}</p>
      )}
    </section>
  );
}

function DisputeForm({
  candidate,
  reportId,
  today,
  onFiled,
}: {
  candidate: Candidate;
  reportId: string;
  today: string;
  onFiled: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) {
    return (
      <Button
        tone="secondary"
        className="mt-4"
        aria-label={`Prepare a dispute for ${candidate.account.lender}`}
        onClick={() => setOpen(true)}
      >
        Prepare a dispute
      </Button>
    );
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (!form.get('confirmed')) return setError('Confirm that the facts are true');
    setBusy(true);
    try {
      await api('POST', '/disputes', {
        reportId,
        accountId: candidate.account.id,
        kind: candidate.kind,
        filedOn: form.get('filedOn'),
        note: form.get('note') || undefined,
        confirmed: true,
      });
      await onFiled();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  const input = 'mt-1 block min-h-11 rounded-lg border border-muted px-3';
  return (
    <form onSubmit={submit} className="mt-5 max-w-xl space-y-5">
      <label className="block font-medium">
        Date you send it
        <input
          type="date"
          name="filedOn"
          required
          defaultValue={today}
          max={today}
          className={input}
        />
        <span className="mt-1 block text-base font-normal text-muted">
          Already sent it? Enter that date and we will count from there.
        </span>
      </label>
      <label className="block font-medium">
        Anything to add? (optional)
        <textarea name="note" maxLength={500} rows={3} className={`${input} w-full py-2`} />
      </label>
      <label className="flex min-h-11 items-start gap-3">
        <input type="checkbox" name="confirmed" className="mt-1 size-5 shrink-0 accent-leaf" />
        <span>I have checked my own records and believe this entry is wrong.</span>
      </label>
      <ErrorMessage>{error}</ErrorMessage>
      <Button type="submit" disabled={busy}>
        Create letter and start the clock
      </Button>
    </form>
  );
}

const STAGE: Record<DisputeView['clock']['stage'], string> = {
  lender: 'Waiting for the lender',
  bureau: 'Lender’s 21 days are over',
  overdue: 'Past the 30-day limit',
  resolved: 'Resolved',
};

function DisputeRow({
  dispute: d,
  onChange,
}: {
  dispute: DisputeView;
  onChange: () => Promise<void>;
}) {
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const { clock } = d;
  return (
    <li className="border-b border-line py-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6">
        <h3 className="text-lg font-semibold">{d.lender}</h3>
        <p
          className={`font-semibold ${clock.stage === 'overdue' ? 'text-rose' : 'text-leaf-dark'}`}
        >
          {STAGE[clock.stage]}
          {clock.stage === 'resolved' ? '' : `, day ${clock.day}`}
        </p>
      </div>
      <div className="relative mt-4 h-2 max-w-2xl rounded-full bg-line" aria-hidden>
        <div
          className={`h-2 rounded-full ${clock.stage === 'overdue' ? 'bg-rose' : 'bg-leaf'}`}
          style={{ width: `${Math.min(100, (clock.day / 30) * 100)}%` }}
        />
        <div className="absolute -top-1 h-4 w-0.5 bg-ink" style={{ left: '70%' }} />
      </div>
      <dl className="mt-4 flex flex-wrap gap-x-10 gap-y-3">
        {[
          ['Sent', date(d.filedOn)],
          ['Lender should reply by', date(clock.lenderDueOn)],
          ['Resolve by', date(clock.resolveBy)],
          ...(d.resolvedOn ? [['Resolved', date(d.resolvedOn)]] : []),
          ...(clock.compensationPaise
            ? [['Compensation you may claim', rupees(clock.compensationPaise)]]
            : []),
        ].map(([term, value]) => (
          <div key={term}>
            <dt className="text-base text-muted">{term}</dt>
            <dd className="font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      {clock.stage === 'overdue' ? (
        <p className="mt-4 max-w-2xl">
          Ask the lender for a written reply and the compensation. If they refuse, you can complain
          to the RBI Ombudsman.
        </p>
      ) : null}
      <details className="mt-4">
        <summary className="min-h-11 cursor-pointer font-semibold">Show the letter</summary>
        <pre className="mt-2 max-w-2xl rounded-lg bg-mist p-5 font-sans whitespace-pre-wrap">
          {d.letter}
        </pre>
        <Button
          tone="secondary"
          className="mt-3"
          onError={setError}
          onClick={async () => {
            await navigator.clipboard.writeText(d.letter);
            setCopied(true);
          }}
        >
          {copied ? 'Copied' : 'Copy letter'}
        </Button>
      </details>
      <div className="mt-3 space-y-3">
        <Button
          tone="secondary"
          onError={setError}
          onClick={() =>
            api('PATCH', `/disputes/${d.id}`, { resolved: !d.resolvedOn }).then(onChange)
          }
        >
          {d.resolvedOn ? 'Reopen' : 'Mark as resolved'}
        </Button>
        <ErrorMessage>{error}</ErrorMessage>
      </div>
    </li>
  );
}
