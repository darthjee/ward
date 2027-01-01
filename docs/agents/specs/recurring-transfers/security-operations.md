# Security and operations

## Ownership and roles

- A schedule belongs to its source account's owner, and both accounts have that owner. Every
  schedule and occurrence query is owner-scoped through the source account; the owner comes from
  the route, never from a body.
- A foreign or unknown account id in a body gives the uniform `422 ACCOUNT_NOT_FOUND`; a foreign
  schedule id gives the uniform `404`. Neither reveals that the record exists.
- Personal: owner only. Organization: every member reads; `user` creates, edits, pauses, resumes,
  stops and skips; `admin` deletes and unskips. A global admin who is not a member sees nothing.
- A schedule keeps running when the member who created it leaves or loses the role: it belongs to
  the organization. No authorship is stored
  ([#95](https://github.com/darthjee/ward/issues/95)).
- The sweep acts for no user. It takes each owner from the database and passes no role.

## Privacy

- Accounts, amounts, descriptions and notes are financial data. Bodies are never logged.
- The sweep's response and logs hold counts, internal ids and fixed codes only: no names,
  descriptions, amounts or owner ids.
- User text is rendered escaped.

## Secret

| Variable | Rule |
| --- | --- |
| `WARD_TRANSFER_SWEEP_SECRET` | Optional, backend only. Trimmed; blank turns the sweep off (`404`). Shorter than 32 characters fails boot. Must differ from `WARD_REMINDER_SWEEP_SECRET` |

- Boot also fails if the two secrets are equal.
- Add it, empty, to `.env.dev.sample`.
- With the sweep off, schedules can still be managed; nothing is generated. The API does not
  expose whether it is on.

## Caching

- Schedule and occurrence `GET`s are `user-scoped`; writes and the sweep are `never`. No route is
  `public`, and Navi warms nothing.
- Owner-scoped writes invalidate the whole owner prefix, as every bank write.
- The sweep writes ledgers and occurrences, so it must declare `InvalidatesPaths`, returning
  `/bank` if any personal schedule had an occurrence row written (`generated`, `suppressed` or
  `failed`) in this call, plus `/orgs/<id>/bank` for each such organization; an empty list
  otherwise. Never `/` or `/orgs`. The list is bounded by the 100-schedule batch.
- **Interceptor change required.** `CacheInvalidationInterceptor` calls the `InvalidatesPaths`
  builder **before** the handler, when the sweep has written nothing. Add a declaration whose
  paths are resolved **after** the handler succeeds (inside the `tap`), from the owners the
  handler recorded on the request. Existing declarations keep their behaviour. The write-route
  coverage spec accepts the new declaration, and caching.md records it.
- `next_occurrence` depends on today's date, so a cached schedule response may show a past date
  until the next write or sweep clears the prefix. This is accepted.
- The proxy only clears on a `2xx` response that passes through it. So the scheduler calls the
  sweep **through the proxy**, and a per-schedule error must not fail the response. A lost
  response leaves stale reads until the next write of that owner; this is accepted.

## Deployment

- The maintainer provisions an external caller (for example a crontab on the SSH host), as for
  the [bill-reminder scheduler](https://github.com/darthjee/ward/blob/main/docs/agents/deployment.md#bill-reminder-scheduler):
  at least once per UTC day, `POST /bank/transfer-schedules/sweep.json` through the proxy (no `/api` prefix exists),
  with `X-Ward-Sweep-Secret` and no `Origin` or `Sec-Fetch-Site`, a timeout covering a cold
  start, HTTP retries, and further calls while `has_more` is true, up to a fixed number.
- Extra calls are safe. A schedule already swept today is not taken again.
- Missing runs for more than the late window loses those occurrences.
- The scheduler keeps the secret out of the repository and of its output.
- No proxy rule, Navi entry, queue, worker, timer or new dependency is added.

## Performance and memory

- The host has 512 MB. Everything is lazy in `BankModule`; the resident additions are two
  entities, two thin controllers, the guard and its config.
- The sweep holds at most 100 schedule rows and works on one at a time. Memory does not grow with
  history.
- Lists are paged at 50 with account data and period rows read in batched queries, never one per
  row.

## Reference

- [Organizations: roles](https://github.com/darthjee/ward/blob/main/docs/agents/modules/auth/organizations.md#roles)
- [Caching](https://github.com/darthjee/ward/blob/main/docs/agents/architecture/caching.md)
- [Environment variables](https://github.com/darthjee/ward/blob/main/docs/agents/environment-variables.md)
- [Epic #228](https://github.com/darthjee/ward/issues/228)

## Required tests

See [Security and operations](testing.md#security-and-operations).
