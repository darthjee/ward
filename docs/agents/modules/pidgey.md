# Module — Pidgey

A second outbound-email method for the [Mail module](mail.md). `backend/src/pidgey/` registers an
`EmailMethod` named `pidgey` with `MailService` (in `PidgeyModule`'s `onModuleInit`), which
delivers mail through the Pidgey HTTP service instead of SMTP. **Always-on**, with no routes and
no entities; it exports nothing, and `mail/` never imports it.

Select it with `WARD_EMAIL_METHOD=pidgey`, or for a single call with `SendEmailParams.method`.
`native` stays the default. Rolling back is only an environment change: set
`WARD_EMAIL_METHOD=native` (with email enabled, the SMTP variables must then be set).

## Configuration

The `WARD_PIDGEY_*` variables (see [`environment-variables.md`](../environment-variables.md)) are
resolved once at boot by `pidgey.config.ts`, and read only when email is enabled and the method is
`pidgey`. An invalid value fails boot, naming every offending variable (never the values).

## Sending

`to`, `subject`, `text`, `html` (when present) and `integration` (when configured) are passed to
`pidgey-client`. `from` is dropped: the sender is decided by Pidgey. A successful send resolves
without a message id. When no client was built (email disabled or another method configured),
`deliver` throws `mail: pidgey method is not configured`.

## Failures and security

- A failing send is re-thrown as a fresh, redacted `Error`:
  `mail: pidgey send failed: <code> (status <statusCode>, possiblySent <bool>)`. No server
  message, body, `cause` or token is carried over.
- HTTPS only; the client keeps its safe defaults (no insecure HTTP, no ambiguous retries).
- A failure with `possiblySent true` is still a failure, so a retry by the user may send the email
  twice.
- The timeout applies to each attempt. With the defaults the worst case is about 20 seconds, which
  matters for the synchronous admin recovery email.

## Dependency

`pidgey-client` is pinned to exactly `0.4.0` and imported only under `backend/src/pidgey/`. It is
ESM-only (Node.js 22.12 or later), so `backend/jest.config.mjs` carries a transform exception for
it.
