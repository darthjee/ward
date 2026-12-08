# Move sendEmail-only cases to their own spec
Move the `describe('sendEmail')` block (current L203–280, 7 tests: enabled/succeeds ×2, delivery rejects, recipient rejected, blank `to` `it.each` ×2, header newline) verbatim into a new spec. Wrap it in `describe('MailService', ...)` with the same `let` declarations, `beforeEach(() => { ({ deliver, logger, makeService } = setupMailService()); })` and `afterEach(() => { jest.restoreAllMocks(); })`. It needs `enabledConfig` and `validParams` from the fixtures, and uses `logger.error.mock.calls`.

Remove the block from `mail.service.spec.ts`.

## Files to Change
- `backend/src/mail/tests/mail.service.send-email.spec.ts` — new; 7 `sendEmail`-only tests.
- `backend/src/mail/tests/mail.service.spec.ts` — drop the `sendEmail` block.
