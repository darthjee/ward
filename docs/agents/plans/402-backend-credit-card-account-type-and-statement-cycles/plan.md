# Plan: Backend: credit-card account type and statement cycles

Issue: [402-backend-credit-card-account-type-and-statement-cycles.md](../../issues/402-backend-credit-card-account-type-and-statement-cycles.md)

## Overview

Add `credit_card` as an account type of the lazy `bank` module, with a 1:1 `bank_credit_card_details` table and a nested `credit_card` object on the generic account routes. No statement generation, payments or frontend work (#403, #404).

See [backend.md](backend.md) for the full plan.
