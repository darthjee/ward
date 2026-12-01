# Plan: Linked transfers: backend migration and Transfer entity

Issue: [182-linked-transfers-backend-migration-and-transfer-entity.md](../../issues/182-linked-transfers-backend-migration-and-transfer-entity.md)

## Overview
Ship the dormant schema for linked transfers (epic #86): an additive migration creating
`bank_transfers` and a nullable, indexed `bank_transactions.transfer_id` FK (`ON DELETE RESTRICT`),
a resident `Transfer` entity, `Transaction.transferId`, and regression specs pinning that
`transfer_id` is never accepted in bodies nor returned in responses. No route or behaviour change.
Backend only — no frontend, proxy, infra or Navi work.

See [backend.md](backend.md) for the full plan.
