import {
  allocateCash,
  applyRange,
  computeFactors,
  estimateChange,
  findErrors,
  mergeChanges,
  openCards,
  overallUtilisation,
  recentEnquiries,
  todayInIndia,
  type Changes,
  type CreditReport,
  type Plan,
  type Range,
  type SampleId,
} from '@scorepath/engine';
import {
  CreateReport,
  IdParams,
  Simulate,
  type DiagnosisView,
  type HistoryPoint,
  type OutcomeView,
  type ReportView,
  type SimulationView,
} from '@scorepath/schemas';
import type { App, Context } from '../app.ts';
import { audit, transaction, type Queryable } from '../db.ts';
import { conflict, HttpError, notFound } from '../errors.ts';
import { activeConsent } from './account.ts';

interface ReportRow {
  id: string;
  consent_id: string;
  source: 'sample' | 'simulated';
  sample_id: SampleId;
  data: CreditReport;
  expires_at: Date;
}

/** Every report query filters on the owner, so one user can never load another user's report. */
export async function loadReport(db: Queryable, userId: string, id: string): Promise<ReportRow> {
  const { rows } = await db.query<ReportRow>(
    'SELECT * FROM reports WHERE id = $1 AND user_id = $2 AND expires_at > now()',
    [id, userId],
  );
  if (!rows[0]) throw notFound('Report');
  return rows[0];
}

/** A simulated report is dated in the future, so the demo clock moves forward with it. */
export const effectiveToday = (report: CreditReport, now: Date) => {
  const today = todayInIndia(now);
  return report.asOf > today ? report.asOf : today;
};

export const verdict = (actual: number, expected: Range): OutcomeView['verdict'] =>
  actual < expected.low ? 'below' : actual > expected.high ? 'above' : 'inside';

export function reportRoutes(app: App, { db, bureau, now }: Context) {
  const view = (row: ReportRow): ReportView => ({
    id: row.id,
    source: row.source,
    sampleId: row.sample_id,
    today: effectiveToday(row.data, now()),
    expiresAt: row.expires_at.toISOString(),
    data: row.data,
  });

  const insertReport = async (
    tx: Queryable,
    userId: string,
    consentId: string,
    source: ReportRow['source'],
    sampleId: SampleId,
    data: CreditReport,
  ) => {
    // A report never outlives the consent it was collected under.
    const { rows } = await tx.query<ReportRow>(
      `INSERT INTO reports (user_id, consent_id, source, sample_id, data, expires_at)
       SELECT $1, id, $3, $4, $5, expires_at FROM consents WHERE id = $2 RETURNING *`,
      [userId, consentId, source, sampleId, data],
    );
    await audit(tx, userId, 'report.imported', rows[0]!.id);
    return rows[0]!;
  };

  /** Loads a sample borrower and starts a new journey, replacing the previous one. */
  app.post('/reports', { schema: { body: CreateReport } }, async (request, reply) => {
    const { sampleId } = request.body;
    const data = await bureau.fetchReport(sampleId, todayInIndia(now()));
    const row = await transaction(db, async (tx) => {
      await tx.query('SELECT 1 FROM users WHERE id = $1 FOR UPDATE', [request.userId]);
      const consent = await activeConsent(tx, request.userId);
      if (!consent) throw new HttpError(403, 'Give consent before loading a report');
      await tx.query('DELETE FROM reports WHERE user_id = $1', [request.userId]);
      return insertReport(tx, request.userId, consent.id, 'sample', sampleId, data);
    });
    return reply.code(201).send(view(row));
  });

  app.get(
    '/reports/latest',
    async (request): Promise<{ report: ReportView | null; history: HistoryPoint[] }> => {
      const { rows } = await db.query<ReportRow>(
        'SELECT * FROM reports WHERE user_id = $1 AND expires_at > now() ORDER BY seq DESC',
        [request.userId],
      );
      return {
        report: rows[0] ? view(rows[0]) : null,
        history: rows.map((r) => ({ asOf: r.data.asOf, score: r.data.score })).reverse(),
      };
    },
  );

  app.get(
    '/reports/:id/factors',
    { schema: { params: IdParams } },
    async (request): Promise<DiagnosisView> => {
      const { data } = await loadReport(db, request.userId, request.params.id);
      return {
        factors: computeFactors(data),
        utilisation: overallUtilisation(openCards(data)),
        recentEnquiries: recentEnquiries(data),
        errors: findErrors(data),
      };
    },
  );

  app.post(
    '/simulations',
    { schema: { body: Simulate } },
    async (request): Promise<SimulationView> => {
      const { reportId, cashPaise, ...rest } = request.body;
      const { data } = await loadReport(db, request.userId, reportId);
      const cards = openCards(data);
      // Zero cash means "change nothing", not "miss the minimum dues".
      const split = cashPaise > 0 && cards.length ? allocateCash(cards, cashPaise) : null;
      const changes: Changes = { ...rest, ...(split?.ok && { payments: split.payments }) };
      const change = estimateChange(data, changes);
      return {
        change,
        projected: applyRange(data.score, change),
        changes,
        shortfallPaise: split && !split.ok ? split.shortfallPaise : 0,
        payments: split?.ok
          ? cards.map((c) => ({
              accountId: c.id,
              lender: c.lender,
              amountPaise: split.payments[c.id] ?? 0,
            }))
          : [],
      };
    },
  );

  /** Demo control: produces the next report and records how the estimate compared. */
  app.post('/reports/:id/next', { schema: { params: IdParams } }, async (request, reply) => {
    const row = await transaction(db, async (tx) => {
      await tx.query('SELECT 1 FROM users WHERE id = $1 FOR UPDATE', [request.userId]);
      const current = await loadReport(tx, request.userId, request.params.id);
      const { rows } = await tx.query<{ id: string; plan: Plan; outcome: unknown; done: string[] }>(
        `SELECT p.id, p.plan, p.outcome,
                ARRAY(SELECT action_key FROM plan_actions_done WHERE plan_id = p.id) AS done
         FROM plans p WHERE p.report_id = $1`,
        [current.id],
      );
      const plan = rows[0];
      if (!plan) throw conflict('Create a plan first, so there is an estimate to check');
      if (plan.outcome) throw conflict('This plan already has a result');

      const completed = plan.plan.actions.filter((a) => plan.done.includes(a.key));
      const done = mergeChanges(
        completed.map((a) => ({
          // Overdue payments are not valued by the model but still change the balance.
          payments: Object.fromEntries((a.payments ?? []).map((p) => [p.accountId, p.amountPaise])),
          ...a.changes,
        })),
      );
      const { report, effective } = await bureau.fetchNextReport(current.data, done, current.id);
      const expected = estimateChange(current.data, effective);
      const actual = report.score - current.data.score;
      const outcome: OutcomeView = {
        scoreBefore: current.data.score,
        scoreAfter: report.score,
        actual,
        expected,
        verdict: verdict(actual, expected),
        completed: completed.map((a) => a.title),
      };
      await tx.query('UPDATE plans SET outcome = $2 WHERE id = $1', [plan.id, outcome]);
      // In the simulation, disputes on corrected accounts are settled within the deadline.
      await tx.query(
        `UPDATE disputes SET resolved_on = LEAST(filed_on + 25, $3::date)
         WHERE report_id = $1 AND account_id = ANY($2) AND resolved_on IS NULL`,
        [current.id, done.correctedAccountIds, report.asOf],
      );
      return insertReport(
        tx,
        request.userId,
        current.consent_id,
        'simulated',
        current.sample_id,
        report,
      );
    });
    return reply.code(201).send(view(row));
  });
}
