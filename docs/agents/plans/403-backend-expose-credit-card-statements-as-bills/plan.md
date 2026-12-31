# Plan: Backend: expose credit-card statements as bills

Issue: [403-backend-expose-credit-card-statements-as-bills.md](../../issues/403-backend-expose-credit-card-statements-as-bills.md)

## Overview
Credit-card accounts become a third derived bill source: one monthly statement occurrence per closing cycle, priced from the card ledger at the closing date, never stored. The Calendar and the account-level pay/skip/undo/history routes accept cards and reuse `bank_bill_payments` and the existing payment writer. No migration, route, module or frontend change is needed.

See [backend.md](backend.md) for the full plan.
