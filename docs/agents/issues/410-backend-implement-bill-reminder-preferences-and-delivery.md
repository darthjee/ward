# Backend: implement bill-reminder preferences and delivery

## Context

Part of [Epic #99: Bill reminders / notifications](https://github.com/darthjee/ward/issues/99).
Ward derives Bill occurrences per request and has always-on Mail and Auth services, but no
reminder preference, delivery state or protected sweep.

The implementation contract is [`docs/agents/specs/bill-reminders/`](../specs/bill-reminders/README.md),
accepted in #409 (closed). This issue implements that contract and must not choose a different
opt-in, recipient, date, schedule or delivery policy. Where this issue and the spec differ on
detail, the spec wins. #411 (frontend) depends on this issue; #412 folds the lasting decisions.

## What needs to be done

### Backend (Bank module)

- Entities and one migration for `bank_reminder_preferences` (with the `last_swept_at` sweep
  cursor) and `bank_reminder_deliveries`, as in [model.md](../specs/bill-reminders/model.md). No
  physical FK or join to Auth or provider-bill tables, no backfill. Register them in both
  `BankRoutesModule` and the lazy `BankModule`.
- `GET` and `PATCH <base>/reminders.json`, as in [api-ui.md](../specs/bill-reminders/api-ui.md):
  personal only (organizations get the uniform `404`), disabled and lead `3` by default, lead
  `3`/`7`/`14`, strict body validation. GET is `user-scoped`, PATCH `never`.
- Eligibility from the existing Calendar logic, judged on the nominal date:
  `today <= nominal_date <= today + lead_days` (UTC), status `open`, no `sent` delivery for the
  occurrence identity, no catch-up.
- `POST /bank/reminders/sweep.json`, secret-protected, bounded (100 owners, 500 attempts, 60
  seconds), with atomic delivery claims, a 30-minute lease and at most 3 attempts, as in
  [delivery.md](../specs/bill-reminders/delivery.md). No in-process timer, queue or listener.

### Backend (Auth and Mail)

- An exported `AuthService` read returning the personal recipient email of an approved user.
- A `bill-reminder` mail template (`subject.txt`, `body.txt`) and an optional `redactRecipient`
  parameter on `MailService.sendEmailTemplate`.

### Configuration and docs

- `WARD_REMINDER_SWEEP_SECRET` in the environment documentation and `.env.dev.sample`, sent as
  `X-Ward-Sweep-Secret`; document the external scheduler setup
  ([security-operations.md](../specs/bill-reminders/security-operations.md)).
- Bank, Auth and Mail route and module docs updated enough for #411 and #412.

### Out of scope

Frontend UI (#411), permanent documentation folding (#412), organization recipients, SMS or push,
automatic payment, per-bill preferences, card statement reminders (#91), catch-up or backfill.

## Acceptance criteria

- [ ] The implementation matches every part of the bill-reminders spec.
- [ ] Entities and migration compile and migrate with no backfill.
- [ ] Preference GET/PATCH strict behaviour and the organization `404` pass unit and e2e coverage.
- [ ] The recipient comes from an exported Auth service, never from Auth tables read by Bank.
- [ ] Mail delivery uses `sendEmailTemplate` with the `bill-reminder` template.
- [ ] The sweep is secret-protected, bounded and cache/owner-safe.
- [ ] Delivery state prevents rerun and concurrency duplicates; at most 3 attempts.
- [ ] Paid, skipped, archived, hidden and card occurrences never deliver.
- [ ] Weekend effective dates do not alter nominal eligibility.
- [ ] Tests pass in Docker Compose; lint, type check and build stay green, with no new dependency.
