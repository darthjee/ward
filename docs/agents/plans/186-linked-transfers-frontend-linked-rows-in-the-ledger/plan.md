# Plan: Linked transfers — frontend linked rows in the ledger

Issue: [186-linked-transfers-frontend-linked-rows-in-the-ledger.md](../../issues/186-linked-transfers-frontend-linked-rows-in-the-ledger.md)

## Overview
Frontend-only change inside `bank/common`. Linked transfer rows show a "⇄ <counterpart>" marker that links to the counterpart account. Editing such a row fixes the In / Out direction and locks the amount when either side is cleared or the counterpart is archived. Delete is hidden in those cases, the delete confirmation says that both sides are deleted, and the transfer-specific 409 codes get dedicated messages. No backend, proxy or cache changes are needed.

See [frontend.md](frontend.md) for the full plan.
