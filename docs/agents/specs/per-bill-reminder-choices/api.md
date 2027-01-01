# API and security

## Routes

| Method | Route | Success | Cache class |
| --- | --- | --- | --- |
| GET | `/bank/accounts/:accountId/reminder.json` | `200`, setting | `user-scoped` |
| PATCH | `/bank/accounts/:accountId/reminder.json` | `200`, setting | `never` |
| GET | `/bank/provider-bills/:id/reminder.json` | `200`, setting | `user-scoped` |
| PATCH | `/bank/provider-bills/:id/reminder.json` | `200`, setting | `never` |

The account routes are for **debts**. The provider-bill routes serve recurring and one-off bills.

## Response

```json
{ "enabled": true, "lead_days": null }
```

Nothing else: no ids, owner, email, effective window, delivery state, notes or another bill's
setting. A bill with no stored setting answers the example above, and the GET creates nothing.

## PATCH body

Read with `@StrictBody()`, at least one of:

| Field | Values |
| --- | --- |
| `enabled` | Boolean |
| `lead_days` | Integer from `1` to `90`, or `null` to inherit |

Absent fields keep their stored value, or the default. Strings, fractions, `0`, `91`,
`enabled: null`, unknown fields (including any owner or recipient id) and an empty body are
`400 VALIDATION_FAILED`. `{ "enabled": true, "lead_days": null }` restores inherited behaviour;
there is no DELETE route.

## Ownership and errors

- The owner comes from the authenticated owner context only, and the bill must belong to that
  personal owner. The global admin gets no access to other users' bills.
- The routes are **personal only**: under `/orgs/:orgId` every caller, member or not, gets the
  uniform `404`. Writes declare `@MinOrgRole(OrgRole.USER)`, as the preference PATCH does.
- The uniform `404` covers unknown, foreign, other-context and non-numeric ids, and an account
  route on an account that is not a debt (a credit card or a provider included).
- The body is validated before the bill is resolved, so a `400` says nothing about whether a bill
  exists.
- Archived sources follow the bill routes: GET works. PATCH answers `409 ACCOUNT_ARCHIVED` on an
  archived debt, and the uniform `404` on a bill of an archived provider.
- A debt or recurring bill that is not shown in the Calendar, and a paid one-off, can still be
  read and changed. The setting is inert while nothing is eligible.
- The global CSRF guard applies to the PATCH routes.

## Cache and privacy

- GETs are `user-scoped`; PATCHes are `never` and clear the owner's `/bank` prefix through the
  default owner invalidation. No public route and no Navi warm-up entry.
- The preference routes and the sweep route keep their contract and cache class.
- Logs hold user ids, ids of rows and fixed codes only: never bill names, notes or addresses.

## Module placement

As for the other Bank routes: thin controllers and the entity registration stay in the resident
routes module, and the service loads with the lazy `BankModule`. Nothing new is always on.

## Reference

- [Bill reminder routes](https://github.com/darthjee/ward/blob/main/docs/agents/backend/routes/bank.md#bill-reminders)
- [Provider bill routes](https://github.com/darthjee/ward/blob/main/docs/agents/backend/routes/bank/provider-bills.md)
- [Bank ownership contract](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank.md#bank-ownership-contract)
- [Cache invalidation](https://github.com/darthjee/ward/blob/main/docs/agents/architecture/caching.md#invalidation)

## Required tests

- Defaults without a row, and no row created by a GET.
- Opt-out, reset, partial PATCH, and windows `1` and `90`.
- Rejection of `0`, `91`, fractions, strings, `enabled: null`, unknown fields and an empty body.
- Uniform `404` for cross-owner, unknown, malformed, wrong-type and organization requests.
- Archived debt and archived provider behaviour for GET and PATCH.
- Response holds only the two fields; cache headers and `/bank` invalidation of the owner only.
- A PATCH creates no preference row and does not change the owner-wide preference.
