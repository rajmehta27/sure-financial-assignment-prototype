import { buildPlan, type Plan } from '@scorepath/engine';
import {
  ActionParams,
  CreatePlan,
  IdParams,
  UpdateAction,
  type OutcomeView,
  type PlanView,
} from '@scorepath/schemas';
import type { App, Context } from '../app.ts';
import { audit, transaction, type Queryable } from '../db.ts';
import { conflict, HttpError, notFound } from '../errors.ts';
import { effectiveToday, loadReport } from './reports.ts';

interface PlanRow {
  id: string;
  report_id: string;
  cash_paise: number;
  engine_version: string;
  plan: Plan;
  outcome: OutcomeView | null;
  done: string[];
}

const SELECT = `SELECT p.*, ARRAY(SELECT action_key FROM plan_actions_done WHERE plan_id = p.id) AS done
                FROM plans p`;

const view = (row: PlanRow): PlanView => ({
  id: row.id,
  reportId: row.report_id,
  cashPaise: row.cash_paise,
  engineVersion: row.engine_version,
  change: row.plan.change,
  projected: row.plan.projected,
  actions: row.plan.actions.map((a) => ({ ...a, done: row.done.includes(a.key) })),
  outcome: row.outcome,
});

async function loadPlan(db: Queryable, userId: string, id: string): Promise<PlanRow> {
  const { rows } = await db.query<PlanRow>(`${SELECT} WHERE p.id = $1 AND p.user_id = $2`, [
    id,
    userId,
  ]);
  if (!rows[0]) throw notFound('Plan');
  return rows[0];
}

export function planRoutes(app: App, { db, now }: Context) {
  /** Creates the plan for a report, or rebuilds it with a new cash amount. */
  app.post('/plans', { schema: { body: CreatePlan } }, async (request, reply) => {
    const { reportId, cashPaise } = request.body;
    const row = await transaction(db, async (tx) => {
      const report = await loadReport(tx, request.userId, reportId);
      const plan = buildPlan(report.data, cashPaise, effectiveToday(report.data, now()));
      const { rows } = await tx.query<{ id: string }>(
        `INSERT INTO plans (user_id, report_id, engine_version, cash_paise, plan)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (report_id) DO UPDATE
           SET plan = EXCLUDED.plan, cash_paise = EXCLUDED.cash_paise,
               engine_version = EXCLUDED.engine_version, created_at = now()
           WHERE plans.outcome IS NULL
         RETURNING id`,
        [request.userId, reportId, plan.engineVersion, cashPaise, plan],
      );
      if (!rows[0]) throw conflict('This plan already has a result');
      // A changed payment is a new commitment, so it goes back to "not done".
      await tx.query(
        `DELETE FROM plan_actions_done WHERE plan_id = $1
         AND (action_key = 'pay_cards' OR NOT action_key = ANY($2))`,
        [rows[0].id, plan.actions.map((a) => a.key)],
      );
      await audit(tx, request.userId, 'plan.created', rows[0].id);
      return loadPlan(tx, request.userId, rows[0].id);
    });
    return reply.code(201).send(view(row));
  });

  /** Plans for the current journey, newest first. */
  app.get('/plans', async (request): Promise<PlanView[]> => {
    const { rows } = await db.query<PlanRow>(
      `${SELECT} JOIN reports r ON r.id = p.report_id
       WHERE p.user_id = $1 AND r.expires_at > now() ORDER BY r.seq DESC`,
      [request.userId],
    );
    return rows.map(view);
  });

  app.patch(
    '/plans/:id/actions/:key',
    { schema: { params: ActionParams, body: UpdateAction } },
    async (request): Promise<PlanView> => {
      const { id, key } = request.params;
      const plan = await loadPlan(db, request.userId, id);
      const action = plan.plan.actions.find((a) => a.key === key);
      if (!action) throw notFound('Action');
      if (plan.outcome) throw conflict('This plan already has a result');
      if (action.type === 'dispute') {
        throw new HttpError(400, 'File the dispute to complete this step');
      }
      await db.query(
        request.body.done
          ? 'INSERT INTO plan_actions_done (plan_id, action_key) VALUES ($1, $2) ON CONFLICT DO NOTHING'
          : 'DELETE FROM plan_actions_done WHERE plan_id = $1 AND action_key = $2',
        [id, key],
      );
      return view(await loadPlan(db, request.userId, id));
    },
  );

  app.get(
    '/plans/:id/outcome',
    { schema: { params: IdParams } },
    async (request): Promise<OutcomeView> => {
      const plan = await loadPlan(db, request.userId, request.params.id);
      if (!plan.outcome) throw notFound('Outcome');
      return plan.outcome;
    },
  );
}
