# Test matrix and acceptance criteria

## Decision

Tests are written first. Existing assertions are not weakened: snapshots change only by adding
`bill`. All commands run through `docker-compose`.

| Level | Covers | Issue |
|---|---|---|
| Unit | Resolution lines, serializer key on every route, no key on `opening` | #405 |
| MySQL integration | Real joins, owner isolation, batched ledger lookup | #405 |
| E2E | All three kinds and all sides; card, ordinary, opening, skipped, deleted charge, undo, archive, off-schedule; edit, reconciliation, transfer | #405 |
| Jasmine | Marker per kind, routes in both contexts, fallbacks, other indicators unchanged | #407 |

## Acceptance criteria

- Backend (#405): every response in [api.md](api.md#affected-responses) matches the contract,
  with no migration, and coverage, lint, typecheck and build pass.
- Frontend (#407): the marker and links follow [api.md](api.md#client-presentation), and Jasmine,
  lint and build pass.

## Reference

- [Issue #405](https://github.com/darthjee/ward/issues/405)
- [Issue #407](https://github.com/darthjee/ward/issues/407)

## Required tests

This file is the test matrix.
