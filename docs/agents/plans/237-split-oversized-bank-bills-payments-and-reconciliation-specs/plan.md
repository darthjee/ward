# Plan: Split oversized bank bills, payments and reconciliation specs

Issue: [237-split-oversized-bank-bills-payments-and-reconciliation-specs.md](../../issues/237-split-oversized-bank-bills-payments-and-reconciliation-specs.md)

## Overview
Split seven oversized bank specs (provider bills, bills CRUD, bill-payment pay/undo, reconciliations e2e, BillPaymentWriter unit, ReconciliationService unit) into behavior-focused files of 300 lines or fewer. Shared setup moves into new domain-named support files. No production code changes. This is backend-only work.

See [backend.md](backend.md) for the full plan.
