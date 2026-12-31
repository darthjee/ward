# Sweep and delivery

Relies on [delivery.md](../../../specs/bill-reminders/delivery.md) (all),
[model.md](../../../specs/bill-reminders/model.md) (Eligibility) and
[security-operations.md](../../../specs/bill-reminders/security-operations.md) (all).

- Boot config (resident): `WARD_REMINDER_SWEEP_SECRET` and `FRONTEND_BASE_URL`, frozen. Blank secret
  means off; a set secret under 32 characters, or with a blank base URL, fails boot.
- Guard: constant-time comparison of `X-Ward-Sweep-Secret` (`timingSafeEqual` over SHA-256 digests);
  any failure throws the uniform `404` before the handler, so nothing lazy loads.
- Controller: `@Controller('bank/reminders')`, `@Public()`, `POST sweep.json`, `@HttpCode(200)`,
  `@CachePolicy(CacheClass.Never)`, `@NoCacheInvalidation()`, no `@Body()`. `OriginGuard` already
  lets a request without `Origin` and `Sec-Fetch-Site` through.
- Lazy `BankReminderSweepModule` imports `BankModule` (`CalendarService`), `AuthModule`,
  `MailModule` and `forFeature` for the two reminder entities. A resident loader follows
  `BankModuleLoader` (dynamic `import()`).
- Eligibility (pure function): call `CalendarService.calendar({ kind: 'user', userId }, { from:
  today, to: today + lead_days + 2 })`, keep kinds `debt`, `provider_bill`, `bill`, status `open`,
  and `today <= nominal_date <= today + lead_days`. Identity: `source_account.id`,
  `source_bill?.id ?? 0`, `nominal_date`.
- Claim service: one short transaction per send, preference locked with `pessimistic_write`,
  re-check `enabled` and window, look up by identity (no `lead_days`), apply the claim table. Treat
  `ER_DUP_ENTRY` as a skip. Commit before sending. Finish with a conditional update on `status =
  'sending'` and the same `attempt_count`.
- Sweep service: return early when `MAIL_CONFIG.enabled` is false. Re-read the first page of unswept
  enabled preferences (nulls first is MySQL's ascending default), up to 100 owners. Stop new
  attempts at 500 or 60 s (injected clock) and leave the cut-off owner unmarked. A per-owner error
  logs ids and a fixed code only (never `err.message`) and marks the owner. Mark conditionally on
  `id`, `enabled` and `lead_days` as read. `has_more` comes from a count of unswept rows.
- Send: `sendEmailTemplate` with `redactRecipient: true`; `null` recipient gives
  `recipient_unavailable`, a rejection or throw gives `mail_failed`. `amount` is
  `expected_amount ?? 'not set'`; `billName` is `source_bill?.description ?? source_account.name`;
  `calendarUrl` strips a trailing slash from the base URL.

## Files to Change

All new files go in `backend/src/bank/reminders/` (keep each under 300 lines):

- `reminder.config.ts` (follow `bank.config.ts`; provide it from `backend/src/bank/bank-config.module.ts`).
- `reminder-sweep.guard.ts`, `reminder-sweep.controller.ts`, `reminder-sweep.loader.ts`,
  `reminder-sweep.module.ts`.
- `reminder-eligibility.ts`, `reminder-delivery-claim.service.ts`, `reminder-sweep.service.ts`.
- `backend/src/bank/bank-routes.module.ts`: controller, guard and loader.
- `backend/tests/support/core/route-discovery.ts`: add `ReminderSweepController`.
- `backend/tests/bank/reminders/`: config, guard, eligibility, claim table, sweep limits and
  template-variable specs, plus an e2e spec (missing, wrong and unset secret without loading the
  lazy modules; outcomes; owner isolation; nothing personal in the response or logs). In the e2e
  harness, replace `auth.module.js` and `mail.module.js` with fake modules through `jest.mock`.
- One app-context spec proving the lazy module reuses the booted `AuthModule` and `MailModule`.
