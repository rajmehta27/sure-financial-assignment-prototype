'use client';
import type {
  DiagnosisView,
  DisputeView,
  HistoryPoint,
  PlanView,
  ReportView,
  UserView,
} from '@scorepath/schemas';
import { useRouter } from 'next/navigation';
import { createContext, use, useCallback, useEffect, useState, type ReactNode } from 'react';
import { api, ApiError } from '@/lib/api';
import { Button } from './ui';

interface Journey {
  report: ReportView;
  history: HistoryPoint[];
  diagnosis: DiagnosisView;
  /** Newest first. */
  plans: PlanView[];
  disputes: DisputeView[];
}
interface AppState {
  user: UserView;
  journey: Journey | null;
  refresh: () => Promise<void>;
}
const Context = createContext<AppState | null>(null);

export function useApp() {
  const state = use(Context);
  if (!state) throw new Error('useApp must be used inside AppStateProvider');
  return state;
}
/** For pages the shell only renders once a report is loaded. */
export function useJourney() {
  const { journey, refresh } = useApp();
  if (!journey) throw new Error('No report is loaded');
  const plan = journey.plans.find((p) => p.reportId === journey.report.id) ?? null;
  return { ...journey, plan, refresh };
}

async function load(): Promise<Omit<AppState, 'refresh'>> {
  const user = await api<UserView>('GET', '/me');
  const { report, history } = await api<{ report: ReportView | null; history: HistoryPoint[] }>(
    'GET',
    '/reports/latest',
  );
  if (!report) return { user, journey: null };
  const [diagnosis, plans, disputes] = await Promise.all([
    api<DiagnosisView>('GET', `/reports/${report.id}/factors`),
    api<PlanView[]>('GET', '/plans'),
    api<DisputeView[]>('GET', '/disputes'),
  ]);
  return { user, journey: { report, history, diagnosis, plans, disputes } };
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<Omit<AppState, 'refresh'> | null>(null);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      setState(await load());
      setError('');
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) router.replace('/');
      else setError((e as Error).message);
    }
  }, [router]);
  useEffect(() => void refresh(), [refresh]);

  if (error) {
    return (
      <main className="mx-auto max-w-lg px-6 py-24">
        <h1>We could not load your data</h1>
        <p className="my-4 text-muted">{error}</p>
        <Button onClick={refresh}>Try again</Button>
      </main>
    );
  }
  if (!state) {
    return (
      <p role="status" className="p-10 text-muted">
        Loading your report…
      </p>
    );
  }
  return <Context value={{ ...state, refresh }}>{children}</Context>;
}
