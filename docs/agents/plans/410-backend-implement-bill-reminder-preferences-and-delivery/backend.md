# Backend Plan: Backend: implement bill-reminder preferences and delivery

Main plan: [plan.md](plan.md)

## Overview

Add the personal bill-reminder preference API and the protected, bounded delivery sweep to the
Bank module, with a recipient read in Auth and a mail template plus log redaction in Mail. No new
dependency, timer, queue or listener.

## Context

The contract is the [bill-reminders spec](../../specs/bill-reminders/README.md). The spec wins on
technical detail, the issue on scope.

Facts from the code that shape the plan:

- The sweep needs `AuthService` and `MailService`. Importing `AuthModule` and `MailModule` into the
  lazy `BankModule` would drag the whole Auth graph into every bank e2e harness
  (`tests/support/bank/build-bank-test-app.ts`). The sweep therefore gets its own lazy
  `BankReminderSweepModule`; the preference service stays in `BankModule`.
- The bank e2e harness throws on an entity with no in-memory repository, so it must learn both new
  entities in the same step that registers them.
- `src/auth/auth.service.ts` has 286 lines (limit 300), and `src/mail/mail.service.ts` has 269.
- `CalendarService.calendar()` already returns everything the sweep needs, with a personal
  `OwnerContext` excluding organization accounts.

## Steps

1. [Data model and registration](backend/01-data-model.md)
2. [Preference API](backend/02-preference-api.md)
3. [Auth recipient and mail template](backend/03-auth-and-mail.md)
4. [Sweep and delivery](backend/04-sweep-and-delivery.md)
5. [MySQL integration and verification](backend/05-integration-and-verification.md)

## CI Checks

Jobs from `.circleci/config.yml` for `backend/`:

| CI job | Local command |
| --- | --- |
| `backend_tests` | `docker-compose run --rm ward_tests yarn coverage` |
| `backend_integration` | `docker-compose run --rm ward_tests yarn test:integration` |
| `backend_checks` | `docker-compose run --rm ward_tests yarn lint` |
| `backend_build` | `docker-compose run --rm ward_tests yarn build` |
| `backend_typecheck` | `docker-compose run --rm ward_tests yarn typecheck` |

## Notes

### Needed outside `backend/`

- `.env.dev.sample` (infra or architect): add an empty `WARD_REMINDER_SWEEP_SECRET=` with a comment
  (32 characters minimum, unset means reminders are off).
- `docker-compose.yml`: no change. `ward_app` reads `.env` through `env_file`.
- Proxy: no change expected. The `.json` `ends_with` rule in both `proxy/*/rules/backend.php` has no
  method restriction, so the sweep POST is forwarded, and its `X-Skip-Cache` keeps it uncached. The
  `proxy` agent should confirm that `X-Ward-Sweep-Secret` reaches the backend (one dev call through
  `ward_proxy`). The 90 s proxy timeout covers the 60 s budget plus one slow send.
- Navi: no warm-up entry.
- Deployment (maintainer): set the secret and `FRONTEND_BASE_URL` on Render and provision the
  external daily scheduler.
- `docs/agents/`: `environment-variables.md`, `deployment.md` (scheduler setup),
  `backend/routes/bank.md`, `modules/bank/bills.md`, `modules/mail.md`, `modules/auth.md`, and the
  public-route list in `architecture/security.md` if it has one.

### Spec against code

- **Organization `404` and body validation.** The spec wants every organization caller to get the
  uniform `404`, but `@StrictBody()` is a pipe that runs before the handler, so an invalid PATCH
  body under `/orgs/:orgId` would answer `400`. Fix with a controller guard (step 2).
- **"The body is ignored" on the sweep.** Express parses JSON before any guard, so a malformed JSON
  body answers `400` even without the secret. Accept and record it; changing the body parser is not
  worth it.
- **PATCH during a sweep.** PATCH resets `last_swept_at`, but a sweep already handling that owner
  would mark it again. Step 4 makes the mark conditional on the preference being unchanged.
