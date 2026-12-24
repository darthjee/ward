# Plan: Frontend: show and edit `counterparty` in the transaction form and ledger

Issue: [383-frontend-show-and-edit-counterparty-in-the-transaction-form-and-ledger.md](../issues/383-frontend-show-and-edit-counterparty-in-the-transaction-form-and-ledger.md)

## Overview

Adds the optional `counterparty` field to the shared inline transaction form (`bank/common`,
used by every account type's ledger) and to the ledger row display, mirroring the existing
`notes` field end-to-end: client-side whitelist, form-fields controller, form hook state, form
rendering (its own toggle), and table rendering. Frontend-only; depends on the sibling backend
sub-issue of #87 that already adds `counterparty` to `Transaction`.

See [frontend.md](frontend.md) for the full plan.
