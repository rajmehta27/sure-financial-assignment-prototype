# ScorePath design notes

## How it works

1. **Consent.** The user sees what is read, why and for how long. Withdrawing deletes the reports at once.
2. **Report.** The `BureauProvider` interface supplies it. Today that is a synthetic source.
3. **Diagnosis.** Five factor scores, plus rules that flag likely errors.
4. **Estimate.** Each change is run through three published weight sets. The lowest and highest results form the range.
5. **Plan.** Overdue payments come first. Other steps are ranked by estimated gain, then by lower cash.
6. **Dispute.** A letter is drafted and the 21-day and 30-day dates are tracked.
7. **Check.** The next report is compared with the estimate, and a miss is shown as plainly as a hit.

## Main decisions

| Decision | Reason |
|---|---|
| Rules, not machine learning | There is no outcome data to train on. Rules can be tested and explained |
| A range, not one number | CIBIL's formula is not public, and published guides disagree |
| Engine with no I/O | Every rule is testable, and tests hold it to the numbers in the deck |
| Plain SQL with `pg` | One small schema. No ORM to install or generate |
| PostgreSQL only, no Redis | The only background job is an hourly purge |
| Embedded PostgreSQL (PGlite) for local demos | Runs with only Node installed, on the same SQL |
| One API service | One developer and one deployment, with clear modules |

## Security

- Email is encrypted with AES-256-GCM and looked up by HMAC. Passwords use Argon2id.
- Only a hash of each session token is stored. Cookies are httpOnly and SameSite.
- Every query filters by owner. A test tries each route as another user.
- Sign-in attempts are limited per account. Other requests are limited per address.
- The audit log is append-only, enforced by a database trigger.

## Known limits

- Estimates are not CIBIL scores. The utilisation curve, late-mark decay and enquiry penalty are assumptions that need calibrating on real outcomes.
- The simulated next report uses the same model plus noise. It shows the feature working, not that estimates are accurate.
- Real reports need a licensed bureau partner and legal review.
- There are no payment reminders, password reset or email verification yet.
- Behind a public host, make sure the proxy sets `X-Forwarded-For` itself, because the API trusts it when `TRUST_PROXY=true`.
- Regulatory points in the deck came from search extracts of legal and tax publishers. Check them against the RBI text before quoting.

## Next

1. Test with a screen reader and with real users.
2. Agree bureau access, then calibrate on consented before-and-after reports.
