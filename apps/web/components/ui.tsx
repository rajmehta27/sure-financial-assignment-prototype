'use client';
import { useState, type ComponentProps, type ReactNode } from 'react';

const styles = {
  primary: 'bg-leaf text-white hover:bg-leaf-dark',
  secondary: 'bg-white text-ink ring-1 ring-inset ring-muted/60 hover:bg-mist',
  danger: 'bg-white text-rose ring-1 ring-inset ring-rose hover:bg-rose/5',
};

/** Shows a pending state while an async click handler runs, and reports its error. */
export function Button({
  tone = 'primary',
  onClick,
  onError,
  className = '',
  disabled,
  ...props
}: Omit<ComponentProps<'button'>, 'onClick' | 'onError'> & {
  tone?: keyof typeof styles;
  onClick?: () => unknown;
  onError?: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      {...props}
      disabled={disabled || busy}
      aria-busy={busy}
      onClick={
        onClick &&
        (async () => {
          setBusy(true);
          onError?.('');
          try {
            await onClick();
          } catch (error) {
            onError?.((error as Error).message);
          } finally {
            setBusy(false);
          }
        })
      }
      className={`inline-flex min-h-11 items-center justify-center rounded-lg px-5 py-2 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${styles[tone]} ${className}`}
    />
  );
}

export function ErrorMessage({ children }: { children?: ReactNode }) {
  return (
    <div role="alert">
      {children ? (
        <p className="rounded-lg bg-rose/10 px-4 py-3 font-medium text-rose">{children}</p>
      ) : null}
    </div>
  );
}

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="mb-8 max-w-2xl">
      <h1>{title}</h1>
      {children ? <p className="mt-3 text-lg text-muted">{children}</p> : null}
    </header>
  );
}

export function Meter({ label, value, detail }: { label: string; value: number; detail: string }) {
  const score = Math.round(value * 100);
  const tone = score >= 80 ? 'bg-leaf' : score >= 57 ? 'bg-gold' : 'bg-rose';
  return (
    <li className="py-4">
      <div className="flex items-baseline justify-between gap-4">
        <span className="font-semibold">{label}</span>
        <span className="tabular-nums">
          <span className="font-bold">{score}</span>
          <span className="text-muted"> / 100</span>
        </span>
      </div>
      <div className="mt-2 h-2 rounded-full bg-line" aria-hidden>
        <div className={`h-2 rounded-full ${tone}`} style={{ width: `${score}%` }} />
      </div>
      <p className="mt-2 text-base text-muted">{detail}</p>
    </li>
  );
}
