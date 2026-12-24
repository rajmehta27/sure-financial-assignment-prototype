# ScorePath

A working prototype that helps people improve their credit score. It reads a credit report, ranks what would help most, and checks the next report to see if it worked.

Built for a full-stack intern assignment. All borrowers and lenders are made up.

![Simulator showing an estimate of 803 to 816](docs/screenshots/what-if.png)

- [Presentation (PPTX)](deck/ScorePath_Credit_Score_Solution.pptx) and [PDF](deck/ScorePath_Credit_Score_Solution.pdf)
- [Design notes and limits](docs/PLAN.md)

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

## Demo path

1. Try the demo, agree, and choose **Asha**.
2. Overview points out a loan that is listed twice.
3. In **What if?**, set cash to ₹40,000, applications to 0, and tick the error. The estimate is 803 to 816.
4. In **My plan**, build the plan and mark the card payment done.
5. Choose **Prepare the letter** and file the dispute. Use a date over 30 days ago to see the compensation counter.
6. Back in **My plan**, simulate the next report and compare the result with the estimate.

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
