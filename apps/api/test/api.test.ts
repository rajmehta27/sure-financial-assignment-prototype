import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { loadConfig } from '../src/config.ts';
import { createDb, migrate, purgeExpired } from '../src/db.ts';

const url = process.env.TEST_DATABASE_URL;
if (!url)
  throw new Error('Set TEST_DATABASE_URL to an empty PostgreSQL database, or to "embedded"');
const config = loadConfig({ DATABASE_URL: url, APP_KEY: 'ab'.repeat(32) });
const db = createDb(url);
const NOW = new Date('2026-12-24T06:00:00Z');
let app: Awaited<ReturnType<typeof buildApp>>;

beforeAll(async () => {
  await db.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
  expect(await migrate(db)).toEqual(['001_init.sql']);
  expect(await migrate(db)).toEqual([]);
});
beforeEach(async () => {
  app = await buildApp({ db, config, now: () => NOW });
});
afterAll(() => db.end());

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';
class Client {
  cookie = '';
  async call(method: Method, path: string, body?: object, headers: Record<string, string> = {}) {
    const response = await app.inject({
      method,
      url: path,
      ...(body && { payload: body }),
      headers: { cookie: this.cookie, ...headers },
    });
    const set = response.cookies.find((c) => c.name === 'scorepath_session');
    if (set) this.cookie = `${set.name}=${set.value}`;
    return {
      status: response.statusCode,
      body: response.body ? response.json() : null,
      raw: response,
    };
  }
}
async function demo(sampleId?: string) {
  const client = new Client();
  await client.call('POST', '/auth/demo');
  if (!sampleId) return { client, reportId: '' };
  await client.call('POST', '/consents');
  const report = await client.call('POST', '/reports', { sampleId });
  expect(report.status).toBe(201);
  return { client, reportId: report.body.id as string };
}

describe('accounts', () => {
  const user = { email: 'Person@Example.com', password: 'a long password' };

  it('registers, signs in and signs out', async () => {
    const client = new Client();
    const created = await client.call('POST', '/auth/register', user);
    expect(created.status).toBe(201);
    const cookie = created.raw.cookies[0]!;
    expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Lax' });
    expect((await client.call('GET', '/me')).body.email).toBe('person@example.com');
    expect((await client.call('POST', '/auth/register', user)).status).toBe(409);

    const old = client.cookie;
    await client.call('POST', '/auth/logout');
    client.cookie = old;
    expect((await client.call('GET', '/me')).status).toBe(401);
    expect(
      (await client.call('POST', '/auth/login', { ...user, password: 'wrong password' })).status,
    ).toBe(401);
    expect((await client.call('POST', '/auth/login', user)).status).toBe(201);
  });

  it('stores no plain email, password or session token', async () => {
    const { rows } = await db.query('SELECT * FROM users WHERE NOT is_demo');
    expect(rows).toHaveLength(1);
    expect(JSON.stringify(rows)).not.toMatch(/person@example|long password/i);
    expect(rows[0].password_hash).toMatch(/^\$argon2id/);
  });

  it('rejects weak input, other sites and too many attempts', async () => {
    const client = new Client();
    expect(
      (await client.call('POST', '/auth/register', { email: 'x', password: 'short' })).status,
    ).toBe(400);
    expect(
      (await client.call('POST', '/auth/demo', {}, { origin: 'https://evil.example' })).status,
    ).toBe(403);
    const attempts = await Promise.all(
      Array.from({ length: 12 }, () => client.call('POST', '/auth/login', user)),
    );
    expect(attempts.at(-1)!.status).toBe(429);
    // Another account on the same address is not locked out.
    const other = await client.call('POST', '/auth/login', { ...user, email: 'b@example.com' });
    expect(other.status).toBe(401);
  });

  it('deletes the account and everything in it', async () => {
    const { client } = await demo('asha');
    const { id } = (await client.call('GET', '/me')).body;
    expect((await client.call('DELETE', '/me')).status).toBe(204);
    const { rows } = await db.query('SELECT 1 FROM reports WHERE user_id = $1', [id]);
    expect(rows).toHaveLength(0);
  });
});

describe('consent', () => {
  it('is required, and withdrawing it deletes reports', async () => {
    const { client } = await demo();
    expect((await client.call('POST', '/reports', { sampleId: 'asha' })).status).toBe(403);
    const consent = await client.call('POST', '/consents');
    expect((await client.call('POST', '/consents')).body.id).toBe(consent.body.id);
    await client.call('POST', '/reports', { sampleId: 'asha' });
    expect((await client.call('DELETE', `/consents/${consent.body.id}`)).status).toBe(204);
    expect((await client.call('GET', '/reports/latest')).body.report).toBeNull();
    expect((await client.call('GET', '/me')).body.consent).toBeNull();
  });

  it('expired reports are hidden, then purged', async () => {
    const { client, reportId } = await demo('asha');
    await db.query("UPDATE reports SET expires_at = now() - interval '1 second' WHERE id = $1", [
      reportId,
    ]);
    expect((await client.call('GET', `/reports/${reportId}/factors`)).status).toBe(404);
    expect((await purgeExpired(db)).reports).toBe(1);
  });
});

describe('journey', () => {
  it('goes from report to plan to dispute to checked result', async () => {
    const { client, reportId } = await demo('asha');
    const simulation = await client.call('POST', '/simulations', {
      reportId,
      cashPaise: 40000_00,
      recentEnquiries: 0,
      correctedAccountIds: ['loan-2'],
    });
    expect(simulation.body.projected).toEqual({ low: 803, high: 816 });

    const plan = await client.call('POST', '/plans', { reportId, cashPaise: 40000_00 });
    expect(plan.body.projected).toEqual({ low: 803, high: 816 });
    const action = (key: string, done: boolean) =>
      client.call('PATCH', `/plans/${plan.body.id}/actions/${encodeURIComponent(key)}`, { done });
    expect((await action('pay_cards', true)).status).toBe(200);
    expect((await action('dispute:loan-2', true)).status).toBe(400);
    expect((await action('nope', true)).status).toBe(404);

    const dispute = {
      reportId,
      accountId: 'loan-2',
      kind: 'duplicate_account',
      filedOn: '2026-11-20',
      confirmed: true,
    };
    expect((await client.call('POST', '/disputes', { ...dispute, confirmed: false })).status).toBe(
      400,
    );
    expect(
      (await client.call('POST', '/disputes', { ...dispute, filedOn: '2027-01-01' })).status,
    ).toBe(400);
    expect(
      (await client.call('POST', '/disputes', { ...dispute, accountId: 'loan-1' })).status,
    ).toBe(400);
    const filed = await client.call('POST', '/disputes', dispute);
    expect(filed.body.clock).toMatchObject({
      day: 34,
      stage: 'overdue',
      compensationPaise: 400_00,
    });
    expect((await client.call('POST', '/disputes', dispute)).status).toBe(409);

    const next = await client.call('POST', `/reports/${reportId}/next`);
    expect(next.status).toBe(201);
    expect(next.body.data.accounts).toHaveLength(4);
    expect((await client.call('POST', `/reports/${reportId}/next`)).status).toBe(409);
    expect((await client.call('POST', '/plans', { reportId, cashPaise: 0 })).status).toBe(409);

    const outcome = (await client.call('GET', `/plans/${plan.body.id}/outcome`)).body;
    expect(outcome.scoreAfter - outcome.scoreBefore).toBe(outcome.actual);
    expect(outcome.completed).toHaveLength(2);
    expect(outcome.actual).toBeGreaterThan(50);
    expect((await client.call('GET', '/reports/latest')).body.history).toHaveLength(2);
    expect((await client.call('GET', '/disputes')).body[0].clock.stage).toBe('resolved');

    // The loop continues from the new report.
    const again = await client.call('POST', '/plans', {
      reportId: next.body.id,
      cashPaise: 10000_00,
    });
    expect(again.status).toBe(201);
    expect(again.body.actions[0].dueOn >= next.body.data.asOf).toBe(true);
  });

  it('changing the cash amount resets the payment step only', async () => {
    const { client, reportId } = await demo('asha');
    const plan = (await client.call('POST', '/plans', { reportId, cashPaise: 40000_00 })).body;
    for (const key of ['pay_cards', 'autopay']) {
      await client.call('PATCH', `/plans/${plan.id}/actions/${key}`, { done: true });
    }
    const rebuilt = (await client.call('POST', '/plans', { reportId, cashPaise: 20000_00 })).body;
    expect(rebuilt.id).toBe(plan.id);
    expect(
      rebuilt.actions.filter((a: { done: boolean }) => a.done).map((a: { key: string }) => a.key),
    ).toEqual(['autopay']);
  });
});

describe('isolation', () => {
  it('one user cannot read or change another user’s data', async () => {
    const owner = await demo('asha');
    const plan = (
      await owner.client.call('POST', '/plans', { reportId: owner.reportId, cashPaise: 0 })
    ).body;
    const dispute = (
      await owner.client.call('POST', '/disputes', {
        reportId: owner.reportId,
        accountId: 'loan-2',
        kind: 'duplicate_account',
        filedOn: '2026-12-24',
        confirmed: true,
      })
    ).body;
    const consent = (await owner.client.call('GET', '/me')).body.consent;
    const { client: other } = await demo('meera');
    const { reportId } = owner;
    const attempts: [Method, string, object?][] = [
      ['GET', `/reports/${reportId}/factors`],
      ['POST', `/reports/${reportId}/next`],
      [
        'POST',
        '/simulations',
        { reportId, cashPaise: 0, recentEnquiries: 0, correctedAccountIds: [] },
      ],
      ['POST', '/plans', { reportId, cashPaise: 0 }],
      ['PATCH', `/plans/${plan.id}/actions/autopay`, { done: true }],
      ['GET', `/plans/${plan.id}/outcome`],
      [
        'POST',
        '/disputes',
        {
          reportId,
          accountId: 'loan-1',
          kind: 'unrecognised_late_mark',
          filedOn: '2026-12-24',
          confirmed: true,
        },
      ],
      ['PATCH', `/disputes/${dispute.id}`, { resolved: true }],
      ['DELETE', `/consents/${consent.id}`],
    ];
    for (const [method, path, body] of attempts) {
      expect([path, (await other.call(method, path, body)).status]).toEqual([path, 404]);
    }
    expect((await other.call('GET', '/disputes')).body).toEqual([]);
    for (const path of ['/reports/latest', '/plans', '/disputes', '/me']) {
      expect((await new Client().call('GET', path)).status).toBe(401);
    }
  });

  it('the audit log cannot be edited', async () => {
    await expect(db.query('DELETE FROM audit_log')).rejects.toThrow('append-only');
    await expect(db.query("UPDATE audit_log SET event = 'x'")).rejects.toThrow('append-only');
  });
});

it('serves health and OpenAPI documents', async () => {
  const client = new Client();
  expect((await client.call('GET', '/health')).body).toEqual({ status: 'ok' });
  expect(Object.keys((await client.call('GET', '/openapi.json')).body.paths)).toContain(
    '/simulations',
  );
});

it.skipIf(url === 'embedded')('survives losing its database connections', async () => {
  const client = new Client();
  await client.call('GET', '/health');
  const admin = createDb(url);
  await admin.query(
    `SELECT pg_terminate_backend(pid) FROM pg_stat_activity
     WHERE datname = current_database() AND pid <> pg_backend_pid()`,
  );
  await admin.end();
  await expect.poll(async () => (await client.call('GET', '/health')).status).toBe(200);
});
