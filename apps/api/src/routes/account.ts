import { hash, verify } from '@node-rs/argon2';
import { Credentials, IdParams, type ConsentView, type UserView } from '@scorepath/schemas';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { SESSION_COOKIE, type App, type Context } from '../app.ts';
import { hashToken, newToken } from '../crypto.ts';
import { audit, transaction, type Queryable } from '../db.ts';
import { conflict, HttpError, notFound } from '../errors.ts';

const SESSION_HOURS = 12;
export const CONSENT_PURPOSE = 'Read my credit report to build and check a score improvement plan';
export const RETENTION = '6 months';

export async function activeConsent(db: Queryable, userId: string): Promise<ConsentView | null> {
  const { rows } = await db.query<ConsentView>(
    `SELECT id, purpose, granted_at AS "grantedAt", expires_at AS "expiresAt" FROM consents
     WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > now()`,
    [userId],
  );
  return rows[0] ?? null;
}

export function accountRoutes(
  app: App,
  { db, config, vault }: Context,
  requireUser: (request: FastifyRequest) => Promise<void>,
) {
  // Compared against when the email is unknown, so both cases take the same time.
  const decoyHash = hash(newToken());
  const limit = (max: number) => ({ rateLimit: { max, timeWindow: '1 minute' } });

  // Counted per account, so guessing is slowed even when many people share one address.
  const loginLimit = {
    rateLimit: {
      max: 10,
      timeWindow: '1 minute',
      hook: 'preHandler' as const,
      keyGenerator: (request: FastifyRequest) =>
        vault.lookup((request.body as { email: string }).email),
    },
  };

  async function startSession(reply: FastifyReply, userId: string) {
    const token = newToken();
    await db.query(
      `INSERT INTO sessions (token_hash, user_id, expires_at)
       VALUES ($1, $2, now() + make_interval(hours => $3))`,
      [hashToken(token), userId, SESSION_HOURS],
    );
    reply.setCookie(SESSION_COOKIE, token, {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: config.WEB_ORIGIN.startsWith('https:'),
      maxAge: SESSION_HOURS * 3600,
    });
    return reply.code(201).send({ id: userId });
  }

  app.post(
    '/auth/register',
    { schema: { body: Credentials }, config: limit(10) },
    async (request, reply) => {
      const { email, password } = request.body;
      const { rows } = await db.query<{ id: string }>(
        `INSERT INTO users (email_enc, email_hmac, password_hash) VALUES ($1, $2, $3)
       ON CONFLICT (email_hmac) DO NOTHING RETURNING id`,
        [vault.encrypt(email), vault.lookup(email), await hash(password)],
      );
      if (!rows[0]) throw conflict('An account with this email already exists');
      return startSession(reply, rows[0].id);
    },
  );

  app.post(
    '/auth/login',
    { schema: { body: Credentials }, config: loginLimit },
    async (request, reply) => {
      const { rows } = await db.query<{ id: string; password_hash: string }>(
        'SELECT id, password_hash FROM users WHERE email_hmac = $1',
        [vault.lookup(request.body.email)],
      );
      const valid = await verify(
        rows[0]?.password_hash ?? (await decoyHash),
        request.body.password,
      );
      if (!rows[0] || !valid) throw new HttpError(401, 'Email or password is incorrect');
      return startSession(reply, rows[0].id);
    },
  );

  app.post('/auth/demo', { config: limit(30) }, async (_request, reply) => {
    const { rows } = await db.query<{ id: string }>(
      'INSERT INTO users (is_demo) VALUES (true) RETURNING id',
    );
    return startSession(reply, rows[0]!.id);
  });

  app.post('/auth/logout', async (request, reply) => {
    const token = request.cookies[SESSION_COOKIE];
    if (token) await db.query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)]);
    return reply.clearCookie(SESSION_COOKIE, { path: '/' }).code(204).send();
  });

  app.get('/me', { onRequest: requireUser }, async (request): Promise<UserView> => {
    const { rows } = await db.query<{ email_enc: string | null; is_demo: boolean }>(
      'SELECT email_enc, is_demo FROM users WHERE id = $1',
      [request.userId],
    );
    const user = rows[0]!;
    return {
      id: request.userId,
      email: user.email_enc && vault.decrypt(user.email_enc),
      isDemo: user.is_demo,
      consent: await activeConsent(db, request.userId),
    };
  });

  app.delete('/me', { onRequest: requireUser }, async (request, reply) => {
    await transaction(db, async (tx) => {
      await tx.query('DELETE FROM users WHERE id = $1', [request.userId]);
      await audit(tx, request.userId, 'account.deleted');
    });
    return reply.clearCookie(SESSION_COOKIE, { path: '/' }).code(204).send();
  });

  app.post('/consents', { onRequest: requireUser }, async (request, reply) => {
    const consent = await transaction(db, async (tx) => {
      // Locking the user row stops two requests from both creating a consent.
      await tx.query('SELECT 1 FROM users WHERE id = $1 FOR UPDATE', [request.userId]);
      const current = await activeConsent(tx, request.userId);
      if (current) return current;
      // An expired consent still holds the "one active" slot, so close it first.
      await tx.query(
        'UPDATE consents SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL',
        [request.userId],
      );
      await tx.query(
        `INSERT INTO consents (user_id, purpose, expires_at) VALUES ($1, $2, now() + $3::interval)`,
        [request.userId, CONSENT_PURPOSE, RETENTION],
      );
      const created = (await activeConsent(tx, request.userId))!;
      await audit(tx, request.userId, 'consent.granted', created.id);
      return created;
    });
    return reply.code(201).send(consent);
  });

  /** Withdrawing consent deletes every report, plan and dispute that relied on it. */
  app.delete(
    '/consents/:id',
    { schema: { params: IdParams }, onRequest: requireUser },
    async (request, reply) => {
      await transaction(db, async (tx) => {
        const { rowCount } = await tx.query(
          'UPDATE consents SET revoked_at = now() WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL',
          [request.params.id, request.userId],
        );
        if (!rowCount) throw notFound('Consent');
        await tx.query('DELETE FROM reports WHERE user_id = $1', [request.userId]);
        await audit(tx, request.userId, 'consent.withdrawn', request.params.id);
      });
      return reply.code(204).send();
    },
  );
}
