import type { OutcomeView } from '@scorepath/schemas';
import { points, signed } from '@/lib/format';

const VERDICT: Record<OutcomeView['verdict'], string> = {
  inside: 'The change landed inside our estimate.',
  above: 'The score rose more than we estimated.',
  below: 'The score came in lower than we estimated.',
};

/** Shows misses as plainly as hits. */
export function Outcome({ outcome }: { outcome: OutcomeView }) {
  return (
    <section aria-label="Last result" className="rounded-2xl bg-mist p-6 sm:p-8">
      <h2>{VERDICT[outcome.verdict]}</h2>
      <dl className="mt-5 grid gap-5 sm:grid-cols-3">
        <div>
          <dt className="text-muted">Score</dt>
          <dd className="text-2xl font-bold tabular-nums">
            {outcome.scoreBefore} → {outcome.scoreAfter}
          </dd>
        </div>
        <div>
          <dt className="text-muted">Actual change</dt>
          <dd className="text-2xl font-bold tabular-nums">{signed(outcome.actual)} points</dd>
        </div>
        <div>
          <dt className="text-muted">Our estimate</dt>
          <dd className="text-2xl font-bold tabular-nums">{points(outcome.expected)}</dd>
        </div>
      </dl>
      <p className="mt-5 text-muted">
        {outcome.completed.length
          ? `Based on the steps you completed: ${outcome.completed.join('; ')}.`
          : 'You had not completed any steps, so only time had an effect.'}{' '}
        This was a simulated report.
      </p>
    </section>
  );
}
