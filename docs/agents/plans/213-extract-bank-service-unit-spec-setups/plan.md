# Plan: Extract bank service unit spec setups

Issue: [213-extract-bank-service-unit-spec-setups.md](../../issues/213-extract-bank-service-unit-spec-setups.md)

## Overview
Test-only refactor in `backend/src/bank/tests/`: move the four account-service setups into a single options-driven `setupAccountService` factory, move the transaction-service `setup()` and its shared helpers into support, extract a shared `buildTransactionWriters` builder, and split `account.service.spec.ts` (92 its) and `transaction.service.spec.ts` (68 its) into three files each along existing `describe` boundaries. Only the backend agent has work.

See [backend.md](backend.md) for the full plan.
