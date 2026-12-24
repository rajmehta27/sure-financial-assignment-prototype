'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useApp } from '@/components/app-state';
import { SamplePicker } from '@/components/setup';
import { Button, ErrorMessage, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { date } from '@/lib/format';

export default function Privacy() {
  const { user, refresh } = useApp();
  const router = useRouter();
  const [error, setError] = useState('');
  return (
    <div className="space-y-14">
      <div>
        <PageHeader title="Privacy">
          {user.isDemo
            ? 'You are using a demo account. It is deleted after 24 hours.'
            : `Signed in as ${user.email}.`}
        </PageHeader>
        <ErrorMessage>{error}</ErrorMessage>
      </div>
      <section className="max-w-2xl">
        <h2>Consent</h2>
        {user.consent ? (
          <>
            <p className="mt-2 text-muted">
              {user.consent.purpose}. Given on {date(user.consent.grantedAt)}, ends on{' '}
              {date(user.consent.expiresAt)}.
            </p>
            <Button
              tone="danger"
              className="mt-4"
              onError={setError}
              onClick={async () => {
                if (!confirm('Withdraw consent and delete your reports, plans and disputes?'))
                  return;
                await api('DELETE', `/consents/${user.consent!.id}`);
                await refresh();
              }}
            >
              Withdraw consent
            </Button>
          </>
        ) : (
          <p className="mt-2 text-muted">
            You have not given consent, so we hold no reports. Open Overview to begin.
          </p>
        )}
      </section>
      {user.consent ? (
        <section>
          <h2>Switch sample borrower</h2>
          <p className="mt-2 mb-4 max-w-2xl text-muted">
            This replaces the current report, plan and disputes.
          </p>
          <SamplePicker />
        </section>
      ) : null}
      <section className="max-w-2xl">
        <h2>Delete everything</h2>
        <p className="mt-2 text-muted">
          Removes your account and all data linked to it. This cannot be undone.
        </p>
        <Button
          tone="danger"
          className="mt-4"
          onError={setError}
          onClick={async () => {
            if (!confirm('Delete your account and all your data?')) return;
            await api('DELETE', '/me');
            router.push('/');
          }}
        >
          Delete my account
        </Button>
      </section>
    </div>
  );
}
