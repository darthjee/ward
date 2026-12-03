# Plan: Linked transfers — backend transfer create route and `transfer` response field

Issue: [183-linked-transfers-backend-transfer-create-route-and-transfer-response-field.md](../../issues/183-linked-transfers-backend-transfer-create-route-and-transfer-response-field.md)

## Overview
Add `POST <base>/accounts/:accountId/transfers.json` (`<base>` = `/bank` or `/orgs/:orgId/bank`), which writes one `bank_transfers` row plus two linked transactions (−X on the source, +X on the destination) in a single DB transaction. Also add a `transfer: null | { id, counterpart }` field to every ledger row and to the transaction create and PATCH responses. All the work is in `backend/`. The frontend contract is already merged (#185 / #186), and the `cache` agent only does a read-only review of the new route's `@CachePolicy(Never)`. Nothing is added to Navi.

See [backend.md](backend.md) for the full plan.
