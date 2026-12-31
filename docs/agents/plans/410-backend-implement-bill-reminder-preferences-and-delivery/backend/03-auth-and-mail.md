# Auth recipient and mail template

Relies on [delivery.md](../../../specs/bill-reminders/delivery.md): Mail template and delivery
outcomes.

- `AuthService.findReminderRecipient(userId): Promise<{ email: string } | null>`: `null` for a
  missing user, a status other than `UserStatus.APPROVED`, or an empty email. `AuthService` is
  already exported by `AuthModule`. To stay under 300 lines, first move the availability checks
  (`#assertAvailable`, `#assertFieldAvailable`) into a helper file, with no behaviour change.
- `redactRecipient?: boolean` on `SendEmailTemplateParams`. When true, leave `to` out of all three
  log lines (the disabled "skipping" line, the "sending" line and the error line) and `reason` out of
  the error line. `NativeEmailMethod` puts rejected addresses in its error message, so `reason` must
  go. Thrown errors and results are unchanged.
- Template `bill-reminder`: `subject.txt` is `Ward: a bill is due soon`; `body.txt` uses `billName`,
  `providerName`, `nominalDate`, `amount`, `currency`, `calendarUrl`. No `body.html`. `nest-cli.json`
  already copies the templates.

## Files to Change

- `backend/src/auth/auth.service.ts` and a new helper such as `backend/src/auth/field-availability.ts`.
- `backend/src/mail/mail.service.ts`: thread the flag through `sendEmailTemplate`,
  `#resolveSendPlan` and `#send`, without exposing it on `sendEmail`.
- `backend/src/mail/templates/bill-reminder/subject.txt`, `body.txt` (new): follow
  `templates/password-recovery/`.
- `backend/tests/auth/` (recipient cases), `backend/tests/mail/mail.service/` (redaction on and
  off), `backend/tests/mail/bill-reminder.template.spec.ts` (new, follow
  `password-recovery.template.spec.ts`; check `template-registry.spec.ts`).
