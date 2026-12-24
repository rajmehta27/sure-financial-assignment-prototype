import cookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import swagger from '@fastify/swagger';
import Fastify, {
  type FastifyBaseLogger,
  type FastifyInstance,
  type FastifyRequest,
  type RawReplyDefaultExpression,
  type RawRequestDefaultExpression,
  type RawServerDefault,
} from 'fastify';
import {
  hasZodFastifySchemaValidationErrors,
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import { syntheticBureau, type BureauProvider } from './bureau.ts';
import type { Config } from './config.ts';
import { createVault, hashToken } from './crypto.ts';
import type { Db } from './db.ts';
import { HttpError } from './errors.ts';
import { accountRoutes } from './routes/account.ts';
import { disputeRoutes } from './routes/disputes.ts';
import { planRoutes } from './routes/plans.ts';
import { reportRoutes } from './routes/reports.ts';

declare module 'fastify' {
  interface FastifyRequest {
    userId: string;
  }
}

export interface Context {
  db: Db;
  config: Config;
  vault: ReturnType<typeof createVault>;
  bureau: BureauProvider;
  now: () => Date;
}
export type App = FastifyInstance<
  RawServerDefault,
  RawRequestDefaultExpression,
  RawReplyDefaultExpression,
  FastifyBaseLogger,
  ZodTypeProvider
>;

export const SESSION_COOKIE = 'scorepath_session';

export async function buildApp(options: {
  db: Db;
  config: Config;
  bureau?: BureauProvider;
  now?: () => Date;
  logger?: boolean;
}) {
  const { db, config } = options;
  const ctx: Context = {
    db,
    config,
    vault: createVault(config.APP_KEY),
    bureau: options.bureau ?? syntheticBureau,
    now: options.now ?? (() => new Date()),
  };

  const app = Fastify({
    trustProxy: config.TRUST_PROXY,
    bodyLimit: 32 * 1024,
    logger: options.logger
      ? { redact: ['req.headers.cookie', 'req.headers.authorization', 'res.headers["set-cookie"]'] }
      : false,
  }).withTypeProvider<ZodTypeProvider>();
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  app.setErrorHandler((error, request, reply) => {
    if (hasZodFastifySchemaValidationErrors(error)) {
      return reply.code(400).send({ message: error.validation[0]?.message ?? 'Invalid request' });
    }
    const status = (error as { statusCode?: number }).statusCode ?? 500;
    if (error instanceof HttpError || status < 500) {
      return reply.code(status).send({ message: (error as Error).message });
    }
    request.log.error(error);
    return reply.code(500).send({ message: 'Something went wrong. Please try again.' });
  });

  await app.register(helmet);
  await app.register(cookie);
  await app.register(rateLimit, { max: config.RATE_LIMIT, timeWindow: '1 minute' });
  await app.register(swagger, {
    openapi: { info: { title: 'ScorePath API', version: '1.0.0' } },
    transform: jsonSchemaTransform,
  });

  // SameSite cookies are the first defence against cross-site requests. This is the second.
  app.addHook('onRequest', async (request) => {
    const origin = request.headers.origin;
    if (request.method !== 'GET' && origin && origin !== config.WEB_ORIGIN) {
      throw new HttpError(403, 'Request came from an unexpected site');
    }
  });

  app.get('/health', async () => {
    await db.query('SELECT 1');
    return { status: 'ok' };
  });
  app.get('/openapi.json', { schema: { hide: true } }, async () => app.swagger());

  const requireUser = async (request: FastifyRequest) => {
    const token = request.cookies[SESSION_COOKIE];
    const { rows } = token
      ? await db.query<{ user_id: string }>(
          'SELECT user_id FROM sessions WHERE token_hash = $1 AND expires_at > now()',
          [hashToken(token)],
        )
      : { rows: [] };
    if (!rows[0]) throw new HttpError(401, 'Please sign in');
    request.userId = rows[0].user_id;
  };

  await app.register(async (scope) => accountRoutes(scope as unknown as App, ctx, requireUser));
  await app.register(async (scope) => {
    scope.addHook('onRequest', requireUser);
    const typed = scope as unknown as App;
    reportRoutes(typed, ctx);
    planRoutes(typed, ctx);
    disputeRoutes(typed, ctx);
  });
  return app;
}
