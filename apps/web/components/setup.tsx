'use client';
import { SAMPLES, type SampleId } from '@scorepath/engine';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useApp } from './app-state';
import { Button, ErrorMessage, PageHeader } from './ui';

export function ConsentStep() {
  const { refresh } = useApp();
  const [error, setError] = useState('');
  return (
    <div className="max-w-2xl">
      <PageHeader title="Can we read a credit report?">
        This prototype uses made-up borrowers. The consent step works the way it would with a real
        one.
      </PageHeader>
      <dl className="divide-y divide-line border-y border-line">
        {[
          ['What we read', 'Score, accounts, balances, late marks and recent applications'],
          ['Why', 'To build your plan and check whether it worked. Nothing else.'],
          ['How long', 'Six months, then it is deleted'],
          ['Your control', 'Withdraw at any time in Privacy. Your reports are deleted at once.'],
        ].map(([term, text]) => (
          <div key={term} className="grid gap-1 py-4 sm:grid-cols-[10rem_1fr]">
            <dt className="font-semibold">{term}</dt>
            <dd className="text-muted">{text}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-8 space-y-4">
        <Button onError={setError} onClick={() => api('POST', '/consents').then(refresh)}>
          I agree
        </Button>
        <ErrorMessage>{error}</ErrorMessage>
      </div>
    </div>
  );
}

export function SamplePicker() {
  const { refresh } = useApp();
  const router = useRouter();
  const [error, setError] = useState('');
  const choose = async (sampleId: SampleId) => {
    await api('POST', '/reports', { sampleId });
    await refresh();
    router.push('/overview');
  };
  return (
    <div className="space-y-4">
      <ul className="divide-y divide-line border-y border-line">
        {SAMPLES.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-4 py-5">
            <div className="max-w-lg">
              <h2>
                {s.name} <span className="font-normal text-muted">({s.segment})</span>
              </h2>
              <p className="mt-1 text-muted">{s.summary}</p>
            </div>
            <Button tone="secondary" onError={setError} onClick={() => choose(s.id)}>
              Use {s.name}’s report
            </Button>
          </li>
        ))}
      </ul>
      <ErrorMessage>{error}</ErrorMessage>
    </div>
  );
}
