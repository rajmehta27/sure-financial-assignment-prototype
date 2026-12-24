'use client';
import { loanReadiness, rateSaving } from '@scorepath/engine';
import { useState } from 'react';
import { useJourney } from '@/components/app-state';
import { PageHeader } from '@/components/ui';
import { rupees } from '@/lib/format';

const FIELDS = [
  { key: 'lakh', label: 'Loan outstanding (₹ lakh)', min: 1, max: 1000, step: 1 },
  { key: 'years', label: 'Years left', min: 1, max: 30, step: 1 },
  { key: 'current', label: 'Your rate now (%)', min: 1, max: 20, step: 0.05 },
  { key: 'offered', label: 'Rate you could get (%)', min: 1, max: 20, step: 0.05 },
] as const;
type Key = (typeof FIELDS)[number]['key'];

export default function HomeLoan() {
  const { report } = useJourney();
  const { ready, checks } = loanReadiness(report.data);
  const [form, setForm] = useState<Record<Key, string>>({
    lakh: '50',
    years: '20',
    current: '9',
    offered: '8.5',
  });
  const valid = FIELDS.every((f) => {
    const n = Number(form[f.key]);
    return form[f.key] !== '' && n >= f.min && n <= f.max;
  });
  const saving = valid
    ? rateSaving(
        Number(form.lakh) * 1_00_000_00,
        Number(form.current),
        Number(form.offered),
        Math.round(Number(form.years) * 12),
      )
    : null;

  return (
    <>
      <PageHeader title="What a better rate is worth">
        A stronger credit profile can help you ask for a lower home loan rate. Lenders decide the
        actual rate.
      </PageHeader>
      <div className="grid gap-12 lg:grid-cols-2">
        <section>
          <div className="grid gap-5 sm:grid-cols-2">
            {FIELDS.map(({ key, label, ...limits }) => (
              <label key={key} className="block font-medium">
                {label}
                <input
                  type="number"
                  inputMode="decimal"
                  {...limits}
                  value={form[key]}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                  className="mt-1 block min-h-11 w-full rounded-lg border border-muted px-3 tabular-nums"
                />
              </label>
            ))}
          </div>
          <div aria-live="polite" className="mt-8 rounded-2xl bg-pine p-6 text-white sm:p-8">
            {!saving ? (
              <p>Enter a value in every box to see the saving.</p>
            ) : saving.monthlyPaise <= 0 ? (
              <p>The new rate is not lower, so there is nothing to save.</p>
            ) : (
              <>
                <p className="text-4xl font-bold text-gold tabular-nums">
                  {rupees(saving.monthlyPaise)} a month
                </p>
                <p className="mt-2 text-lg text-line">
                  {rupees(saving.totalPaise)} over the rest of the loan, before any transfer or
                  legal fees
                </p>
              </>
            )}
          </div>
        </section>
        <section>
          <h2>
            {ready ? 'You look ready to ask for a better rate' : 'Before you ask for a better rate'}
          </h2>
          <ul className="mt-4 border-t border-line">
            {checks.map((c) => (
              <li key={c.label} className="flex items-center gap-4 border-b border-line py-4">
                <span
                  aria-hidden
                  className={`flex size-8 shrink-0 items-center justify-center rounded-full font-bold ${c.met ? 'bg-leaf text-white' : 'bg-line text-ink'}`}
                >
                  {c.met ? '✓' : '–'}
                </span>
                {c.label}
                <span className="ml-auto text-base text-muted">{c.met ? 'Done' : 'Not yet'}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-muted">
            These are common guidelines, not a lender’s rules.
            {ready
              ? ' In the full product, this is where Sure Financial would take over the rate negotiation.'
              : ' Asking your current lender for a lower rate does not usually need a new credit check.'}
          </p>
        </section>
      </div>
    </>
  );
}
