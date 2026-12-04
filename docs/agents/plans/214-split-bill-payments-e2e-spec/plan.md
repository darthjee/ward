# Plan: Split bill-payments e2e spec

Issue: [214-split-bill-payments-e2e-spec.md](../../issues/214-split-bill-payments-e2e-spec.md)

## Overview

A test-only refactor. It splits `backend/src/bank/tests/bill-payments.e2e-spec.ts` (831 lines) into three spec files: pay, undo and provider bills, and history and owner contexts. It moves the shared builders and request wrappers into `support/bill-payments.fixtures.ts`. The three `repos` readers move into `support/bill-payments.repo-queries.ts`. The same set of `it` blocks runs before and after.

See [backend.md](backend.md) for the full plan.
