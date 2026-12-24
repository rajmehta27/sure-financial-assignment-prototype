import { loadConfig } from './config.ts';
import { createDb, migrate } from './db.ts';

const db = createDb(loadConfig().DATABASE_URL);
const applied = await migrate(db);
console.log(applied.length ? `Applied ${applied.join(', ')}` : 'Database is up to date');
await db.end();
