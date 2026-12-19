# Plan: Move Bank transfer and transfer-link test support into support/transfers and support/transfer-links

Issue: [354-move-bank-transfer-and-transfer-link-test-support-into-support-transfers-and-support-transfer-links.md](../../issues/354-move-bank-transfer-and-transfer-link-test-support-into-support-transfers-and-support-transfer-links.md)

## Overview
Move six Bank test helpers from `backend/tests/bank/support/` into `support/transfers/` (4 files) and `support/transfer-links/` (2 files), and update only the import paths that point to or from them. Blocked by #353, which must be merged first.

See [backend.md](backend.md) for the full plan.
