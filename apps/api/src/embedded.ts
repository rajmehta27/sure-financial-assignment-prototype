import { PGlite, types } from '@electric-sql/pglite';
import type { Db } from './db.ts';

/**
 * PostgreSQL compiled to WebAssembly, running inside this process. The demo uses it so that it
 * needs no database server. Data lives in memory and is gone when the process stops.
 *
 * It exposes the small part of the pg.Pool interface that the app uses. There is one connection,
 * so callers take turns: a transaction holds the lock until it is released.
 */
export function createEmbeddedDb(): Db {
  const db = new PGlite({
    parsers: { [types.DATE]: (value) => value, [types.INT8]: Number },
  });
  let tail = Promise.resolve();
  const lock = () => {
    let release!: () => void;
    const previous = tail;
    tail = new Promise((resolve) => (release = resolve));
    return previous.then(() => release);
  };

  const run = async (text: string, values?: unknown[]) => {
    // Only exec accepts several statements at once, which migrations need.
    if (!values) {
      const results = await db.exec(text);
      const last = results.at(-1);
      return { rows: last?.rows ?? [], rowCount: last?.affectedRows || last?.rows.length || 0 };
    }
    const result = await db.query(text, values);
    return { rows: result.rows, rowCount: result.affectedRows || result.rows.length };
  };

  const embedded = {
    async query(text: string, values?: unknown[]) {
      const release = await lock();
      try {
        return await run(text, values);
      } finally {
        release();
      }
    },
    async connect() {
      const release = await lock();
      return { query: run, release };
    },
    end: () => db.close(),
  };
  return embedded as unknown as Db;
}
