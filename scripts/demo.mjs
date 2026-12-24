// Starts the whole app with one command. Without DATABASE_URL it uses an in-memory database.
import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';

const API_PORT = 4010;
const port = Number(process.env.PORT ?? 3000);
const hosted = process.env.RENDER_EXTERNAL_URL;
const url = process.env.WEB_ORIGIN ?? hosted ?? `http://localhost:${port}`;
const root = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const buildOnly = process.argv.includes('--build-only');

const env = { ...process.env, NEXT_TELEMETRY_DISABLED: '1', NODE_ENV: 'production' };
const children = [];
const start = (cwd, args, extra) => {
  const child = spawn(process.execPath, args, {
    cwd: root(cwd),
    env: { ...env, ...extra },
    stdio: ['ignore', hosted ? 'inherit' : 'ignore', 'inherit'],
  });
  children.push(child);
  return child;
};
const finished = (child) => new Promise((resolve) => child.once('exit', resolve));
const stop = (code) => {
  for (const child of children) child.kill();
  process.exit(code);
};
const fail = (message) => {
  console.error(`\n${message}\n`);
  stop(1);
};
const portIsFree = (number) =>
  new Promise((resolve) => {
    const server = createServer();
    server.once('error', () => resolve(false));
    server.listen(number, () => server.close(() => resolve(true)));
  });

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));

const next = 'node_modules/next/dist/bin/next';
// The API address is fixed at build time, so the demo keeps its own build.
const web = { API_URL: `http://127.0.0.1:${API_PORT}`, NEXT_DIST_DIR: '.next-demo' };

if (buildOnly || !hosted || !existsSync(root('apps/web/.next-demo/BUILD_ID'))) {
  console.log('Preparing ScorePath. This takes up to a minute...');
  if (await finished(start('apps/web', [next, 'build'], web))) fail('The build failed. See above.');
}
if (buildOnly) process.exit(0);

for (const number of [port, API_PORT]) {
  if (!(await portIsFree(number))) {
    fail(`Port ${number} is in use. Close the other program (or an earlier demo) and try again.`);
  }
}
const api = start('apps/api', ['--import', 'tsx', 'src/server.ts'], {
  DATABASE_URL: process.env.DATABASE_URL || 'embedded',
  // Hosts generate secrets in their own format, so hash them into the 32 bytes the API expects.
  APP_KEY: createHash('sha256')
    .update(process.env.APP_SECRET || randomBytes(32))
    .digest('hex'),
  WEB_ORIGIN: url,
  HOST: '127.0.0.1',
  PORT: String(API_PORT),
  TRUST_PROXY: 'true',
  // Everyone may share one address here, for example on office wi-fi.
  RATE_LIMIT: '2000',
});
api.once('exit', () => fail('The ScorePath API stopped unexpectedly.'));

const respond = async (address) => {
  for (let i = 0; i < 240; i++) {
    const ok = await fetch(address).then(
      (r) => r.ok,
      () => false,
    );
    if (ok) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  fail('ScorePath did not start in time.');
};
await respond(`http://127.0.0.1:${API_PORT}/health`);
const site = start('apps/web', [next, 'start', '-p', String(port)], web);
site.once('exit', () => fail('The ScorePath website stopped unexpectedly.'));
await respond(`http://127.0.0.1:${port}/api/health`);

console.log(`\nScorePath is ready: ${url}\nKeep this window open. Press Ctrl+C to stop.\n`);
if (!hosted && !process.argv.includes('--no-open')) {
  const [command, args] =
    process.platform === 'win32'
      ? ['cmd', ['/c', 'start', '', url]]
      : [process.platform === 'darwin' ? 'open' : 'xdg-open', [url]];
  spawn(command, args, { stdio: 'ignore' }).on('error', () => {});
}
