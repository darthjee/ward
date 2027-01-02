# Module — Mail

Ward's general-purpose transactional-email sender. **Always-on** — imported directly into
`AppModule` (see `docs/agents/architecture/modular-pattern.md`'s classification), not
lazy-loaded. It has **no HTTP surface** (no controller, routes, DTOs, entities, or migrations);
other modules and event listeners consume it through the exported `MailService`, injected via
direct DI. First consumer: the password-recovery email, an
`@OnEvent('password-recovery.requested')` listener in the **Auth** module
(`backend/src/auth/password-recovery/events/password-recovery-requested.listener.ts`) that calls
`MailService.sendEmailTemplate` with the `password-recovery` template.

## Configuration

All of this module's configuration comes from the `WARD_EMAIL_*` env vars (see
[`environment-variables.md`](../environment-variables.md)), read **once at boot** by
`mail.config.ts`'s `buildMailConfig` — no class reads `process.env`. `mail.module.ts` is the only
file that imports `nodemailer`; it turns the resolved config into a `nodemailer.Transporter`
(or `null`) and, from that, builds the `EmailMethod` registry (see **Send methods** below)
injected into `MailService` alongside the frozen `MailConfig`.

Boot states (the SMTP variables apply to the `native` method only):

- **Disabled** — `WARD_EMAILS_ENABLED` is anything other than `'true'` (the default). No
  transporter is created; `MailService.sendEmail` logs and skips. `WARD_EMAIL_METHOD` is still
  resolved and validated on this path (see **Send methods**).
- **Enabled, `native`** — `WARD_EMAILS_ENABLED='true'` with a valid `WARD_EMAIL_HOST` and
  `WARD_EMAIL_FROM`. The transporter is built: `465` ⇒ implicit TLS (`secure`), other ports ⇒
  STARTTLS forced when `WARD_EMAIL_USE_TLS` (default `true`); `auth` is sent only when both
  `WARD_EMAIL_USER` and `WARD_EMAIL_PASSWORD` are set; connection/greeting/socket timeouts
  are bounded by `WARD_EMAIL_TIMEOUT_MS` (default `10000`). When SMTP credentials are
  configured, `WARD_EMAIL_USE_TLS=false` is ignored on non-465 ports — STARTTLS stays
  required so the credentials are never offered over a plaintext fallback.
- **Enabled, another method** — the SMTP variables are not read and no transporter is created;
  that method owns its configuration (see [`pidgey.md`](pidgey.md)).
- **Enabled but misconfigured** — enabled with a missing/invalid required var, or an unknown
  `WARD_EMAIL_METHOD`. `buildMailConfig` throws at boot, naming every offending var.

## API

`MailService.sendEmail(params: SendEmailParams): Promise<SendEmailResult>`

- `SendEmailParams` — `{ to, subject, body, html?, from?, method? }`. `from` defaults to
  `WARD_EMAIL_FROM`; `method` defaults to `WARD_EMAIL_METHOD` (see **Send methods**).
- `SendEmailResult` — `{ status: 'sent', method, messageId }` or `{ status: 'skipped', method }`.
  `method` always names whichever `EmailMethod` was resolved, on both outcomes.
- When email is **disabled**, `sendEmail` never throws for that reason — it returns
  `{ status: 'skipped', method }` without touching a method/transport. An unknown `method` still
  throws even when disabled (see **Send methods**).
- When email is **enabled**, a send that the resolved method rejects (or that throws) **rejects**
  the promise. Best-effort swallowing is the caller's decision, not the module's.
- Guards: an empty `to` rejects with `mail: 'to' is required`; a `\r`/`\n` in `to`, `subject`, or
  the effective `from` rejects with `mail: header field contains a newline` (header-injection
  protection).

`MailService.sendEmailTemplate(params: SendEmailTemplateParams): Promise<SendEmailResult>`

- `SendEmailTemplateParams` — `{ to, template, variables, from?, method? }`. `from` / `method`
  behave exactly as in `SendEmailParams`; `template` names a directory under
  `backend/src/mail/templates/` and `variables` are interpolated into its `{{placeholder}}`
  slots (see **Templates** below).
- `redactRecipient` (optional) leaves the recipient and the transport's error reason out of the
  log lines. The bill-reminder sweep sets it; send semantics do not change.
- Shares `sendEmail`'s send path: same method resolution, the same header guards (applied to the
  **rendered** subject), the same failure logging, and the same `SendEmailResult`.
- When email is **disabled** it returns `{ status: 'skipped', method }` **without rendering the
  template** — so an unknown template or a missing variable only rejects when mail is
  **enabled**. An unknown `method` still throws disabled or not.

## Send methods

Delivery is abstracted behind the `EmailMethod` interface (`mail.method.ts`): one async
`deliver({ from, to, subject, text, html })` resolving to `{ messageId? }` or rejecting.
`mail.module.ts` builds a registry — a plain object keyed by method name — from the boot-time
transporter, and injects it into `MailService` as `MAIL_METHODS`. Other modules add methods with
`MailService.registerMethod(name, method)` from their `onModuleInit`; registering a name twice
throws. On application bootstrap, `MailService` fails boot when the configured method is not
registered. The module also exports the frozen config (`MAIL_CONFIG`) for such modules.

- **`native`** (`NativeEmailMethod`) — the default. Delivers through the
  injected nodemailer `Transporter`; a `sendMail` result with an empty `accepted` and a non-empty
  `rejected` throws `mail: recipient rejected: <addrs>`. Without a transporter (email disabled or
  another method configured), `deliver` throws `mail: native method is not configured`.
- **`pidgey`** — delivers through the Pidgey HTTP service; registered by the
  [Pidgey module](pidgey.md).
- **`WARD_EMAIL_METHOD`** selects the default method (`native` when unset/blank); `mail.config.ts`
  validates it against the same known-method-names list the registry is built from
  (`MAIL_METHOD_NAMES` in `mail.tokens.ts`), so the two can't drift. An unknown configured value
  throws at boot, alongside any other missing/invalid var.
- `SendEmailParams.method` overrides the configured default for one call. `MailService.sendEmail`
  resolves `method = params.method ?? config.method` and validates it against the registry
  **before** the disabled short-circuit and before any transport work — an unknown method always
  throws `mail: unknown method: <name>`, disabled or not.

## Templates

- **Location** — `backend/src/mail/templates/<name>/`: `subject.txt` (required), `body.txt`
  (required), `body.html` (optional).
- **Discovery** — a boot-time directory scan (`template-registry.ts`'s `buildTemplateRegistry`)
  reads each `<name>/` into a frozen raw (pre-interpolation) record, provided as `MAIL_TEMPLATES`
  from `mail.module.ts`. The module resolves the templates directory relative to its own compiled
  location (`import.meta.url`), and `nest-cli.json`'s `compilerOptions.assets` copies
  `mail/templates/**` into `dist/` so the scan works under `node dist/main.js` too.
- **Boot behaviour** — a template directory missing `subject.txt` or `body.txt` **fails boot**,
  naming the missing file. An empty or absent `templates/` directory is **not** an error (empty
  registry). `password-recovery` is the first shipped template (see **Shipped templates**
  below). The subject's single trailing newline is stripped so it never trips the
  header-injection guard.
- **Shipped templates**
  - `password-recovery` — subject `Reset your Ward password`; the only variable is
    `{{resetUrl}}` (on its own line so mail clients linkify it); no `body.html`. Consumed by
    `auth/password-recovery/events/password-recovery-requested.listener.ts` (best-effort, on
    `password-recovery.requested`) and `Auth`'s `AdminService.sendRecoveryEmail` (synchronous),
    both via `sendEmailTemplate`.
  - `bill-reminder` — subject `Ward: a bill is due soon`; variables `billName`, `providerName`,
    `nominalDate`, `amount`, `currency`, `calendarUrl`; no `body.html`. Consumed by the Bank
    reminder sweep ([Bills → Reminders](bank/bills.md#reminders)).
- **Rendering** — `renderTemplate(registry, name, variables)` (pure, `render-template.ts`) →
  `{ subject, text, html? }`. `{{variable}}` placeholders (whitespace inside the braces
  tolerated) are interpolated; a placeholder with no matching key **throws**, naming the template
  and key; extra keys are ignored. Substituted values are HTML-escaped (`& < > " '`) in
  `body.html` **only**, and inserted verbatim in `subject.txt` / `body.txt`. `html` is present in
  the result only when the template defines a `body.html`. The template owns the subject.

## Bill-reminder delivery

Bank's [reminder sweep](bank/bills.md#sweep) sends its email channel directly through
`MailService.sendEmailTemplate` with the `bill-reminder` template: `subject.txt` and `body.txt`,
English only. The subject is fixed text and holds no variable.

| Variable | Value |
|---|---|
| `billName` | Provider bill description; for a debt, the account name |
| `providerName` | Source account name (the provider, or the debt account) |
| `nominalDate` | `YYYY-MM-DD` |
| `amount` | The expected amount as a decimal string, or `not set` |
| `currency` | The source account's currency |
| `calendarUrl` | `<FRONTEND_BASE_URL>/#/bank/calendar` |

The mail never includes notes, a provider tax id or an account number. The recipient is the
user's current email, read at sweep time; there is none for a missing user, a user that is not
approved or an empty email. The sweep sets `redactRecipient`.

Mail's own configuration decides whether any email is sent. It does not stop the sweep: the
in-app channel never calls Mail.

| Outcome | Delivery |
|---|---|
| Mail disabled | Nothing recorded, no attempt. The sweep still serves the [in-app channel](bank/bills.md#sweep) |
| `{ status: 'sent' }` | `sent` |
| No recipient | `failed`, `recipient_unavailable` |
| Rejected or thrown | `failed`, `mail_failed` |

> Folded from spec `docs/agents/specs/bill-reminders/README.md` by #412.

> Folded from spec `docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md` by #452.

## Logging

- Boot: one `log` line stating `enabled` (with the method, plus the SMTP host for `native`) or
  `disabled` — never the whole config
  object, which holds the SMTP password.
- Per call, when disabled: one `debug` line with the recipient, resolved `method`, and either the
  `subject` (`sendEmail`) or the `template` name (`sendEmailTemplate`, which skips before
  rendering).
- On send failure: one `error` line with the recipient, subject, and resolved `method`. Message
  `body`/`html` and credentials are never logged.
- With `redactRecipient`, the lines above omit the recipient and the failure reason.

## Testing

The specs live in `backend/tests/mail/`. The three `mail.service*` specs live in
`backend/tests/mail/mail.service/` (see the
[contributing rule](../contributing.md#backend-backend)) and still share
`backend/tests/support/mail/` (service setup + fixtures) and `new MailService(config,
fakeMethods, fakeTemplates, logger)`.

- `backend/tests/mail/mail.config.spec.ts` — unit specs for `buildMailConfig`: disabled/enabled
  resolution, required-var validation (including `WARD_EMAIL_METHOD`), and the
  port/TLS/auth/timeout mapping, with a fake `ConfigService`.
- `backend/tests/mail/mail.method.spec.ts` — unit specs for `NativeEmailMethod.deliver`: the
  `sendMail` call shape, the resolved `messageId`, and the recipient-rejection throw.
- `backend/tests/mail/mail.service/mail.service.spec.ts` — behaviour common to `sendEmail` and
  `sendEmailTemplate`: per-call `method` and `from` overrides, the debug log before sending, the
  disabled skip path, the unknown-method throw (both enabled and disabled), and non-leaking
  failure logs.
- `backend/tests/mail/mail.service/mail.service.send-email.spec.ts` — `sendEmail` specifics: the
  delivered message fields, `from` fallback, delivery and recipient rejection, and the
  `to`/header-injection guards.
- `backend/tests/mail/mail.service/mail.service.send-email-template.spec.ts` — `sendEmailTemplate`
  specifics: render + delegate, unknown template, missing variable, the header-injection guard
  on the rendered subject, and disabled-skips-before-rendering.
- `backend/tests/mail/render-template.spec.ts` — unit specs for `renderTemplate` against a
  synthetic in-memory registry: verbatim vs. HTML-escaped substitution, spaced placeholders,
  missing variable / unknown template throws, ignored extra keys, and the absent-`html` branch.
- `backend/tests/mail/password-recovery.template.spec.ts` — unit specs that render the real
  on-disk `password-recovery` template (via `buildTemplateRegistry` + `renderTemplate`) from
  `{ resetUrl }`: registry key present, static subject, the URL on its own line, the two
  reassurance sentences present, no `html`, and the missing-`resetUrl` throw.
- `backend/tests/mail/template-registry.spec.ts` — unit specs for `buildTemplateRegistry` over
  the `backend/tests/mail/fixtures/` template tree: keying, trailing-newline strip, verbatim
  bodies, the optional-`html` branch, frozen output, the missing-`body.txt` throw, and the
  empty/absent-directory branches.
