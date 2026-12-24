import { disputeClock, disputeLetter, findErrors } from '@scorepath/engine';
import { CreateDispute, IdParams, UpdateDispute, type DisputeView } from '@scorepath/schemas';
import type { App, Context } from '../app.ts';
import { audit, transaction, type Queryable } from '../db.ts';
import { conflict, HttpError, notFound } from '../errors.ts';
import { effectiveToday, loadReport } from './reports.ts';

interface DisputeRow {
  id: string;
  account_id: string;
  lender: string;
  kind: DisputeView['kind'];
  letter: string;
  filed_on: string;
  resolved_on: string | null;
}

const view = (row: DisputeRow, today: string): DisputeView => ({
  id: row.id,
  accountId: row.account_id,
  lender: row.lender,
  kind: row.kind,
  filedOn: row.filed_on,
  resolvedOn: row.resolved_on,
  letter: row.letter,
  clock: disputeClock(row.filed_on, today, row.resolved_on),
});

export function disputeRoutes(app: App, { db, now }: Context) {
  /** The demo clock follows the newest report. */
  const currentDate = async (tx: Queryable, userId: string) => {
    const { rows } = await tx.query(
      'SELECT data FROM reports WHERE user_id = $1 ORDER BY seq DESC LIMIT 1',
      [userId],
    );
    return effectiveToday(rows[0]?.data ?? { asOf: '' }, now());
  };

  app.get('/disputes', async (request): Promise<DisputeView[]> => {
    const today = await currentDate(db, request.userId);
    const { rows } = await db.query<DisputeRow>(
      'SELECT * FROM disputes WHERE user_id = $1 ORDER BY filed_on DESC, id',
      [request.userId],
    );
    return rows.map((r) => view(r, today));
  });

  app.post('/disputes', { schema: { body: CreateDispute } }, async (request, reply) => {
    const { reportId, accountId, kind, filedOn, note } = request.body;
    const result = await transaction(db, async (tx) => {
      const { data } = await loadReport(tx, request.userId, reportId);
      const today = effectiveToday(data, now());
      const account = data.accounts.find((a) => a.id === accountId);
      if (!account) throw notFound('Account');
      if (filedOn > today) throw new HttpError(400, 'The filing date cannot be in the future');
      if (filedOn < account.openedOn) {
        throw new HttpError(400, 'The filing date is before the account was opened');
      }
      const supported =
        kind === 'unrecognised_late_mark'
          ? account.lateMarks.length > 0
          : findErrors(data).some((e) => e.accountId === accountId && e.kind === kind);
      if (!supported) throw new HttpError(400, 'The report does not show this problem');

      const letter = disputeLetter({
        kind,
        lender: account.lender,
        accountRef: accountId,
        openedOn: account.openedOn,
        reportDate: data.asOf,
        ...(note && { note }),
      });
      const { rows } = await tx.query<DisputeRow>(
        `INSERT INTO disputes (user_id, report_id, account_id, lender, kind, letter, filed_on)
         VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (report_id, account_id) DO NOTHING RETURNING *`,
        [request.userId, reportId, accountId, account.lender, kind, letter, filedOn],
      );
      if (!rows[0]) throw conflict('You already have a dispute for this account');
      await tx.query(
        `INSERT INTO plan_actions_done (plan_id, action_key)
         SELECT id, $2 FROM plans WHERE report_id = $1 AND outcome IS NULL
           AND plan->'actions' @> jsonb_build_array(jsonb_build_object('key', $2::text))
         ON CONFLICT DO NOTHING`,
        [reportId, `dispute:${accountId}`],
      );
      await audit(tx, request.userId, 'dispute.filed', rows[0].id);
      return view(rows[0], today);
    });
    return reply.code(201).send(result);
  });

  app.patch(
    '/disputes/:id',
    { schema: { params: IdParams, body: UpdateDispute } },
    async (request): Promise<DisputeView> => {
      const today = await currentDate(db, request.userId);
      const { rows } = await db.query<DisputeRow>(
        'UPDATE disputes SET resolved_on = $3 WHERE id = $1 AND user_id = $2 RETURNING *',
        [request.params.id, request.userId, request.body.resolved ? today : null],
      );
      if (!rows[0]) throw notFound('Dispute');
      return view(rows[0], today);
    },
  );
}
