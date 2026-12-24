'use client';
import { Credentials } from '@scorepath/schemas';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Gauge } from '@/components/gauge';
import { Button, ErrorMessage } from '@/components/ui';
import { api } from '@/lib/api';

export default function Home() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = Credentials.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!parsed.success) return setError(parsed.error.issues[0]!.message);
    setBusy(true);
    setError('');
    try {
      await api('POST', `/auth/${mode}`, parsed.data);
      router.push('/overview');
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  const input = 'mt-1 block min-h-11 w-full rounded-lg border border-muted bg-white px-3 text-ink';
  return (
    <main>
      <section className="bg-pine text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-[1.2fr_1fr] lg:py-24">
          <div>
            <p className="text-2xl font-bold">ScorePath</p>
            <h1 className="mt-8 text-4xl sm:text-6xl">Know what to fix first</h1>
            <p className="mt-5 max-w-xl text-xl text-line">
              ScorePath reads a credit report, ranks what would help most, and checks the next
              report to see if it worked.
            </p>
            <div className="mt-8 max-w-md space-y-4">
              <Button
                className="bg-gold! px-7 text-lg text-ink! hover:bg-white!"
                onError={setError}
                onClick={() => api('POST', '/auth/demo').then(() => router.push('/overview'))}
              >
                Try the demo
              </Button>
              <p className="text-line">
                No sign-up. Made-up borrowers. Demo data is deleted after a day.
              </p>
            </div>
          </div>
          <div className="flex flex-col items-center text-center">
            <Gauge score={684} projected={{ low: 803, high: 816 }} caption="sample borrower" />
            <p className="mt-4 text-lg font-semibold">Estimated 803 to 816 with three actions</p>
            <p className="text-line">An estimate, not a promise</p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-md px-4 py-14 sm:px-6">
        <h2>{mode === 'login' ? 'Sign in' : 'Create an account'}</h2>
        <form onSubmit={submit} noValidate className="mt-5 space-y-4">
          <label className="block font-medium">
            Email
            <input name="email" type="email" autoComplete="email" required className={input} />
          </label>
          <label className="block font-medium">
            Password
            <input
              name="password"
              type="password"
              required
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              aria-describedby="password-help"
              className={input}
            />
            <span id="password-help" className="mt-1 block text-base font-normal text-muted">
              At least 10 characters
            </span>
          </label>
          <ErrorMessage>{error}</ErrorMessage>
          <Button type="submit" disabled={busy} className="w-full">
            {mode === 'login' ? 'Sign in' : 'Create account'}
          </Button>
        </form>
        <button
          type="button"
          className="mt-3 min-h-11 font-medium text-leaf-dark underline underline-offset-4"
          onClick={() => {
            setError('');
            setMode(mode === 'login' ? 'register' : 'login');
          }}
        >
          {mode === 'login' ? 'Create an account instead' : 'I already have an account'}
        </button>
      </section>
    </main>
  );
}
