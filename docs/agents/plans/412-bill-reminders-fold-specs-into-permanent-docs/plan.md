# Plan: Bill reminders — fold specs into permanent docs

Issue: [412-bill-reminders-fold-specs-into-permanent-docs.md](../../issues/412-bill-reminders-fold-specs-into-permanent-docs.md)

## Overview

Docs-only fold of `docs/agents/specs/bill-reminders/` into the permanent docs, following the
spec's Fold map, then creation of the four Future epics and removal of the spec folder.

## Context

Preflight done by hand: the hub Status is `Ready`, #409, #410 and #411 are closed and on `main`,
and the shipped sweep, claim, mail, API and UI behaviour matches the spec. No open GitHub epic
already covers any of the four deferred concerns.

## Implementation Steps

### Step 1 — Create the Future epics

One epic per entry of the hub's `## Future epics`, labelled `Epic` and `Idea`, with no sub-issues.

### Step 2 — Fold, remove the spec and update the index

Write each Fold map destination with the provenance footer, delete the spec folder, move the
index row to Completed specs, and replace every remaining link or code comment that names the
removed spec files.

## Files to Change

- `docs/agents/modules/bank/bills.md` — policy, sweep, delivery, ownership
- `docs/agents/modules/bank/bills/payments.md` — relation of payment rows to reminders
- `docs/agents/modules/bank/bills/calendar.md` — eligibility and migration
- `docs/agents/modules/mail.md` — template and delivery outcomes
- `docs/agents/backend/routes/bank.md` — API contract
- `docs/agents/modules/auth.md` — UI contract
- `docs/agents/modules/auth/organizations.md` — no organization recipients
- `docs/agents/deployment.md`, `docs/agents/environment-variables.md` — trigger and secret
- `docs/agents/product.md` — reminders are no longer an open epic
- `docs/agents/specs.md` — move the row
- `docs/agents/specs/bill-reminders/` — delete
- `backend/src/bank/reminders/*.ts` — comments only, if they name the removed spec files

## Notes

- Issue scope says no implementation source changes. Doc comments that point at deleted spec
  files are the only exception, with no behaviour change.
