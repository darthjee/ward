# Plan: Split oversized bank accounts unit specs

Issue: [235-split-oversized-bank-accounts-unit-specs.md](../../issues/235-split-oversized-bank-accounts-unit-specs.md)

## Overview

Split four bank account unit specs (`account.service.regular`, `account.service.scheduled`,
`debt-account.handler`, `account-dtos`) so that every spec and every new support file is
≤ 300 lines, keeping the same 266 jest-reported tests with unchanged `describe`/`it` titles.
Part of epic #232. Test-only change, owned entirely by the `backend` agent.

See [backend.md](backend.md) for the full plan.
