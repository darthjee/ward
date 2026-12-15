# Plan: Move bank transfer-links sources to backend/src/bank/transfer-links

Issue: [313-move-bank-transfer-links-sources-to-backend-src-bank-transfer-links.md](../../issues/313-move-bank-transfer-links-sources-to-backend-src-bank-transfer-links.md)

## Overview
Move the three transfer-links sources and their DTO into `backend/src/bank/transfer-links/`, then fix
every import that points at them. Pure move: no behaviour, API, schema or migration change.

Blocked by #312: start only once it is merged into `main`.

See [backend.md](backend.md) for the full plan.
