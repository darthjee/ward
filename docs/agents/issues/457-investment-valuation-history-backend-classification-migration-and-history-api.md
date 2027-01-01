**Spec hub:** [docs/agents/specs/investment-valuation-history/specs.md](docs/agents/specs/investment-valuation-history/specs.md)

## Context

Part of Epic #92. Bank module only. This is the backend half of the implementation; the frontend issue builds on it.

This issue implements part of the spec written by #430. The spec hub is the path in the **Spec hub:** pointer above. The hub is the technical source of truth: where it and this issue disagree on technical detail, the hub wins. The issue's product scope remains bounded by Epic #92.

**Implements:** [model.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs/investment-valuation-history/model.md), [history-and-returns.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs/investment-valuation-history/history-and-returns.md), [api.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs/investment-valuation-history/api.md), [security.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs/investment-valuation-history/security.md), [testing.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs/investment-valuation-history/testing.md)

## What to do

- Add the `bank_transactions.classification` column, with the migration and legacy backfill of `model.md`.
- Apply the classification on every write path (transaction create and edit, transfers, including the shared writer used by scheduled transfers) and return it as `api.md` states.
- Add `GET <base>/accounts/:accountId/history.json` for personal and organization contexts: ranges, series, gain and Modified Dietz return.
- Apply ownership, roles, archived-account, privacy and cache rules (`user-scoped` read, `never` writes, no Navi entry).
- Not in this issue: any frontend, and folding the spec into permanent docs (#429).

## Acceptance criteria

- The column, migration, history route and classification contract behave as the spec says.
- The "Migration and write paths", "History and returns" and "API and authorization" tests of `testing.md` pass, with lint.
- Regular, debt, provider-expense and credit-card contracts are unchanged.

## Dependencies

Blocked by [#456](https://github.com/darthjee/ward/issues/456), which renames the spec hub to the canonical `specs.md` path and marks it `Implementing`. Blocks [#458](https://github.com/darthjee/ward/issues/458), the frontend implementation. [#429](https://github.com/darthjee/ward/issues/429) folds the accepted decisions into permanent docs after implementation.

## Enhancement decisions

The following choices resolve implementation-level alternatives for this issue; they follow the accepted contract in the spec and do not reopen Epic #92 product decisions:

- **Scope and ownership:** implement only backend schema, transaction classification, history/returns API, authorization/cache behavior and backend tests in the existing lazy `bank` module. Keep the generic transaction routes and entity; no new module, table, snapshot state, frontend, cross-currency calculation, per-asset holdings or unrelated account behavior.
- **Source of truth and alternatives:** derive every result from the investment ledger and opening anchor on read. Do not add stored valuation snapshots or independently editable current-value state; this avoids two competing balances and stale-history reconciliation.
- **Classification and migration:** use the four closed values `application`, `withdrawal`, `yield`, `other`. On create, omitted classification means `other`; on edit, omitted means preserve. Do not impose sign/classification validation. Investment transfers classify the destination as `application` and source as `withdrawal`; link/unlink and mirrored edits preserve classifications. Legacy matching ignores case only (not accents, spaces, sign or free text), maps all unmatched investment rows to `other`, leaves non-investment rows `NULL`, preserves `updated_at`, and safely tolerates rerun/partial migration. A legacy investment `NULL` reads as `other`.
- **History and arithmetic:** compute from the opening date and integer minor units, with exact decimal arithmetic for percentages. Use inclusive calendar-day boundaries, end-of-day series points for activity dates plus range boundaries, and carry balances across inactive days without generating daily rows. Use the spec's Modified Dietz weights, return formatting/rounding and unavailable-reason precedence; do not substitute simple balance change for return. Apply all specified defaults, `to` limit, clamping, empty-before-opening behavior and reversed-range validation.
- **Compatibility and edge cases:** history is investment-only; all other account types receive the uniform `404`. Keep non-investment transaction responses unchanged and omit `classification` there and on virtual opening rows. Ensure every investment transaction response includes it. Backdated create/edit/delete must affect the next derived read; zero activity, zero/negative balances, same-day rows, pre-opening rows, empty ranges, zero-length periods and unsupported return denominators follow the spec and testing matrix.
- **Security, privacy and cache:** scope every query to the authenticated owner/context; retain the existing personal/organization role rules and uniform not-found behavior. Archived investments remain readable but writes are rejected. Classification edits on cleared rows remain allowed as defined in the spec. Do not log financial bodies. History GET is `user-scoped`; writes are `never` cached and existing owner-prefix invalidation must cover history; Navi does not warm it. No separate history cache or invalidation mechanism is introduced.
- **Performance and verification:** use the existing `(account_id, date, id)` index; add no dependency or resident service. Cover every backend scenario in `testing.md`, including idempotent migration, transfer paths, date-resolution branches, money precision/rounding, authorization and cache invalidation. Preserve regular, debt, provider-expense and credit-card contracts.

The current issue, Epic #92 and accepted spec resolve the relevant topics; no clarification is needed.

## Responsible agent

**backend**, with **data-access** and **security** review.

