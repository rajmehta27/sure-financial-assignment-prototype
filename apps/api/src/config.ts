import { z } from 'zod';

const Env = z.object({
  DATABASE_URL: z.string().min(1),
  APP_KEY: z.string().regex(/^[0-9a-f]{64}$/i, 'APP_KEY must be 32 bytes as hex'),
  WEB_ORIGIN: z.url().default('http://localhost:3000'),
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().default(4000),
  TRUST_PROXY: z.stringbool().default(false),
  /** General requests per minute from one address. Sign-in has its own tighter limit. */
  RATE_LIMIT: z.coerce.number().int().positive().default(300),
  NODE_ENV: z.string().default('development'),
});

export type Config = z.infer<typeof Env>;
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const result = Env.safeParse(env);
  if (!result.success) throw new Error(`Invalid configuration\n${z.prettifyError(result.error)}`);
  return result.data;
}
