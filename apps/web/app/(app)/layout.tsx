'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { AppStateProvider, useApp } from '@/components/app-state';
import { ConsentStep, SamplePicker } from '@/components/setup';
import { PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { date } from '@/lib/format';

const NAV = [
  ['/overview', 'Overview'],
  ['/what-if', 'What if?'],
  ['/plan', 'My plan'],
  ['/disputes', 'Disputes'],
  ['/home-loan', 'Home loan'],
  ['/privacy', 'Privacy'],
] as const;

function Shell({ children }: { children: ReactNode }) {
  const { user, journey } = useApp();
  const path = usePathname();
  const router = useRouter();
  const body =
    path === '/privacy' ? (
      children
    ) : !user.consent ? (
      <ConsentStep />
    ) : !journey ? (
      <>
        <PageHeader title="Choose a sample borrower">
          Each one needs a different plan. You can switch later in Privacy.
        </PageHeader>
        <SamplePicker />
      </>
    ) : (
      children
    );

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-white focus:p-3"
      >
        Skip to content
      </a>
      <header className="bg-pine text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 px-4 pt-3 sm:px-6">
          <Link href="/overview" className="py-2 text-2xl font-bold tracking-tight">
            ScorePath
          </Link>
          <button
            type="button"
            className="min-h-11 rounded-lg px-3 font-medium hover:bg-white/10"
            onClick={() => api('POST', '/auth/logout').finally(() => router.push('/'))}
          >
            Sign out
          </button>
          <nav aria-label="Main" className="-mx-3 w-[calc(100%+1.5rem)] overflow-x-auto">
            <ul className="flex">
              {NAV.map(([href, label]) => (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={path === href ? 'page' : undefined}
                    className="flex min-h-11 items-center border-b-4 border-transparent px-3 font-medium whitespace-nowrap text-line hover:text-white aria-[current=page]:border-gold aria-[current=page]:text-white"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>
      {journey?.report.source === 'simulated' ? (
        <p className="bg-gold px-4 py-2 text-center font-medium">
          Simulated time: the app is showing {date(journey.report.today)}
        </p>
      ) : null}
      <main id="main" className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        {body}
      </main>
      <footer className="mx-auto max-w-6xl px-4 pb-10 text-base text-muted sm:px-6">
        Made-up data. Estimates are not CIBIL scores and are not a promise.
      </footer>
    </>
  );
}

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <AppStateProvider>
      <Shell>{children}</Shell>
    </AppStateProvider>
  );
}
