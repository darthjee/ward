# Plan: Linked transfers: frontend transfer form and client

Issue: [185-linked-transfers-frontend-transfer-form-and-client.md](../../issues/185-linked-transfers-frontend-transfer-form-and-client.md)

## Overview

Frontend-only work: a new `TransfersClient` (spread into `BankClient`) calling `POST <base>/accounts/:accountId/transfers.json`, and a self-contained, lazily loaded inline **Transfer** form rendered by the shared `AccountDetailHelper` on active regular, debt and investment accounts for users with `ACTIONS.WRITE`. The account being viewed is always the source. No backend, proxy, or Navi change.

See [frontend.md](frontend.md) for the full plan.
