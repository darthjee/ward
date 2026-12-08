# Move sendEmailTemplate-only cases and trim the shared spec
Move the `describe('sendEmailTemplate')` block (current L282–345, 5 tests: 4 when enabled, 1 when disabled) verbatim into a new spec with the same `describe('MailService')` wrapper and setup wiring as step 02. It needs `enabledConfig`, `disabledConfig` and `templateParams`.

`mail.service.spec.ts` is left with the `EntryPoint` type, the `entryPoints` table and the shared `describe.each(entryPoints)` block (16 tests, ~150 lines). Remove any imports it no longer uses.

Verify: focused jest run reports 3 suites / 28 tests; every file ≤ 300 lines (`wc -l`); full `yarn coverage`, `yarn lint` and `yarn typecheck` pass with no uncovered lines in `tests/support/`.

## Files to Change
- `backend/src/mail/tests/mail.service.send-email-template.spec.ts` — new; 5 `sendEmailTemplate`-only tests.
- `backend/src/mail/tests/mail.service.spec.ts` — drop the `sendEmailTemplate` block and unused imports.
