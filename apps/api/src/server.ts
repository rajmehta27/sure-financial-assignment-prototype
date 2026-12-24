import { buildApp } from './app.ts';
import { loadConfig } from './config.ts';
import { createDb, migrate, purgeExpired } from './db.ts';

const config = loadConfig();
const db = createDb(config.DATABASE_URL);
await migrate(db);
const app = await buildApp({ db, config, logger: true });

const purge = () =>
  purgeExpired(db).then(
    (counts) => app.log.info(counts, 'purged expired data'),
    (error) => app.log.error(error, 'purge failed'),
  );
await purge();
const timer = setInterval(purge, 60 * 60 * 1000);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    clearInterval(timer);
    await app.close();
    await db.end();
  });
}
await app.listen({ port: config.PORT, host: config.HOST });
