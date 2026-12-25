# Plan: Backend: Transaction categoryId & refund detection

Issue: [387-backend-transaction-categoryid-refund-detection.md](../../issues/387-backend-transaction-categoryid-refund-detection.md)

## Overview
Expose `category_id` on transactions (write, validate, return) and use the category `kind` to
include provider refunds in the accountant hand-off. No migration, route, module or cache class
is added.

See [backend.md](backend.md) for the full plan.
