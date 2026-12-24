import { readdir, readFile } from 'node:fs/promises';
import pg from 'pg';
import { createEmbeddedDb } from './embedded.ts';

// Return DATE columns as plain YYYY-MM-DD strings, not local-time Date objects.
pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value);
pg.types.setTypeParser(pg.types.builtins.INT8, Number);

export type Db = pg.Pool;
export type Queryable = pg.Pool | pg.PoolClient;

/** Pass `embedded` instead of a connection string to run without a database server. */
export function createDb(connectionString: string): Db {
  if (connectionString === 'embedded') return createEmbeddedDb();
  const db = new pg.Pool({ connectionString, max: 10 });
  // Without a listener, losing an idle connection (a database restart) would crash the process.
  // The pool replaces the connection by itself, so logging is enough.
  db.on('error', (error) => console.error('Idle database connection lost:', error.message));
  return db;
}

export async function transaction<T>(db: Db, run: (tx: pg.PoolClient) => Promise<T>): Promise<T> {
  const tx = await db.connect();
  try {
    await tx.query('BEGIN');
    const result = await run(tx);
    await tx.query('COMMIT');
    return result;
  } catch (error) {
    await tx.query('ROLLBACK');
    throw error;
  } finally {
    tx.release();
  }
}

const MIGRATION_LOCK = 7201;

/** Applies new SQL files in order. The lock makes it safe to start several instances at once. */
export async function migrate(db: Db): Promise<string[]> {
  const folder = new URL('../migrations/', import.meta.url);
  const files = (await readdir(folder)).filter((f) => f.endsWith('.sql')).sort();
  return transaction(db, async (tx) => {
    await tx.query('SELECT pg_advisory_xact_lock($1)', [MIGRATION_LOCK]);
    await tx.query('CREATE TABLE IF NOT EXISTS migrations (name text PRIMARY KEY)');
    const { rows } = await tx.query<{ name: string }>('SELECT name FROM migrations');
    const applied = new Set(rows.map((r) => r.name));
    const pending = files.filter((f) => !applied.has(f));
    for (const file of pending) {
      await tx.query(await readFile(new URL(file, folder), 'utf8'));
      await tx.query('INSERT INTO migrations (name) VALUES ($1)', [file]);
    }
    return pending;
  });
}

export const audit = (db: Queryable, userId: string, event: string, subjectId?: string) =>
  db.query('INSERT INTO audit_log (user_id, event, subject_id) VALUES ($1, $2, $3)', [
    userId,
    event,
    subjectId ?? null,
  ]);

/** Deletes data that has passed its retention date. */
export async function purgeExpired(db: Db) {
  const reports = await db.query('DELETE FROM reports WHERE expires_at < now()');
  await db.query('DELETE FROM sessions WHERE expires_at < now()');
  const demos = await db.query(
    "DELETE FROM users WHERE is_demo AND created_at < now() - interval '24 hours'",
  );
  return { reports: reports.rowCount ?? 0, demoUsers: demos.rowCount ?? 0 };
}
