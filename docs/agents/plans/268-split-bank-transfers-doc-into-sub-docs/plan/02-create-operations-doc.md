# Create `transfers/operations.md`

Create `docs/agents/modules/bank/transfers/operations.md` holding every user-facing operation
(about 120 lines).

- Title `# Bank — Transfers → Operations`, then "Part of [Bank — Transfers](../transfers.md)."
- Move verbatim, in this order, keeping heading text and level:
  `## Creating a transfer` (58–82), `## Edit and delete` (84–107), `## Bill payments` (131–138),
  `## Link and unlink` (140–156), `## Validation when linking` (158–175), `## Unlinking`
  (177–187), `## Reconciliation` (189–199).
- Fix links:
  - `#bill-payments` (in Edit and delete, Link and unlink) — stays a same-file anchor.
  - `#pair-rule` (in Reconciliation) → `model.md#pair-rule`.
  - In Link and unlink, "with the semantics above (mirrored amount, delete-both, pair rule)":
    link "pair rule" to `model.md#pair-rule` since it no longer sits above.
  - `bills/payments.md#paying-skipping-and-undoing` → `../bills/payments.md#paying-skipping-and-undoing`.

## Files to Change
- `docs/agents/modules/bank/transfers/operations.md` — new file: create, edit / delete, bill
  payments, link / unlink, link validation, unlinking, reconciliation.
