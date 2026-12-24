# ScorePath

A working prototype that helps people improve their credit score. It reads a credit report, ranks what would help most, and checks the next report to see if it worked.

Built for a full-stack intern assignment. All borrowers and lenders are made up.

**[Try the live demo](https://scorepath-demo.onrender.com)**. It sleeps when idle, so the first load can take about a minute.

![Simulator showing an estimate of 803 to 816](docs/screenshots/what-if.png)

- [Presentation (PPTX)](deck/ScorePath_Credit_Score_Solution.pptx) and [PDF](deck/ScorePath_Credit_Score_Solution.pdf)
- [Design notes and limits](docs/PLAN.md)

## Show it in one step

Install [Node.js 22 or later](https://nodejs.org), then double-click `start-demo.bat` (Windows) or `start-demo.command` (Mac). On Linux, run:

```bash
./start-demo.command
```

No database or Docker needed. The data lives in memory and is gone when you close the window. See [how to show it](docs/DEMO.md).

## Put it online for free

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/rajmehta27/sure-financial-assignment-prototype/tree/main)

Sign in with GitHub and approve. `render.yaml` sets up the app and its database. Free services sleep when idle, so open the link a few minutes before you share it.

## Run it with Docker

```bash
echo "APP_KEY=$(openssl rand -hex 32)" > .env
```

```bash
docker compose up --build
```

Open http://localhost:3000 and choose **Try the demo**.

## Run it without Docker

You need Node 22, pnpm 10 and PostgreSQL 14 or later.

```bash
pnpm install
```

```bash
cp .env.example .env
```

Set `DATABASE_URL` and `APP_KEY` in `.env`, then:

```bash
set -a; source .env; set +a; pnpm dev
```

The API creates its own tables when it starts.

## Test it

```bash
pnpm typecheck && TEST_DATABASE_URL=postgres://localhost/scorepath_test pnpm test
```

The API tests **erase** the database in `TEST_DATABASE_URL`, so use an empty one. With the app running and `RATE_LIMIT=5000` set for the API:

```bash
pnpm e2e
```

## Where things are

| Folder | What it holds |
|---|---|
| `packages/engine` | Scoring, planning, dates, disputes. Pure functions, no I/O |
| `packages/schemas` | Request validation and response types shared by both apps |
| `apps/api` | Fastify API, SQL migrations, integration tests |
| `apps/web` | Next.js interface and browser tests |
| `deck` | Presentation source and exports |
