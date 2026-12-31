# Bill reminders: security and operations

Part of [the bill-reminders spec](README.md).

## Ownership and security

- Bank owns both tables. There is no SQL join or physical FK to Auth or provider-bill tables, and
  no owner column is added to them.
- Auth and Mail are reached by direct DI of their exported services.
- Only the personal owner is reminded. Organizations have no preference, no rows and no recipient.
- The preference routes take the owner from the JWT only, and keep the CSRF guard.
- Bank's logs may hold user, source and delivery ids, status and fixed error codes. Never a
  recipient email, message body, SMTP or Pidgey credential, the sweep secret, bill names or notes,
  account numbers or tax ids. Sends use `redactRecipient`.
- The sweep response holds counts only.
- Limits: 100 owners, 500 attempts and 60 seconds per call, sequential sends, bounded pages. No new
  dependency and no meaningful idle memory on the 512 MB instance.
- Caching: GET `user-scoped`, PATCH `never`, sweep `never` with no cache invalidation. No public
  route and no Navi warm-up entry.

## Trigger and deployment

- Secret: `WARD_REMINDER_SWEEP_SECRET`, sent in the `X-Ward-Sweep-Secret` header, compared in
  constant time.
- The route is `@Public()` (no JWT) behind its own guard. A missing or wrong header, or an unset
  secret, answers the uniform `404` and does no work.
- Unset secret means reminders are off. A set secret shorter than 32 characters, or a set secret
  with a blank `FRONTEND_BASE_URL`, fails boot.
- The scheduler is maintainer-provisioned and outside the backend process (for example a crontab on
  the SSH host). It sends the POST once per UTC day, without `Origin` or `Sec-Fetch-Site` headers,
  with a timeout long enough for a Render cold start, retries an HTTP failure and calls again while
  `has_more` is true, up to a fixed number of calls. It keeps the secret out of its command output
  and of the repository.
- #410 adds the variable to the environment documentation and `.env.dev.sample`, and documents the
  scheduler setup.

## Reference

- [Caching](https://github.com/darthjee/ward/blob/main/docs/agents/architecture/caching.md)
- [Environment variables](https://github.com/darthjee/ward/blob/main/docs/agents/environment-variables.md)
- [Deployment](https://github.com/darthjee/ward/blob/main/docs/agents/deployment.md)
- [origin.guard.ts](https://github.com/darthjee/ward/blob/main/backend/src/core/auth/origin.guard.ts)

## Required tests

- Missing, wrong and unset secret: `404`, and the lazy module is not loaded.
- Boot failures for a short secret and a blank base URL.
- No cross-owner send; no recipient or bill data in the response or in Bank's logs.
- Cache headers of the three routes.
