# Backend Plan: expose bill links on ledger transactions

Main plan: [plan.md](plan.md)

## Context

The contract is the spec
[per-transaction-bill-link](../../specs/per-transaction-bill-link/README.md) (#406, `Ready`); it
wins over the issue on technical detail. `bank_bill_payments` already references the transactions
each payment created (`payment_`, `withdrawal_`, `charge_transaction_id`, all FK-indexed), but
responses only expose `payment_generated`.

## Steps

Each step starts with its failing specs.

1. [Bill link query](backend/01-bill-link-query.md)
2. [Responses and call sites](backend/02-responses.md)
3. [E2E and MySQL integration coverage](backend/03-e2e-integration.md)
4. [Permanent docs](backend/04-docs.md)

## CI Checks

The jobs in `.circleci/config.yml`, run through docker-compose:

| CI job | Command |
|---|---|
| `backend_tests` | `docker-compose run --rm ward_tests yarn coverage` |
| `backend_integration` | `docker-compose run --rm ward_tests yarn test:integration` |
| `backend_checks` | `docker-compose run --rm ward_tests yarn lint` |
| `backend_typecheck` | `docker-compose run --rm ward_tests yarn typecheck` |
| `backend_build` | `docker-compose run --rm ward_tests yarn build` |

## Notes

- No migration, backfill or new index; no `migration:run` / `revert` check is needed. The three
  `OR`-ed `IN` lists rely on the existing FK indexes (data-access review point).
- No cache class, proxy or Navi change. No request DTO change (`bill` stays an unknown field,
  `400`).
- `bill` is queried only for rows already flagged `payment_generated` (a non-null `bill` implies
  it), so ordinary pages and edits add no query.
- Record the test counts before and after (the issue asks for parity: existing tests stay, key
  assertions only gain `bill`).
- The spec stays in `docs/agents/specs/` and `specs.md` unchanged: folding it is #408.
