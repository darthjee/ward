# Plan: Investment valuation history: backend classification, migration and history API

Issue: [457-investment-valuation-history-backend-classification-migration-and-history-api.md](../../issues/457-investment-valuation-history-backend-classification-migration-and-history-api.md)

## Overview
Backend only, inside the lazy `bank` module: add `bank_transactions.classification` (migration with
legacy backfill), apply it on every write path and return it on investment rows, and add the
derived `GET <base>/accounts/:accountId/history.json` with series, gain and Modified Dietz return.
No new table, module, dependency, env var, proxy rule or Navi entry. No frontend and no folding of
the spec into permanent docs (#429).

Spec: [investment valuation history](docs/agents/specs/investment-valuation-history/specs.md)
Spec revision: `sha256:c133f9c874a34fa27c1ddfdd604212c8bc81d9445d2139b28f987b92276ca131`
The spec wins on technical detail; the issue on scope.

See [backend.md](backend.md) for the full plan.
