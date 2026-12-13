# Rewrite imports and filesystem paths

Repoint every import that reached into `src/mail/` from the old location. Use plain relative
paths with the explicit `.js` suffix. Keep `import type` as `import type`. Imports between test
files (`./support/...`, `./mail.fixtures.js`) stay the same, because the subtree is preserved.

Top-level specs: `'../X.js'` becomes `'../../src/mail/X.js'`.
- `mail.config.spec.ts`: `'../mail.config.js'` → `'../../src/mail/mail.config.js'`
- `mail.method.spec.ts`: `'../mail.method.js'` → `'../../src/mail/mail.method.js'`
- `mail.service.spec.ts`: `'../mail.service.js'` (type import) →
  `'../../src/mail/mail.service.js'`
- `render-template.spec.ts`: `'../render-template.js'` → `'../../src/mail/render-template.js'`;
  `'../template-registry.js'` (type import) → `'../../src/mail/template-registry.js'`
- `template-registry.spec.ts`: `'../template-registry.js'` →
  `'../../src/mail/template-registry.js'`
- `password-recovery.template.spec.ts`: `'../render-template.js'` →
  `'../../src/mail/render-template.js'`; `'../template-registry.js'` →
  `'../../src/mail/template-registry.js'`
- `mail.service.send-email.spec.ts` and `mail.service.send-email-template.spec.ts` only import
  `./support/*`, so nothing changes.

Support files: `'../../X.js'` becomes `'../../../src/mail/X.js'`.
- `support/mail-service-setup.ts`: `'../../mail.config.js'` (type import) →
  `'../../../src/mail/mail.config.js'`; `'../../mail.service.js'` →
  `'../../../src/mail/mail.service.js'`
- `support/mail.fixtures.ts`: `'../../mail.config.js'` (type import) →
  `'../../../src/mail/mail.config.js'`

Filesystem paths:
- `password-recovery.template.spec.ts`: `join(__dirname, '..', 'templates')` →
  `join(__dirname, '..', '..', 'src', 'mail', 'templates')`, so it still loads the real
  production templates from `backend/src/mail/templates`.
- `template-registry.spec.ts`: `join(__dirname, 'fixtures', ...)` stays the same, because
  `fixtures/` moved alongside it.

There are no `jest.mock(...)` calls, dynamic `import()` calls or `import.meta` usages to rewrite.
After editing, grep `backend/tests/mail` for `'\.\./mail\.`, `'\.\./render-template`,
`'\.\./template-registry` and `'\.\./\.\./mail\.`. None should remain.

## Files to Change
- `backend/tests/mail/mail.config.spec.ts` — import path
- `backend/tests/mail/mail.method.spec.ts` — import path
- `backend/tests/mail/mail.service.spec.ts` — type-import path
- `backend/tests/mail/render-template.spec.ts` — two import paths
- `backend/tests/mail/template-registry.spec.ts` — import path
- `backend/tests/mail/password-recovery.template.spec.ts` — two import paths + templates
  `__dirname` path
- `backend/tests/mail/support/mail-service-setup.ts` — two import paths
- `backend/tests/mail/support/mail.fixtures.ts` — type-import path
