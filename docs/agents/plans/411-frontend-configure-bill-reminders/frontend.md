# Frontend plan: configure bill reminders

Main plan: [plan.md](plan.md)

## Overview

A `BillReminderSettings` component with its own controller, helper, state and Save button,
rendered below the profile form on My Account. HTTP goes through `BankClient`.

## Context

#409 and #410 are merged. Confirmed against the backend
(`backend/src/bank/reminders/`) and the [spec](../../specs/bill-reminders/api-ui.md):

| Call | Success | Errors |
|---|---|---|
| `GET /bank/reminders.json` | `200 { "enabled": bool, "lead_days": 3\|7\|14 }`; no row reads as `false` / `3` and creates nothing | `404` under `/orgs/:orgId` |
| `PATCH /bank/reminders.json` | `200`, same shape | `400 VALIDATION_FAILED`; `404` under `/orgs/:orgId` |

- PATCH takes `enabled` (boolean) and / or `lead_days` (integer `3`, `7`, `14`; strings are
  rejected), at least one, and no other key. Sending both is valid.
- A DTO `400` has `error.details: string[]`, and each message starts with the property name
  (for example `lead_days must be one of ...`). `ApiError.details` carries it.
- The route is personal only (`PersonalOnlyGuard`). The frontend always passes `PERSONAL`.
- My Account is `resources/accounts/pages/MyAccount.jsx`. Its profile markup is a `<form>`
  produced by `AccountEditFormHelper`, so the new section must be a sibling, never nested.

## Steps

1. [Reminders client](frontend/01-reminders-client.md)
2. [Settings component](frontend/02-settings-component.md)
3. [My Account placement](frontend/03-my-account-placement.md)
4. [Permanent docs](frontend/04-docs.md)

## CI Checks

Run from the project root (never `yarn` on the host):

```bash
docker-compose run --rm ward_fe yarn test
docker-compose run --rm ward_fe yarn coverage
docker-compose run --rm ward_fe yarn lint_fix
docker-compose run --rm ward_fe yarn lint
docker-compose run --rm ward_fe yarn build
```

CircleCI jobs: `jasmine` (`yarn coverage`) and `frontend-checks` (`yarn lint`). No PR job runs
the Vite build (only the tag release does, in `upload_fe_files`), so run it locally.

## Notes

- No new package, route, store, polling or browser storage.
- Save always sends both `enabled` and `lead_days`, and only when the draft differs from the
  baseline, so a missing row is never turned into an implicit preference.
- `404`: the issue mentions "NotFound behavior", but replacing My Account with `NotFound` would
  hide the profile form. The plan shows it as the section's inline alert. Confirm in review.
- `403` needs no extra code: `ApiClient` already emits the permission event; the section shows
  the message.
- `frontend/specs/assets/js/client/api/ApiClient/ApiClientConcurrentRefreshSpec.js` is an
  unrelated untracked file: do not modify, delete or commit it.
- Do not remove `docs/agents/specs/bill-reminders/`; folding it is #412.
