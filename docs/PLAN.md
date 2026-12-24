# ScorePath: prototype plan of action

ScorePath (working title) helps a borrower improve their credit score. It ranks what to do next, times it to the bureau reporting dates, and checks the result against the next report. Nothing in this plan is built yet except the reference model in `deck/model.js`.

## How the prototype will work

1. **Sign in and consent.** The user sees what data is used, why, and for how long, and can withdraw at any time.
2. **Load a report.** The user picks a synthetic borrower. No real bureau data is used.
3. **See the diagnosis.** Five factor scores, each with a plain-language reason, plus likely errors.
4. **Try choices.** Sliders for cash, new applications and disputes return an estimated range.
5. **Accept a plan.** Actions are ranked by estimated gain, cash and time, with dates before the 9th, 16th, 23rd or month end.
6. **Dispute an error.** The app drafts a letter and tracks day 21 and day 30.
7. **Load the next report.** The app compares the estimate with the actual change and re-ranks.

## Stack

| Layer | Choice | Reason |
|---|---|---|
| Web | Next.js, TypeScript, Tailwind | Fast, accessible UI with shared types |
| API | Fastify, Zod, OpenAPI | Validated routes with generated docs |
| Engine | Pure TypeScript package | No I/O, so every rule is easy to test |
| Data | PostgreSQL, Prisma | Relational data with migrations |
| Jobs | Redis, BullMQ | Reminders, dispute deadlines, data purge |
| Quality | Vitest, fast-check, Playwright, axe | Unit, property, end-to-end, accessibility |
| Delivery | Docker Compose, GitHub Actions | Same setup locally and in CI |

## Repository layout

```
apps/web          Next.js interface
apps/api          Fastify API and background jobs
packages/engine   factors, estimates, allocator, scheduler, error rules
packages/schemas  shared Zod schemas
packages/db       Prisma schema, migrations, synthetic data
deck/             presentation source and exports
docs/             plan and design notes
```

## Phases

| Phase | Build | Done when |
|---|---|---|
| 1. Foundation | Monorepo, schema, sign-in, consent, synthetic reports | A user can sign in and load a sample report |
| 2. Engine | Factors, three weight sets, allocator, date scheduler | Tests reproduce every number in the deck |
| 3. Core journey | Overview, simulator, ranked plan | A new user reaches a dated plan unaided |
| 4. Disputes and proof | Error rules, letters, 30-day clock, outcome view | A second report updates the outcome |
| 5. Hardening | Security review, accessibility, end-to-end tests, deployment | All checks pass and a public demo is live |

## Known limits

- The CIBIL formula is not public. Estimates use three published weight sets and show the spread.
- The utilisation curve, late-mark decay and enquiry penalty are our assumptions and need calibration.
- Real bureau access needs a licensed partner or agreement. The prototype hides this behind a `BureauProvider` interface.
- Regulatory points in the deck came from search extracts of legal and tax publishers, not from the RBI text. Check them before quoting.
