# Extract mail fixtures and service setup
Create `backend/src/mail/tests/support/` with two files so the specs split in the next steps can share data and setup.

**`mail.fixtures.ts`** — move `enabledConfig`, `disabledConfig`, `validParams`, `templates` and `templateParams` (current L5–46 of `mail.service.spec.ts`) verbatim, exported. Import `type { MailConfig }` from `../../mail.config.js`. Header comment: `// Shared by the MailService unit specs (mail.service, mail.service.send-email, mail.service.send-email-template).`

**`mail-service-setup.ts`** — export `setupMailService()` (JSDoc with description and `@returns`), modeled on `backend/src/auth/tests/support/password-reset-service-setup.ts`. Each call builds fresh doubles and returns `{ deliver, methods, logger, makeService }`:

- `deliver: jest.Mock`
- `methods = { native: { deliver } }`
- `logger = { debug, info, warn, error }` (all `jest.fn()`)
- `makeService(config: MailConfig, methodsArg: unknown = methods): MailService` → `new MailService(config, methodsArg as never, templates as never, logger as never)` (drop the unused `templatesArg` parameter).

Switch `mail.service.spec.ts` to import from these files and destructure the bag in its `beforeEach` (`({ deliver, logger, makeService } = setupMailService());`), so the suite still passes 28 tests before any split.

## Files to Change
- `backend/src/mail/tests/support/mail.fixtures.ts` — new; static configs, params and templates.
- `backend/src/mail/tests/support/mail-service-setup.ts` — new; `setupMailService()` builder.
- `backend/src/mail/tests/mail.service.spec.ts` — remove the moved data and closure setup; import from support.
