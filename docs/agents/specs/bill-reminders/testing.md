# Bill reminders: testing

Part of [the bill-reminders spec](README.md). Each part lists its own required tests; this page
says how they are split and when the work is done. Run everything through `docker-compose`.

## Test matrix

| Level | Covers | Issue |
|---|---|---|
| Unit | Preference defaults and validation, eligibility window, identity, claim table, template | #410 |
| MySQL integration | Migration, unique keys, concurrent claims, lease expiry, retry limit, batch limits | #410 |
| E2E | Preference routes, organization `404`, sweep secret, owner isolation, mail outcomes | #410 |
| Jasmine | My Account section and `BankClient` calls | #411 |

## Acceptance criteria

- The behaviour matches every part of this spec; a change of decision updates the spec in the same
  pull request.
- Existing Bill, Calendar, Auth, Mail and My Account specs stay green without changed expectations.
- Lint, type check and build pass, with no new dependency.

## Reference

- [Contributing: tests](https://github.com/darthjee/ward/blob/main/docs/agents/contributing.md)
- [Issue #410](https://github.com/darthjee/ward/issues/410), [#411](https://github.com/darthjee/ward/issues/411)

## Required tests

The matrix above, together with the Required tests section of every other part.
